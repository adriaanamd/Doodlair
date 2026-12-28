import { describe, expect, it } from 'vitest';
import { DEFAULT_CALIBRATION_PROFILE } from '../../../src/shared/index.js';
import {
  mapNormalizedPointToCanvas,
  solveCalibrationProfile,
} from '../../../src/domain/gestures/calibration.js';

describe('gesture calibration mapping & solver', () => {
  it('maps mirrored normalized camera coordinates to logical canvas coordinates', () => {
    const mirrored = mapNormalizedPointToCanvas(
      { x: 0.15, y: 0.15 },
      { ...DEFAULT_CALIBRATION_PROFILE, mirrored: true },
      1920,
      1080,
    );
    // mirrored x = 1 - 0.15 = 0.85 -> maxX of bounds -> 1920
    expect(mirrored.point.x).toBeCloseTo(1920, 3);
    expect(mirrored.point.y).toBeCloseTo(0, 3);
    expect(mirrored.outOfBounds).toBe(false);

    const oob = mapNormalizedPointToCanvas(
      { x: 0.01, y: 0.5 },
      { ...DEFAULT_CALIBRATION_PROFILE, mirrored: false },
      1920,
      1080,
    );
    expect(oob.outOfBounds).toBe(true);
    expect(oob.point.x).toBe(0);
  });

  it('rejects insufficient or overlapping calibration samples', () => {
    const tooFew = solveCalibrationProfile({
      dominantHand: 'right',
      mirrored: true,
      reachPoints: [],
      openRatios: [0.8, 0.82],
      pinchRatios: [0.2, 0.22],
    });
    expect(tooFew.ok).toBe(false);

    const overlap = solveCalibrationProfile({
      dominantHand: 'right',
      mirrored: true,
      reachPoints: [],
      openRatios: [0.3, 0.31, 0.32, 0.31, 0.3],
      pinchRatios: [0.27, 0.28, 0.29, 0.27, 0.28],
    });
    expect(overlap.ok).toBe(false);
  });

  it('solves valid hysteresis profile and reach bounds from clean samples', () => {
    const solved = solveCalibrationProfile({
      dominantHand: 'left',
      mirrored: false,
      reachPoints: [
        { x: 0.1, y: 0.12 },
        { x: 0.9, y: 0.12 },
        { x: 0.9, y: 0.88 },
        { x: 0.1, y: 0.88 },
      ],
      openRatios: [0.75, 0.78, 0.8, 0.76, 0.82],
      pinchRatios: [0.18, 0.2, 0.21, 0.19, 0.22],
      nowIso: '2026-12-28T02:00:00.000Z',
    });
    expect(solved.ok).toBe(true);
    if (solved.ok) {
      expect(solved.profile.dominantHand).toBe('left');
      expect(solved.profile.pinchReleaseRatio).toBeGreaterThan(solved.profile.pinchEngageRatio);
      expect(solved.profile.bounds.minX).toBeCloseTo(0.1, 2);
      expect(solved.profile.bounds.maxX).toBeCloseTo(0.9, 2);
    }
  });
});
