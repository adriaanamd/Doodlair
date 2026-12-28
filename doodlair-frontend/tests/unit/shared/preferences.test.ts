import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  parsePreferencesWithFallback,
} from '../../../src/shared/index.js';

describe('shared preferences validation & fallback', () => {
  it('accepts valid preferences without flagging recovery', () => {
    const parsed = parsePreferencesWithFallback(DEFAULT_PREFERENCES);
    expect(parsed.recoveredFromInvalid).toBe(false);
    expect(parsed.preferences).toEqual(DEFAULT_PREFERENCES);
  });

  it('recovers full defaults for non-object or null values', () => {
    const res = parsePreferencesWithFallback('corrupt');
    expect(res.recoveredFromInvalid).toBe(true);
    expect(res.preferences).toEqual(DEFAULT_PREFERENCES);
  });

  it('preserves valid fields while resetting invalid calibration or theme fields', () => {
    const res = parsePreferencesWithFallback({
      theme: 'light',
      preferredCameraId: 'cam-1',
      showCameraPreview: false,
      calibration: {
        ...DEFAULT_PREFERENCES.calibration,
        pinchEngageRatio: 0.7,
        pinchReleaseRatio: 0.2, // Invalid: release <= engage
      },
    });
    expect(res.recoveredFromInvalid).toBe(true);
    expect(res.preferences.theme).toBe('light');
    expect(res.preferences.preferredCameraId).toBe('cam-1');
    expect(res.preferences.showCameraPreview).toBe(false);
    expect(res.preferences.calibration).toEqual(DEFAULT_PREFERENCES.calibration);
  });
});
