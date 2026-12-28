import {
  EXPECTED_HAND_LANDMARK_COUNT,
  LANDMARK_INDEX,
  type HandLandmarkFrame,
  type HandPosture,
  type HandednessLabel,
  type NormalizedLandmark,
  type TrackedHand,
} from '../../src/domain/index.js';

export interface PostureHandSpec {
  readonly posture: HandPosture;
  readonly pointerX?: number;
  readonly pointerY?: number;
  readonly handedness?: HandednessLabel;
  readonly confidence?: number;
}

function setFingerJoints(
  lms: NormalizedLandmark[],
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number,
  x: number,
  wristY: number,
  extended: boolean,
): void {
  lms[mcpIdx] = { x, y: wristY - 0.16, z: 0 };
  if (extended) {
    lms[pipIdx] = { x, y: wristY - 0.26, z: 0 };
    lms[dipIdx] = { x, y: wristY - 0.34, z: 0 };
    lms[tipIdx] = { x, y: wristY - 0.42, z: 0 };
  } else {
    lms[pipIdx] = { x, y: wristY - 0.21, z: 0 };
    lms[dipIdx] = { x, y: wristY - 0.15, z: 0 };
    lms[tipIdx] = { x, y: wristY - 0.11, z: 0 };
  }
}

export function buildPostureHand(spec: PostureHandSpec): TrackedHand {
  const cx = spec.pointerX ?? 0.5;
  const wristY = (spec.pointerY ?? 0.5) + 0.42;

  const lms: NormalizedLandmark[] = Array.from(
    { length: EXPECTED_HAND_LANDMARK_COUNT },
    () => ({ x: cx, y: wristY, z: 0 }),
  );

  lms[LANDMARK_INDEX.WRIST] = { x: cx, y: wristY, z: 0 };

  const indexExt = spec.posture !== 'neutral';
  const middleExt =
    spec.posture === 'two-fingers' ||
    spec.posture === 'three-fingers' ||
    spec.posture === 'open-palm';
  const ringExt = spec.posture === 'three-fingers' || spec.posture === 'open-palm';
  const pinkyExt = spec.posture === 'open-palm';
  const thumbExt = spec.posture === 'open-palm';

  // Thumb
  lms[LANDMARK_INDEX.THUMB_CMC] = { x: cx - 0.04, y: wristY - 0.05, z: 0 };
  lms[LANDMARK_INDEX.THUMB_MCP] = { x: cx - 0.07, y: wristY - 0.1, z: 0 };
  lms[LANDMARK_INDEX.THUMB_IP] = {
    x: thumbExt ? cx - 0.12 : cx - 0.04,
    y: wristY - 0.14,
    z: 0,
  };
  lms[LANDMARK_INDEX.THUMB_TIP] = {
    x: thumbExt ? cx - 0.17 : cx - 0.02,
    y: wristY - 0.16,
    z: 0,
  };

  setFingerJoints(
    lms,
    LANDMARK_INDEX.INDEX_MCP,
    LANDMARK_INDEX.INDEX_PIP,
    LANDMARK_INDEX.INDEX_DIP,
    LANDMARK_INDEX.INDEX_TIP,
    cx,
    wristY,
    indexExt,
  );
  setFingerJoints(
    lms,
    LANDMARK_INDEX.MIDDLE_MCP,
    LANDMARK_INDEX.MIDDLE_PIP,
    LANDMARK_INDEX.MIDDLE_DIP,
    LANDMARK_INDEX.MIDDLE_TIP,
    cx + 0.03,
    wristY,
    middleExt,
  );
  setFingerJoints(
    lms,
    LANDMARK_INDEX.RING_MCP,
    LANDMARK_INDEX.RING_PIP,
    LANDMARK_INDEX.RING_DIP,
    LANDMARK_INDEX.RING_TIP,
    cx + 0.06,
    wristY,
    ringExt,
  );
  setFingerJoints(
    lms,
    LANDMARK_INDEX.PINKY_MCP,
    LANDMARK_INDEX.PINKY_PIP,
    LANDMARK_INDEX.PINKY_DIP,
    LANDMARK_INDEX.PINKY_TIP,
    cx + 0.09,
    wristY,
    pinkyExt,
  );

  return {
    landmarks: lms,
    handedness: spec.handedness ?? 'Right',
    confidence: spec.confidence ?? 0.95,
  };
}

export function buildPostureFrame(
  timestampMs: number,
  sessionToken: number,
  hands: readonly PostureHandSpec[],
): HandLandmarkFrame {
  return {
    timestampMs,
    sessionToken,
    hands: hands.map((h) => buildPostureHand(h)),
  };
}
