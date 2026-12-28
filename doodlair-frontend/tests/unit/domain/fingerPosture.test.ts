import { describe, expect, it } from 'vitest';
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
