import { describe, expect, it } from 'vitest';
import { LANDMARK_INDEX } from '../../../src/domain/gestures/landmarks.js';
import {
  classifyFingerExtension,
  classifyHandPosture,
  detectThreeFingerSaveTarget,
} from '../../../src/domain/gestures/fingerPosture.js';
import { buildPostureHand } from '../../fixtures/fingerPostureFixtures.js';

describe('gesture finger-posture classification', () => {
  it('classifies neutral, 1-finger draw, 2-finger select, 3-finger save, and open-palm erase', () => {
    expect(classifyHandPosture(buildPostureHand({ posture: 'neutral' }).landmarks)).toBe('neutral');
    expect(classifyHandPosture(buildPostureHand({ posture: 'one-finger' }).landmarks)).toBe(
      'one-finger',
    );
    expect(classifyHandPosture(buildPostureHand({ posture: 'two-fingers' }).landmarks)).toBe(
      'two-fingers',
    );
    expect(classifyHandPosture(buildPostureHand({ posture: 'three-fingers' }).landmarks)).toBe(
      'three-fingers',
    );

    const openHand = buildPostureHand({ posture: 'open-palm' });
    expect(classifyHandPosture(openHand.landmarks)).toBe('open-palm');
    expect(classifyFingerExtension(openHand.landmarks).nonThumbCount).toBe(4);
  });

  it('rejects loose or tilted closed fists where index tip sits above wrist in 2D', () => {
    const hand = buildPostureHand({ posture: 'neutral' });
    const lms = [...hand.landmarks];
    const wrist = lms[LANDMARK_INDEX.WRIST]!;
    // Simulate a loose tilted fist: PIP projects forward/up, TIP curls inward/down
    lms[LANDMARK_INDEX.INDEX_MCP] = { x: wrist.x, y: wrist.y - 0.16, z: 0 };
    lms[LANDMARK_INDEX.INDEX_PIP] = { x: wrist.x + 0.02, y: wrist.y - 0.19, z: 0 };
    lms[LANDMARK_INDEX.INDEX_TIP] = { x: wrist.x + 0.05, y: wrist.y - 0.215, z: 0 };
    expect(classifyHandPosture(lms)).toBe('neutral');
  });

  it('detects left, right, and both hands for 3-finger SAVE gesture', () => {
    expect(
      detectThreeFingerSaveTarget([
        buildPostureHand({ posture: 'three-fingers', handedness: 'Left' }),
      ]),
    ).toBe('left');

    expect(
      detectThreeFingerSaveTarget([
        buildPostureHand({ posture: 'three-fingers', handedness: 'Right' }),
      ]),
    ).toBe('right');

    expect(
      detectThreeFingerSaveTarget([
        buildPostureHand({ posture: 'three-fingers', handedness: 'Left' }),
        buildPostureHand({ posture: 'three-fingers', handedness: 'Right' }),
      ]),
    ).toBe('both');

    expect(
      detectThreeFingerSaveTarget([
        buildPostureHand({ posture: 'one-finger', handedness: 'Right' }),
      ]),
    ).toBeNull();
  });
});
