import type { HandLandmarkFrame } from '../../domain/index.js';
import type {
  VisionAdapterStatus,
  VisionErrorListener,
  VisionFrameDiagnostics,
  VisionResultListener,
  VisionTrackerAdapter,
} from '../types.js';

/**
 * Deterministic vision adapter used in unit/integration tests and Playwright E2E
 * to replay prerecorded or synthetic landmark sequences without webcam hardware.
 */
export class DeterministicReplayVisionAdapter implements VisionTrackerAdapter {
  readonly mode = 'deterministic-replay' as const;
  private status: VisionAdapterStatus = 'idle';
  private readonly resultListeners = new Set<VisionResultListener>();
  private readonly errorListeners = new Set<VisionErrorListener>();
  private processedCount = 0;

  getStatus(): VisionAdapterStatus {
    return this.status;
  }

  async initialize(): Promise<void> {
    this.status = 'ready';
  }

  async submitVideoFrame(): Promise<void> {
    // Physical video frames are ignored in replay mode; use emitFrame/replayTrace
  }

  emitFrame(frame: HandLandmarkFrame, inferenceMs = 4): void {
    if (this.status !== 'ready') return;
    this.processedCount += 1;
    const diagnostics: VisionFrameDiagnostics = {
      adapterMode: this.mode,
      processedFps: 30,
      lastInferenceMs: inferenceMs,
      droppedFrames: 0,
      throttled: false,
    };
    for (const listener of this.resultListeners) {
      listener(frame, diagnostics);
    }
  }

  replayTrace(frames: readonly HandLandmarkFrame[], inferenceMs = 4): void {
    for (const frame of frames) {
      this.emitFrame(frame, inferenceMs);
    }
  }

  emitSimulatedError(message: string): void {
    this.status = 'error';
    const err = new Error(message);
    for (const listener of this.errorListeners) {
      listener(err);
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

  getProcessedCount(): number {
    return this.processedCount;
  }

  dispose(): void {
    this.status = 'idle';
    this.resultListeners.clear();
    this.errorListeners.clear();
  }
}
