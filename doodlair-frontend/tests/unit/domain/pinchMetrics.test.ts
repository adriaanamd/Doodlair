import { describe, expect, it } from 'vitest';
import {
  computePalmScale,
  computePinchRatio,
} from '../../../src/domain/gestures/pinchMetrics.js';
import { isValidTrackedHand } from '../../../src/domain/gestures/landmarks.js';
import { buildSyntheticHand } from '../../fixtures/landmarkFixtures.js';

describe('gesture pinch metrics & landmark validation', () => {
  it('computes scale-invariant pinch ratio across hand distances', () => {
    const nearHand = buildSyntheticHand({
      wristX: 0.5,
      wristY: 0.7,
      palmScale: 0.28,
      indexX: 0.5,
      indexY: 0.4,
      pinchRatio: 0.25,
    });
    const farHand = buildSyntheticHand({
      wristX: 0.5,
      wristY: 0.7,
      palmScale: 0.12,
      indexX: 0.5,
      indexY: 0.4,
      pinchRatio: 0.25,
    });

    expect(computePalmScale(nearHand.landmarks)).toBeCloseTo(0.28, 3);
    expect(computePinchRatio(nearHand.landmarks)).toBeCloseTo(0.25, 3);
    expect(computePinchRatio(farHand.landmarks)).toBeCloseTo(0.25, 3);
  });

  it('rejects low-confidence, incomplete, or NaN landmark hands', () => {
    const valid = buildSyntheticHand({
      wristX: 0.5,
      wristY: 0.6,
      indexX: 0.5,
      indexY: 0.4,
      pinchRatio: 0.6,
    });
    expect(isValidTrackedHand(valid)).toBe(true);
    expect(isValidTrackedHand({ ...valid, confidence: 0.3 })).toBe(false);
    expect(isValidTrackedHand({ ...valid, landmarks: valid.landmarks.slice(0, 10) })).toBe(false);

    const badLm = [...valid.landmarks];
    badLm[0] = { x: Number.NaN, y: 0.5 };
    expect(isValidTrackedHand({ ...valid, landmarks: badLm })).toBe(false);
  });
});
