import {
  LANDMARK_INDEX,
  isValidTrackedHand,
  type NormalizedLandmark,
  type TrackedHand,
} from './landmarks.js';
import { computePalmScale, landmarkDistance2D } from './pinchMetrics.js';

export interface FingerExtensionState {
  readonly thumb: boolean;
  readonly index: boolean;
  readonly middle: boolean;
  readonly ring: boolean;
  readonly pinky: boolean;
  readonly nonThumbCount: number;
  readonly extendedCount: number;
}

export type HandPosture =
  | 'neutral'
  | 'one-finger'
  | 'two-fingers'
  | 'three-fingers'
  | 'open-palm';

export type SaveHandTarget = 'left' | 'right' | 'both';

function isFingerExtended(
  wrist: NormalizedLandmark,
  mcp: NormalizedLandmark,
  pip: NormalizedLandmark,
  tip: NormalizedLandmark,
  palmScale: number,
): boolean {
  const wristToTip = landmarkDistance2D(wrist, tip);
  const wristToPip = landmarkDistance2D(wrist, pip);
  const wristToMcp = landmarkDistance2D(wrist, mcp);
  const mcpToTip = landmarkDistance2D(mcp, tip);

  // Reject curled/closed fists via reach ratio + MCP-to-TIP span
  if (
    wristToTip <= wristToPip * 1.15 ||
    wristToTip <= wristToMcp * 1.48 ||
    mcpToTip <= palmScale * 0.52
  ) {
    return false;
  }

  // Require proximal (MCP->PIP) and distal (PIP->TIP) segments to point in a consistent
  // extended direction (dot product cosine > 0.45, rejecting bent/curled fists even when tilted)
  const v1x = pip.x - mcp.x;
  const v1y = pip.y - mcp.y;
  const v2x = tip.x - pip.x;
  const v2y = tip.y - pip.y;
  const len1 = Math.hypot(v1x, v1y);
  const len2 = Math.hypot(v2x, v2y);
  if (len1 < 1e-4 || len2 < 1e-4) {
    return false;
  }
  const cosAngle = (v1x * v2x + v1y * v2y) / (len1 * len2);
  return cosAngle > 0.45;
}

export function classifyFingerExtension(
  landmarks: readonly NormalizedLandmark[],
): FingerExtensionState {
  const wrist = landmarks[LANDMARK_INDEX.WRIST];
  const thumbIp = landmarks[LANDMARK_INDEX.THUMB_IP];
  const thumbTip = landmarks[LANDMARK_INDEX.THUMB_TIP];
  const indexMcp = landmarks[LANDMARK_INDEX.INDEX_MCP];
  const indexPip = landmarks[LANDMARK_INDEX.INDEX_PIP];
  const indexTip = landmarks[LANDMARK_INDEX.INDEX_TIP];
  const middleMcp = landmarks[LANDMARK_INDEX.MIDDLE_MCP];
  const middlePip = landmarks[LANDMARK_INDEX.MIDDLE_PIP];
  const middleTip = landmarks[LANDMARK_INDEX.MIDDLE_TIP];
  const ringMcp = landmarks[LANDMARK_INDEX.RING_MCP];
  const ringPip = landmarks[LANDMARK_INDEX.RING_PIP];
  const ringTip = landmarks[LANDMARK_INDEX.RING_TIP];
  const pinkyMcp = landmarks[LANDMARK_INDEX.PINKY_MCP];
  const pinkyPip = landmarks[LANDMARK_INDEX.PINKY_PIP];
  const pinkyTip = landmarks[LANDMARK_INDEX.PINKY_TIP];

  if (
    !wrist ||
    !thumbIp ||
    !thumbTip ||
    !indexMcp ||
    !indexPip ||
    !indexTip ||
    !middleMcp ||
    !middlePip ||
    !middleTip ||
    !ringMcp ||
    !ringPip ||
    !ringTip ||
    !pinkyMcp ||
    !pinkyPip ||
    !pinkyTip
  ) {
    return {
      thumb: false,
      index: false,
      middle: false,
      ring: false,
      pinky: false,
      nonThumbCount: 0,
      extendedCount: 0,
    };
  }

  const palmScale = computePalmScale(landmarks);
  const thumb =
    landmarkDistance2D(thumbTip, indexMcp) > palmScale * 0.55 &&
    landmarkDistance2D(thumbTip, pinkyMcp) > landmarkDistance2D(thumbIp, pinkyMcp) * 1.05;

  const index = isFingerExtended(wrist, indexMcp, indexPip, indexTip, palmScale);
  const middle = isFingerExtended(wrist, middleMcp, middlePip, middleTip, palmScale);
  const ring = isFingerExtended(wrist, ringMcp, ringPip, ringTip, palmScale);
  const pinky = isFingerExtended(wrist, pinkyMcp, pinkyPip, pinkyTip, palmScale);

  const nonThumbCount = [index, middle, ring, pinky].filter(Boolean).length;
  const extendedCount = nonThumbCount + (thumb ? 1 : 0);

  return {
    thumb,
    index,
    middle,
    ring,
    pinky,
    nonThumbCount,
    extendedCount,
  };
}

/**
 * Classifies hand posture for Camera-as-Canvas mode:
 * - 1 finger (index only): DRAW
 * - 2 fingers (index + middle): SELECT
 * - 3 fingers (index + middle + ring): SAVE / CLEAR
 * - Open palm (all 4 fingers extended): ERASE
 * - Fist / folded: NEUTRAL
 */
export function classifyHandPosture(landmarks: readonly NormalizedLandmark[]): HandPosture {
  const f = classifyFingerExtension(landmarks);
  if (f.index && f.middle && f.ring && f.pinky) {
    return 'open-palm';
  }
  if (f.index && f.middle && f.ring && !f.pinky) {
    return 'three-fingers';
  }
  if (f.index && f.middle && !f.ring && !f.pinky) {
    return 'two-fingers';
  }
  if (f.index && !f.middle && !f.ring && !f.pinky) {
    return 'one-finger';
  }
  return 'neutral';
}

/**
 * Detects whether 3-finger SAVE posture is shown by Left hand, Right hand, or Both hands.
 */
export function detectThreeFingerSaveTarget(hands: readonly TrackedHand[]): SaveHandTarget | null {
  const threeFingerHands = hands.filter(
    (h) => isValidTrackedHand(h) && classifyHandPosture(h.landmarks) === 'three-fingers',
  );
  if (threeFingerHands.length === 0) {
    return null;
  }
  if (threeFingerHands.length >= 2) {
    return 'both';
  }
  const single = threeFingerHands[0]!;
  if (single.handedness === 'Left') return 'left';
  if (single.handedness === 'Right') return 'right';
  return 'right';
}

export function getPalmCenterLandmark(landmarks: readonly NormalizedLandmark[]): NormalizedLandmark {
  const middleMcp = landmarks[LANDMARK_INDEX.MIDDLE_MCP];
  const indexTip = landmarks[LANDMARK_INDEX.INDEX_TIP];
  if (!middleMcp && !indexTip) return { x: 0.5, y: 0.5 };
  if (!middleMcp) return indexTip!;
  if (!indexTip) return middleMcp;
  return {
    x: (middleMcp.x + indexTip.x) / 2,
    y: (middleMcp.y + indexTip.y) / 2,
  };
}
