import type { HandLandmarkFrame } from '../domain/index.js';

export type VisionAdapterStatus = 'idle' | 'initializing' | 'ready' | 'error';

export interface VisionFrameDiagnostics {
  readonly adapterMode: 'mediapipe-worker' | 'deterministic-replay';
  readonly processedFps: number;
  readonly lastInferenceMs: number;
  readonly droppedFrames: number;
  readonly throttled: boolean;
}

export type VisionResultListener = (
  frame: HandLandmarkFrame,
  diagnostics: VisionFrameDiagnostics,
) => void;

export type VisionErrorListener = (error: Error) => void;

export interface VisionTrackerAdapter {
  readonly mode: 'mediapipe-worker' | 'deterministic-replay';
  getStatus(): VisionAdapterStatus;
  initialize(): Promise<void>;
  submitVideoFrame(
    source: HTMLVideoElement | ImageBitmap,
    timestampMs: number,
    sessionToken: number,
  ): Promise<void>;
  setAdaptiveRateEnabled?(enabled: boolean): void;
  onFrameResult(listener: VisionResultListener): () => void;
  onError(listener: VisionErrorListener): () => void;
  dispose(): void;
}
