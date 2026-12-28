import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { HandLandmarkFrame, HandednessLabel, TrackedHand } from '../../domain/index.js';

export type WorkerInboundMessage =
  | {
      type: 'init';
      wasmBasePath: string;
      modelAssetPath: string;
    }
  | {
      type: 'frame';
      bitmap: ImageBitmap;
      timestampMs: number;
      sessionToken: number;
    }
  | {
      type: 'dispose';
    };

export type WorkerOutboundMessage =
  | { type: 'ready' }
  | { type: 'result'; frame: HandLandmarkFrame; inferenceMs: number }
  | { type: 'error'; message: string };

let landmarker: HandLandmarker | null = null;
let lastVideoTimestamp = -1;

async function initializeLandmarker(wasmBasePath: string, modelAssetPath: string): Promise<void> {
  if (landmarker) {
    landmarker.close();
    landmarker = null;
  }
  // Pass useModule=true because this worker is loaded as an ES module ({ type: 'module' })
  // and MediaPipe dynamically imports vision_wasm_module_internal.js via ES import().
  const vision = await FilesetResolver.forVisionTasks(wasmBasePath, true);
  const baseConfig = {
    runningMode: 'VIDEO' as const,
    numHands: 2,
    minHandDetectionConfidence: 0.45,
    minHandPresenceConfidence: 0.4,
    minTrackingConfidence: 0.35,
  };

  try {
    landmarker = await HandLandmarker.createFromOptions(vision, {
      ...baseConfig,
      baseOptions: {
        modelAssetPath,
        delegate: 'GPU',
      },
    });
  } catch {
    landmarker = await HandLandmarker.createFromOptions(vision, {
      ...baseConfig,
      baseOptions: {
        modelAssetPath,
        delegate: 'CPU',
      },
    });
  }
  lastVideoTimestamp = -1;
}

function mapHandedness(label: string | undefined): HandednessLabel {
  if (label === 'Left' || label === 'Right') return label;
  return 'Unknown';
}

self.onmessage = async (event: MessageEvent<WorkerInboundMessage>) => {
  const msg = event.data;

  if (msg.type === 'init') {
    try {
      await initializeLandmarker(msg.wasmBasePath, msg.modelAssetPath);
      const out: WorkerOutboundMessage = { type: 'ready' };
      self.postMessage(out);
    } catch (error) {
      const out: WorkerOutboundMessage = {
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to initialize HandLandmarker',
      };
      self.postMessage(out);
    }
    return;
  }

  if (msg.type === 'dispose') {
    landmarker?.close();
    landmarker = null;
    return;
  }

  if (msg.type === 'frame') {
    const start = performance.now();
    try {
      if (!landmarker) {
        return;
      }
      // MediaPipe VIDEO mode requires strictly monotonically increasing timestamps
      const ts = Math.max(Math.round(msg.timestampMs), lastVideoTimestamp + 1);
      lastVideoTimestamp = ts;

      const result = landmarker.detectForVideo(msg.bitmap, ts);
      const hands: TrackedHand[] = (result.landmarks ?? []).map((lmList, idx) => {
        const category = result.handedness?.[idx]?.[0];
        return {
          landmarks: lmList.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z })),
          handedness: mapHandedness(category?.categoryName),
          // MediaPipe already gated landmark detection; keep floor >= 0.55 so fast-motion
          // handedness uncertainty doesn't drop valid frames.
          confidence: Math.max(0.55, category?.score ?? 0.8),
        };
      });

      const inferenceMs = Number((performance.now() - start).toFixed(2));
      const frame: HandLandmarkFrame = {
        timestampMs: msg.timestampMs,
        sessionToken: msg.sessionToken,
        hands,
      };
      const out: WorkerOutboundMessage = { type: 'result', frame, inferenceMs };
      self.postMessage(out);
    } catch (error) {
      const out: WorkerOutboundMessage = {
        type: 'error',
        message: error instanceof Error ? error.message : 'HandLandmarker inference error',
      };
      self.postMessage(out);
    } finally {
      msg.bitmap.close();
    }
  }
};
