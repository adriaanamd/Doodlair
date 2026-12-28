export const LANDMARK_INDEX = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const;

export const EXPECTED_HAND_LANDMARK_COUNT = 21;
export const MIN_TRACKING_CONFIDENCE = 0.5;

export interface NormalizedLandmark {
  readonly x: number;
  readonly y: number;
  readonly z?: number;
}

export type HandednessLabel = 'Left' | 'Right' | 'Unknown';

export interface TrackedHand {
  readonly landmarks: readonly NormalizedLandmark[];
  readonly handedness: HandednessLabel;
  readonly confidence: number;
}

export interface HandLandmarkFrame {
  readonly timestampMs: number;
  readonly sessionToken: number;
  readonly hands: readonly TrackedHand[];
}

export function isFiniteLandmark(lm: NormalizedLandmark | undefined): lm is NormalizedLandmark {
  if (!lm) return false;
  return (
    Number.isFinite(lm.x) &&
    Number.isFinite(lm.y) &&
    lm.x >= -0.25 &&
    lm.x <= 1.25 &&
    lm.y >= -0.25 &&
    lm.y <= 1.25
  );
}

export function isValidTrackedHand(
  hand: TrackedHand | undefined,
  minConfidence = MIN_TRACKING_CONFIDENCE,
): hand is TrackedHand {
  if (!hand) return false;
  if (!Number.isFinite(hand.confidence) || hand.confidence < minConfidence) return false;
  if (hand.landmarks.length !== EXPECTED_HAND_LANDMARK_COUNT) return false;
  for (let i = 0; i < EXPECTED_HAND_LANDMARK_COUNT; i++) {
    if (!isFiniteLandmark(hand.landmarks[i])) return false;
  }
  return true;
}
