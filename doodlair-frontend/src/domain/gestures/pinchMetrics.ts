import { LANDMARK_INDEX, type NormalizedLandmark } from './landmarks.js';

const MIN_PALM_SCALE = 0.02;

export function landmarkDistance2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Estimates palm scale from wrist-to-middle-MCP and index-MCP-to-pinky-MCP spans
 * so pinch distance remains stable across camera distances and moderate hand tilt.
 */
export function computePalmScale(landmarks: readonly NormalizedLandmark[]): number {
  const wrist = landmarks[LANDMARK_INDEX.WRIST];
  const middleMcp = landmarks[LANDMARK_INDEX.MIDDLE_MCP];
  const indexMcp = landmarks[LANDMARK_INDEX.INDEX_MCP];
  const pinkyMcp = landmarks[LANDMARK_INDEX.PINKY_MCP];

  if (!wrist || !middleMcp || !indexMcp || !pinkyMcp) {
    return MIN_PALM_SCALE;
  }

  const palmLength = landmarkDistance2D(wrist, middleMcp);
  const palmWidth = landmarkDistance2D(indexMcp, pinkyMcp);
  const scale = Math.max(palmLength, palmWidth * 1.15);
  return Math.max(MIN_PALM_SCALE, scale);
}

/**
 * Computes scale-normalized thumb-tip to index-tip distance ratio.
 */
export function computePinchRatio(landmarks: readonly NormalizedLandmark[]): number {
  const thumbTip = landmarks[LANDMARK_INDEX.THUMB_TIP];
  const indexTip = landmarks[LANDMARK_INDEX.INDEX_TIP];
  if (!thumbTip || !indexTip) {
    return Number.POSITIVE_INFINITY;
  }
  const tipDist = landmarkDistance2D(thumbTip, indexTip);
  const palmScale = computePalmScale(landmarks);
  return tipDist / palmScale;
}

export function getPointerLandmark(landmarks: readonly NormalizedLandmark[]): NormalizedLandmark {
  const indexTip = landmarks[LANDMARK_INDEX.INDEX_TIP];
  if (!indexTip) {
    return { x: 0.5, y: 0.5 };
  }
  return indexTip;
}
