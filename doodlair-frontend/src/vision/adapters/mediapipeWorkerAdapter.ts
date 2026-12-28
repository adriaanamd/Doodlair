import type { HandLandmarkFrame } from '../../domain/index.js';
import type {
  VisionAdapterStatus,
  VisionErrorListener,
  VisionFrameDiagnostics,
  VisionResultListener,
  VisionTrackerAdapter,
} from '../types.js';
import { LatestFrameScheduler } from './latestFrameScheduler.js';
import type {
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../workers/handLandmarker.worker.js';

interface QueuedFrame {
  readonly source: HTMLVideoElement | ImageBitmap;
  readonly timestampMs: number;
  readonly sessionToken: number;
}

/**
 * Isolates MediaPipe HandLandmarker execution inside a dedicated Web Worker
 * backed by local offline WASM + .task model files and a bounded 1-frame queue.
 */
export class MediaPipeWorkerAdapter implements VisionTrackerAdapter {
  readonly mode = 'mediapipe-worker' as const;
  private worker: Worker | null = null;
  private status: VisionAdapterStatus = 'idle';
  private adaptiveRateEnabled = true;
  private throttled = false;
  private lastInferenceMs = 0;
  private lastDispatchedAt = 0;
  private lastVideoTime = -1;
  private captureCanvas: OffscreenCanvas | null = null;
  private captureCtx: OffscreenCanvasRenderingContext2D | null = null;
  private forceCpu = false;
  private activeDelegate: 'GPU' | 'CPU' = 'CPU';

  private readonly resultListeners = new Set<VisionResultListener>();
  private readonly errorListeners = new Set<VisionErrorListener>();
  private readonly fpsWindow: number[] = [];

  private pendingResolve: ((frame: HandLandmarkFrame, inferenceMs: number) => void) | null = null;
  private pendingReject: ((err: Error) => void) | null = null;

  private readonly scheduler: LatestFrameScheduler<QueuedFrame>;

  private readonly wasmBasePath: string;
  private readonly modelAssetPath: string;

  constructor(options?: { wasmBasePath?: string; modelAssetPath?: string }) {
    const baseHref =
      typeof window !== 'undefined' && window.location?.href
        ? window.location.href
        : 'http://localhost/';
    this.wasmBasePath =
      options?.wasmBasePath ?? new URL('mediapipe/wasm', baseHref).href.replace(/\/$/, '');
    this.modelAssetPath =
      options?.modelAssetPath ?? new URL('mediapipe/models/hand_landmarker.task', baseHref).href;

    this.scheduler = new LatestFrameScheduler<QueuedFrame>({
      processor: async (queued) => {
        try {
          await this.processInWorker(queued);
        } catch (err) {
          console.error('[doodlair] processInWorker failed', err);
        }
      },
      onDrop: (dropped) => {
        if (typeof ImageBitmap !== 'undefined' && dropped.source instanceof ImageBitmap) {
          dropped.source.close();
        }
      },
    });
  }

  getStatus(): VisionAdapterStatus {
    return this.status;
  }

  setAdaptiveRateEnabled(enabled: boolean): void {
    this.adaptiveRateEnabled = enabled;
    if (!enabled) {
      this.throttled = false;
    }
  }

  async initialize(): Promise<void> {
    if (this.status === 'ready') return;
    this.scheduler.reset();
    if (typeof Worker === 'undefined') {
      this.status = 'error';
      throw new Error('Web Workers are unavailable in this environment.');
    }

    this.status = 'initializing';
    const worker = new Worker(new URL('../workers/handLandmarker.worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker = worker;

    await new Promise<void>((resolve, reject) => {
      const handleInitMsg = (event: MessageEvent<WorkerOutboundMessage>) => {
        const msg = event.data;
        if (msg.type === 'ready') {
          worker.removeEventListener('message', handleInitMsg);
          worker.addEventListener('message', this.handleWorkerMessage);
          worker.addEventListener('error', this.handleWorkerError);
          this.activeDelegate = msg.delegate;
          this.status = 'ready';
          resolve();
        } else if (msg.type === 'error') {
          worker.removeEventListener('message', handleInitMsg);
          this.status = 'error';
          reject(new Error(msg.message));
        }
      };

      worker.addEventListener('message', handleInitMsg);
      worker.addEventListener('error', (ev) => {
        this.status = 'error';
        reject(new Error(ev.message || 'Vision worker crashed during initialization.'));
      });

      const initPayload: WorkerInboundMessage = {
        type: 'init',
        wasmBasePath: this.wasmBasePath,
        modelAssetPath: this.modelAssetPath,
        delegate: this.forceCpu ? 'CPU' : 'auto',
      };
      worker.postMessage(initPayload);
    });
  }

  /**
   * A GPU delegate can load fine yet never answer detectForVideo inside a worker.
   * Rebuild the worker with the CPU delegate so tracking still works.
   */
  private async fallbackToCpu(reason: string): Promise<void> {
    console.warn('[doodlair] GPU delegate unusable (' + reason + '), restarting worker on CPU');
    this.forceCpu = true;
    this.pendingResolve = null;
    this.pendingReject = null;
    if (this.worker) {
      this.worker.removeEventListener('message', this.handleWorkerMessage);
      this.worker.removeEventListener('error', this.handleWorkerError);
      this.worker.terminate();
      this.worker = null;
    }
    this.status = 'idle';
    await this.initialize();
  }

  private handleWorkerMessage = (event: MessageEvent<WorkerOutboundMessage>): void => {
    const msg = event.data;
    if (msg.type === 'result') {
      this.pendingResolve?.(msg.frame, msg.inferenceMs);
      this.pendingResolve = null;
      this.pendingReject = null;
    } else if (msg.type === 'error') {
      const err = new Error(msg.message);
      this.pendingReject?.(err);
      this.pendingResolve = null;
      this.pendingReject = null;
      for (const listener of this.errorListeners) {
        listener(err);
      }
    }
  };

  private handleWorkerError = (ev: ErrorEvent): void => {
    const err = new Error(ev.message || 'Vision worker error');
    this.status = 'error';
    this.pendingReject?.(err);
    this.pendingResolve = null;
    this.pendingReject = null;
    for (const listener of this.errorListeners) {
      listener(err);
    }
  };

  async submitVideoFrame(
    source: HTMLVideoElement | ImageBitmap,
    timestampMs: number,
    sessionToken: number,
  ): Promise<void> {
    if (this.status !== 'ready') return;

    // Skip duplicate video frames when camera refreshes slower than display rAF
    if (typeof HTMLVideoElement !== 'undefined' && source instanceof HTMLVideoElement) {
      if (source.currentTime === this.lastVideoTime) {
        return;
      }
      this.lastVideoTime = source.currentTime;
    }

    // Adaptive rate limit only if inference exceeds 50ms budget
    const minIntervalMs = this.adaptiveRateEnabled && this.throttled ? 45 : 16;
    if (timestampMs - this.lastDispatchedAt < minIntervalMs) {
      return;
    }
    this.lastDispatchedAt = timestampMs;

    this.scheduler.enqueue({ source, timestampMs, sessionToken });
  }

  /**
   * Capture the current video frame via a canvas. This is more dependable for live camera
   * streams than createImageBitmap(video, { resize... }), which can stall on some drivers.
   */
  private async captureVideoBitmap(video: HTMLVideoElement): Promise<ImageBitmap> {
    const sw = video.videoWidth;
    const sh = video.videoHeight;
    if (sw <= 0 || sh <= 0) {
      return createImageBitmap(video);
    }
    const scale = Math.min(1, 640 / sw, 480 / sh);
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    if (typeof OffscreenCanvas !== 'undefined') {
      if (
        !this.captureCanvas ||
        this.captureCanvas.width !== w ||
        this.captureCanvas.height !== h
      ) {
        this.captureCanvas = new OffscreenCanvas(w, h);
        this.captureCtx = this.captureCanvas.getContext('2d');
      }
      if (this.captureCtx) {
        this.captureCtx.drawImage(video, 0, 0, w, h);
        return this.captureCanvas.transferToImageBitmap();
      }
    }
    return createImageBitmap(video);
  }

  private async processInWorker(queued: QueuedFrame): Promise<void> {
    if (!this.worker || this.status !== 'ready') return;

    let bitmap: ImageBitmap;
    if (typeof ImageBitmap !== 'undefined' && queued.source instanceof ImageBitmap) {
      bitmap = queued.source;
    } else {
      bitmap = await this.captureVideoBitmap(queued.source as HTMLVideoElement);
    }
    const gpuWatch = this.activeDelegate === 'GPU';
    let timer: ReturnType<typeof setTimeout> | undefined;
    let result: { frame: HandLandmarkFrame; inferenceMs: number };
    try {
      const inference = new Promise<{ frame: HandLandmarkFrame; inferenceMs: number }>(
        (resolve, reject) => {
          this.pendingResolve = (frame, inferenceMs) => resolve({ frame, inferenceMs });
          this.pendingReject = reject;
          const msg: WorkerInboundMessage = {
            type: 'frame',
            bitmap,
            timestampMs: queued.timestampMs,
            sessionToken: queued.sessionToken,
          };
          this.worker?.postMessage(msg, [bitmap]);
        },
      );
      if (gpuWatch) {
        const watchdog = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('GPU_STALL')), 6000);
        });
        result = await Promise.race([inference, watchdog]);
      } else {
        result = await inference;
      }
    } catch (err) {
      if (gpuWatch && !this.forceCpu) {
        await this.fallbackToCpu(err instanceof Error ? err.message : 'unknown');
        return;
      }
      throw err;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }

    this.lastInferenceMs = result.inferenceMs;
    if (this.adaptiveRateEnabled) {
      this.throttled = result.inferenceMs > 50;
    }

    this.fpsWindow.push(result.frame.timestampMs);
    const cutoff = result.frame.timestampMs - 1000;
    while (this.fpsWindow.length > 0 && (this.fpsWindow[0] ?? 0) < cutoff) {
      this.fpsWindow.shift();
    }

    const diagnostics: VisionFrameDiagnostics = {
      adapterMode: this.mode,
      processedFps: this.fpsWindow.length,
      lastInferenceMs: this.lastInferenceMs,
      droppedFrames: this.scheduler.getDroppedCount(),
      throttled: this.throttled,
    };

    for (const listener of this.resultListeners) {
      listener(result.frame, diagnostics);
    }
  }

  onFrameResult(listener: VisionResultListener): () => void {
    this.resultListeners.add(listener);
    return () => this.resultListeners.delete(listener);
  }

  onError(listener: VisionErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => this.errorListeners.delete(listener);
  }

  dispose(): void {
    this.scheduler.dispose();
    if (this.worker) {
      try {
        this.worker.postMessage({ type: 'dispose' } satisfies WorkerInboundMessage);
        this.worker.terminate();
      } catch {
        // Ignore worker termination errors
      }
      this.worker = null;
    }
    this.status = 'idle';
    this.resultListeners.clear();
    this.errorListeners.clear();
  }
}
