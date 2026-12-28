import { clamp, type Point2D } from '../documents/geometry.js';

const REFERENCE_FRAME_MS = 1000 / 60;
const DEFAULT_GAP_RESET_MS = 250;
const DEFAULT_MAX_SPEED_PER_SEC = 2.4;

/**
 * Speed-adaptive, velocity-clamped Exponential Moving Average filter for gesture coordinates.
 * - Dampens micro-jitter at low speeds
 * - Increases responsiveness during normal drawing
 * - Enforces a per-second speed cap to reject motion-blur teleportation spikes
 * - Resets cleanly on reacquisition or long timestamp gaps per PRD §5.2 & §5.6
 */
export class TimeAwareEmaFilter {
  private lastPoint: Point2D | null = null;
  private lastTimestampMs: number | null = null;
  private lastSpeedClamped = false;
  private readonly gapResetMs: number;
  private readonly maxSpeedPerSec: number;

  constructor(gapResetMs = DEFAULT_GAP_RESET_MS, maxSpeedPerSec = DEFAULT_MAX_SPEED_PER_SEC) {
    this.gapResetMs = gapResetMs;
    this.maxSpeedPerSec = maxSpeedPerSec;
  }

  wasSpeedClamped(): boolean {
    return this.lastSpeedClamped;
  }

  update(
    rawPoint: Point2D,
    timestampMs: number,
    baseSmoothing: number,
    maxSpeedPerSecOverride: number | null = this.maxSpeedPerSec,
  ): Point2D {
    const smoothing = clamp(baseSmoothing, 0.05, 1);

    if (
      this.lastPoint === null ||
      this.lastTimestampMs === null ||
      timestampMs < this.lastTimestampMs ||
      timestampMs - this.lastTimestampMs > this.gapResetMs
    ) {
      this.lastPoint = { x: rawPoint.x, y: rawPoint.y };
      this.lastTimestampMs = timestampMs;
      this.lastSpeedClamped = false;
      return this.lastPoint;
    }

    const dtMs = Math.max(1, timestampMs - this.lastTimestampMs);
    const dtSec = dtMs / 1000;

    const dx = rawPoint.x - this.lastPoint.x;
    const dy = rawPoint.y - this.lastPoint.y;
    const rawDist = Math.hypot(dx, dy);

    // Enforce speed limit (when enabled) to prevent 1-frame motion-blur spikes from shooting across the canvas
    let targetX = rawPoint.x;
    let targetY = rawPoint.y;
    const effectiveMaxSpeed =
      maxSpeedPerSecOverride !== null && Number.isFinite(maxSpeedPerSecOverride)
        ? maxSpeedPerSecOverride
        : null;
    if (effectiveMaxSpeed !== null) {
      const maxStep = effectiveMaxSpeed * dtSec;
      if (rawDist > maxStep && rawDist > 1e-6) {
        const ratio = maxStep / rawDist;
        targetX = this.lastPoint.x + dx * ratio;
        targetY = this.lastPoint.y + dy * ratio;
        this.lastSpeedClamped = true;
      } else {
        this.lastSpeedClamped = false;
      }
    } else {
      this.lastSpeedClamped = false;
    }

    // Adaptive smoothing: calmer at slow precision speeds, snappier at normal drawing speeds
    const speedCapForFactor = effectiveMaxSpeed ?? 2.4;
    const speed = Math.min(rawDist / Math.max(0.004, dtSec), speedCapForFactor);
    const speedFactor = clamp(speed / 1.4, 0, 1);
    const adaptiveSmoothing = clamp(smoothing * (0.45 + 0.55 * speedFactor), 0.12, 0.95);
    const alpha = clamp(1 - Math.pow(1 - adaptiveSmoothing, dtMs / REFERENCE_FRAME_MS), 0.04, 1);

    const next: Point2D = {
      x: this.lastPoint.x + (targetX - this.lastPoint.x) * alpha,
      y: this.lastPoint.y + (targetY - this.lastPoint.y) * alpha,
    };

    this.lastPoint = next;
    this.lastTimestampMs = timestampMs;
    return next;
  }

  reset(): void {
    this.lastPoint = null;
    this.lastTimestampMs = null;
    this.lastSpeedClamped = false;
  }
}
