import {
  DEFAULT_CALIBRATION_PROFILE,
  type CalibrationBounds,
  type CalibrationProfile,
  type DominantHand,
} from '../../shared/index.js';
import { clamp, type Point2D } from '../documents/geometry.js';

export interface MappedCanvasPoint {
  readonly point: Point2D;
  readonly normalizedX: number;
  readonly normalizedY: number;
  readonly outOfBounds: boolean;
}

export function mapNormalizedPointToCanvas(
  rawNormalized: Point2D,
  profile: CalibrationProfile,
  canvasWidth: number,
  canvasHeight: number,
): MappedCanvasPoint {
  const orientedX = profile.mirrored ? 1 - rawNormalized.x : rawNormalized.x;
  const orientedY = rawNormalized.y;

  const spanX = Math.max(0.1, profile.bounds.maxX - profile.bounds.minX);
  const spanY = Math.max(0.1, profile.bounds.maxY - profile.bounds.minY);

  const rawNormX = (orientedX - profile.bounds.minX) / spanX;
  const rawNormY = (orientedY - profile.bounds.minY) / spanY;

  const outOfBounds = rawNormX < 0 || rawNormX > 1 || rawNormY < 0 || rawNormY > 1;
  const clampedX = clamp(rawNormX, 0, 1);
  const clampedY = clamp(rawNormY, 0, 1);

  return {
    point: {
      x: clampedX * canvasWidth,
      y: clampedY * canvasHeight,
    },
    normalizedX: clampedX,
    normalizedY: clampedY,
    outOfBounds,
  };
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  }
  return sorted[mid] ?? 0;
}

export type CalibrationSolveResult =
  | { ok: true; profile: CalibrationProfile }
  | { ok: false; message: string };

export const MIN_CALIBRATION_SAMPLES = 5;
const MIN_OPEN_PINCH_SEPARATION = 0.08;

/**
 * Derives bounded hysteresis thresholds and reach bounds from collected user calibration samples.
 * Rejects insufficient or overlapping open/pinch distributions per PRD §5.5.
 */
export function solveCalibrationProfile(params: {
  dominantHand: DominantHand;
  mirrored: boolean;
  reachPoints: readonly Point2D[];
  openRatios: readonly number[];
  pinchRatios: readonly number[];
  armingDurationMs?: number;
  smoothingFactor?: number;
  nowIso?: string;
}): CalibrationSolveResult {
  if (params.openRatios.length < MIN_CALIBRATION_SAMPLES) {
    return {
      ok: false,
      message: `Need at least ${MIN_CALIBRATION_SAMPLES} open-hand samples (have ${params.openRatios.length}).`,
    };
  }
  if (params.pinchRatios.length < MIN_CALIBRATION_SAMPLES) {
    return {
      ok: false,
      message: `Need at least ${MIN_CALIBRATION_SAMPLES} pinch samples (have ${params.pinchRatios.length}).`,
    };
  }

  const openMedian = median(params.openRatios);
  const pinchMedian = median(params.pinchRatios);
  const separation = openMedian - pinchMedian;

  if (separation < MIN_OPEN_PINCH_SEPARATION) {
    return {
      ok: false,
      message:
        'Open-hand and pinch samples overlap too closely. Try opening your fingers wider between samples.',
    };
  }

  // Place engage slightly above pinch median and release cleanly higher with hysteresis gap
  const engage = clamp(Number((pinchMedian + separation * 0.3).toFixed(3)), 0.1, 0.7);
  const release = clamp(
    Number(Math.max(engage + 0.08, pinchMedian + separation * 0.62).toFixed(3)),
    engage + 0.05,
    0.92,
  );

  let bounds: CalibrationBounds = { ...DEFAULT_CALIBRATION_PROFILE.bounds };
  if (params.reachPoints.length >= 4) {
    const xs = params.reachPoints.map((p) => (params.mirrored ? 1 - p.x : p.x));
    const ys = params.reachPoints.map((p) => p.y);
    const minX = clamp(Math.min(...xs), 0.02, 0.45);
    const maxX = clamp(Math.max(...xs), 0.55, 0.98);
    const minY = clamp(Math.min(...ys), 0.02, 0.45);
    const maxY = clamp(Math.max(...ys), 0.55, 0.98);
    if (maxX - minX >= 0.2 && maxY - minY >= 0.2) {
      bounds = {
        minX: Number(minX.toFixed(3)),
        maxX: Number(maxX.toFixed(3)),
        minY: Number(minY.toFixed(3)),
        maxY: Number(maxY.toFixed(3)),
      };
    }
  }

  return {
    ok: true,
    profile: {
      dominantHand: params.dominantHand,
      mirrored: params.mirrored,
      bounds,
      pinchEngageRatio: engage,
      pinchReleaseRatio: release,
      armingDurationMs: params.armingDurationMs ?? DEFAULT_CALIBRATION_PROFILE.armingDurationMs,
      smoothingFactor: params.smoothingFactor ?? DEFAULT_CALIBRATION_PROFILE.smoothingFactor,
      calibratedAt: params.nowIso ?? new Date().toISOString(),
    },
  };
}
