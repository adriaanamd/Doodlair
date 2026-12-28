import {
  EXPECTED_HAND_LANDMARK_COUNT,
  LANDMARK_INDEX,
  type HandLandmarkFrame,
  type HandednessLabel,
  type NormalizedLandmark,
  type TrackedHand,
} from '../../src/domain/gestures/landmarks.js';

export interface SyntheticHandSpec {
  readonly wristX: number;
  readonly wristY: number;
  readonly palmScale?: number;
  readonly indexX: number;
  readonly indexY: number;
  readonly pinchRatio: number;
  readonly handedness?: HandednessLabel;
  readonly confidence?: number;
}

/**
 * Generates a valid 21-landmark synthetic hand whose palm scale and thumb-index pinch ratio
 * match the requested parameters deterministically.
 */
export function buildSyntheticHand(spec: SyntheticHandSpec): TrackedHand {
  const scale = spec.palmScale ?? 0.2;
  const landmarks: NormalizedLandmark[] = Array.from(
    { length: EXPECTED_HAND_LANDMARK_COUNT },
    (_, i) => ({
      x: spec.wristX + (i % 5) * 0.01,
      y: spec.wristY - Math.floor(i / 5) * 0.03,
      z: 0,
    }),
  );

  landmarks[LANDMARK_INDEX.WRIST] = { x: spec.wristX, y: spec.wristY, z: 0 };
  landmarks[LANDMARK_INDEX.MIDDLE_MCP] = { x: spec.wristX, y: spec.wristY - scale, z: 0 };
  landmarks[LANDMARK_INDEX.INDEX_MCP] = { x: spec.wristX - scale * 0.25, y: spec.wristY - scale * 0.85, z: 0 };
  landmarks[LANDMARK_INDEX.PINKY_MCP] = { x: spec.wristX + scale * 0.25, y: spec.wristY - scale * 0.85, z: 0 };

  landmarks[LANDMARK_INDEX.INDEX_TIP] = { x: spec.indexX, y: spec.indexY, z: 0 };
  landmarks[LANDMARK_INDEX.THUMB_TIP] = {
    x: spec.indexX - spec.pinchRatio * scale,
    y: spec.indexY,
    z: 0,
  };

  return {
    landmarks,
    handedness: spec.handedness ?? 'Right',
    confidence: spec.confidence ?? 0.95,
  };
}

export function buildTraceFrame(
  timestampMs: number,
  sessionToken: number,
  specs: readonly SyntheticHandSpec[],
): HandLandmarkFrame {
  return {
    timestampMs,
    sessionToken,
    hands: specs.map((s) => buildSyntheticHand(s)),
  };
}

/**
 * Representative deterministic air-drawing fixture sequence:
 * 1) Neutral open hand hover (2 frames)
 * 2) Pinch arming -> confirmed drawing across 6 steps
 * 3) Tracking loss gap (2 frames with no hand)
 * 4) Reacquisition while still pinched (must NOT draw bridge stroke!)
 * 5) Open-hand neutral release followed by second intentional pinch stroke
 */
export function buildPinchAndLossTrace(sessionToken: number): HandLandmarkFrame[] {
  return [
    buildTraceFrame(100, sessionToken, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.8 }]),
    buildTraceFrame(120, sessionToken, [{ wristX: 0.5, wristY: 0.6, indexX: 0.52, indexY: 0.5, pinchRatio: 0.78 }]),
    // Arming start
    buildTraceFrame(140, sessionToken, [{ wristX: 0.5, wristY: 0.6, indexX: 0.52, indexY: 0.5, pinchRatio: 0.22 }]),
    buildTraceFrame(190, sessionToken, [{ wristX: 0.5, wristY: 0.6, indexX: 0.52, indexY: 0.5, pinchRatio: 0.21 }]),
    // Confirmed drawing (> 75ms arming)
    buildTraceFrame(230, sessionToken, [{ wristX: 0.5, wristY: 0.6, indexX: 0.54, indexY: 0.52, pinchRatio: 0.2 }]),
    buildTraceFrame(260, sessionToken, [{ wristX: 0.5, wristY: 0.6, indexX: 0.58, indexY: 0.54, pinchRatio: 0.22 }]),
    buildTraceFrame(290, sessionToken, [{ wristX: 0.5, wristY: 0.6, indexX: 0.62, indexY: 0.56, pinchRatio: 0.24 }]),
    // Tracking lost!
    buildTraceFrame(320, sessionToken, []),
    buildTraceFrame(350, sessionToken, []),
    // Reacquired still pinched at new location -> neutral guard prevents bridge stroke
    buildTraceFrame(380, sessionToken, [{ wristX: 0.3, wristY: 0.5, indexX: 0.3, indexY: 0.4, pinchRatio: 0.2 }]),
    // Neutral release observed
    buildTraceFrame(410, sessionToken, [{ wristX: 0.3, wristY: 0.5, indexX: 0.3, indexY: 0.4, pinchRatio: 0.75 }]),
    // Second intentional pinch
    buildTraceFrame(440, sessionToken, [{ wristX: 0.3, wristY: 0.5, indexX: 0.3, indexY: 0.4, pinchRatio: 0.2 }]),
    buildTraceFrame(530, sessionToken, [{ wristX: 0.3, wristY: 0.5, indexX: 0.32, indexY: 0.42, pinchRatio: 0.2 }]),
    // Release
    buildTraceFrame(560, sessionToken, [{ wristX: 0.3, wristY: 0.5, indexX: 0.34, indexY: 0.44, pinchRatio: 0.78 }]),
  ];
}
