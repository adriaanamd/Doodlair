import { clamp, type Point2D } from '../documents/geometry.js';

const REFERENCE_FRAME_MS = 1000 / 60;
const DEFAULT_GAP_RESET_MS = 250;

/**
 * Time-aware Exponential Moving Average filter for normalized gesture coordinates.
 * Resets cleanly on reacquisition or long timestamp gaps per PRD §5.2 & §5.6.
 */
export class TimeAwareEmaFilter {
  private lastPoint: Point2D | null = null;
  private lastTimestampMs: number | null = null;
  private readonly gapResetMs: number;

  constructor(gapResetMs = DEFAULT_GAP_RESET_MS) {
    this.gapResetMs = gapResetMs;
  }

  update(rawPoint: Point2D, timestampMs: number, baseSmoothing: number): Point2D {
    const smoothing = clamp(baseSmoothing, 0.05, 1);

    if (
      this.lastPoint === null ||
      this.lastTimestampMs === null ||
      timestampMs < this.lastTimestampMs ||
      timestampMs - this.lastTimestampMs > this.gapResetMs
    ) {
      this.lastPoint = { x: rawPoint.x, y: rawPoint.y };
      this.lastTimestampMs = timestampMs;
      return this.lastPoint;
    }

    const dt = Math.max(1, timestampMs - this.lastTimestampMs);
    // Higher smoothing -> faster response (alpha closer to 1)
    const alpha = clamp(1 - Math.pow(1 - smoothing, dt / REFERENCE_FRAME_MS), 0.02, 1);

    const next: Point2D = {
      x: this.lastPoint.x + (rawPoint.x - this.lastPoint.x) * alpha,
      y: this.lastPoint.y + (rawPoint.y - this.lastPoint.y) * alpha,
    };

    this.lastPoint = next;
    this.lastTimestampMs = timestampMs;
    return next;
  }

  reset(): void {
    this.lastPoint = null;
    this.lastTimestampMs = null;
  }
}
