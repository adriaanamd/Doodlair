import type { CalibrationProfile, StrokeTool } from '../../shared/index.js';
import type { Point2D } from '../documents/geometry.js';
import { mapNormalizedPointToCanvas } from './calibration.js';
import type { SaveHandTarget } from './fingerPosture.js';
import {
  LANDMARK_INDEX,
  isValidTrackedHand,
  type HandLandmarkFrame,
  type TrackedHand,
} from './landmarks.js';
import { computePinchRatio, getPointerLandmark } from './pinchMetrics.js';
import { TimeAwareEmaFilter } from './pointerFilter.js';

export type GestureTrackingState =
  | 'disabled'
  | 'initializing'
  | 'searching'
  | 'hover'
  | 'arming'
  | 'drawing'
  | 'lost'
  | 'error';

export type AirSubMode = 'neutral' | 'draw' | 'select' | 'erase' | 'save-pending';

export type GestureEvent =
  | { type: 'state-changed'; state: GestureTrackingState; reason?: string }
  | {
      type: 'pointer-hover';
      canvasPoint: Point2D;
      outOfBounds: boolean;
      pinchRatio: number;
      armingProgress: number;
      timestampMs: number;
    }
  | {
      type: 'stroke-begin';
      canvasPoint: Point2D;
      pinchRatio: number;
      toolOverride?: StrokeTool;
      timestampMs: number;
    }
  | {
      type: 'stroke-move';
      canvasPoint: Point2D;
      pinchRatio: number;
      timestampMs: number;
    }
  | {
      type: 'stroke-end';
      reason: 'release' | 'tracking-lost' | 'disabled' | 'paused' | 'ambiguity' | 'mode-switch';
      timestampMs: number;
    }
  | {
      type: 'save-gesture';
      target: SaveHandTarget;
      timestampMs: number;
    };

export interface GestureFrameResult {
  readonly state: GestureTrackingState;
  readonly airSubMode: AirSubMode;
  readonly pointer: Point2D | null;
  readonly outOfBounds: boolean;
  readonly speedClamped?: boolean;
  readonly pinchRatio: number | null;
  readonly armingProgress: number;
  readonly saveTarget: SaveHandTarget | null;
  readonly saveProgress: number;
  readonly events: readonly GestureEvent[];
}

const MAX_CONTINUITY_JUMP = 0.35;
const AMBIGUITY_DISTANCE_EPSILON = 0.06;
const MAX_FRAME_GAP_MS = 450;

/**
 * Deterministic temporal gesture state machine implementing PRD §5.4–5.6:
 * - Hysteresis thresholds (engage < release)
 * - Confirmation arming window
 * - Session-generation token filtering for stale worker frames
 * - Neutral released-hand requirement after reacquisition
 * - Multi-hand continuity tie-breaking and ambiguity pause
 */
export class GestureStateMachine {
  private state: GestureTrackingState = 'disabled';
  private sessionToken = 0;
  private profile: CalibrationProfile;
  private canvasWidth: number;
  private canvasHeight: number;

  private readonly pointerFilter = new TimeAwareEmaFilter();
  private armingStartMs: number | null = null;
  private lastValidTimestampMs: number | null = null;
  private lastWristAnchor: Point2D | null = null;
  private requiresNeutralRelease = true;
  private paused = false;

  constructor(params: {
    profile: CalibrationProfile;
    canvasWidth: number;
    canvasHeight: number;
  }) {
    this.profile = params.profile;
    this.canvasWidth = params.canvasWidth;
    this.canvasHeight = params.canvasHeight;
  }

  getState(): GestureTrackingState {
    return this.state;
  }

  getSessionToken(): number {
    return this.sessionToken;
  }

  isPaused(): boolean {
    return this.paused;
  }

  updateCalibration(profile: CalibrationProfile): void {
    this.profile = profile;
  }

  updateCanvasSize(width: number, height: number): void {
    this.canvasWidth = width;
    this.canvasHeight = height;
  }

  enable(): number {
    this.sessionToken += 1;
    this.resetTrackingState();
    this.paused = false;
    this.state = 'initializing';
    return this.sessionToken;
  }

  markReady(): void {
    if (this.state === 'initializing' || this.state === 'error') {
      this.resetTrackingState();
      this.state = 'searching';
    }
  }

  markError(): void {
    this.sessionToken += 1;
    this.resetTrackingState();
    this.state = 'error';
  }

  disable(timestampMs = 0): readonly GestureEvent[] {
    const events: GestureEvent[] = [];
    if (this.state === 'drawing') {
      events.push({ type: 'stroke-end', reason: 'disabled', timestampMs });
    }
    this.sessionToken += 1;
    this.resetTrackingState();
    this.paused = false;
    if (this.state !== 'disabled') {
      this.state = 'disabled';
      events.push({ type: 'state-changed', state: 'disabled' });
    }
    return events;
  }

  setPaused(paused: boolean, timestampMs = 0): readonly GestureEvent[] {
    const events: GestureEvent[] = [];
    this.paused = paused;
    if (paused && this.state === 'drawing') {
      events.push({ type: 'stroke-end', reason: 'paused', timestampMs });
      this.state = 'hover';
      this.requiresNeutralRelease = true;
      this.armingStartMs = null;
      events.push({ type: 'state-changed', state: 'hover', reason: 'Air mode paused' });
    }
    return events;
  }

  private resetTrackingState(): void {
    this.pointerFilter.reset();
    this.armingStartMs = null;
    this.lastValidTimestampMs = null;
    this.lastWristAnchor = null;
    this.requiresNeutralRelease = true;
  }

  private selectActiveHand(hands: readonly TrackedHand[]): {
    hand: TrackedHand | null;
    ambiguous: boolean;
  } {
    const valid = hands.filter((h) => isValidTrackedHand(h));
    if (valid.length === 0) {
      return { hand: null, ambiguous: false };
    }
    if (valid.length === 1) {
      return { hand: valid[0] ?? null, ambiguous: false };
    }

    // Multi-hand continuity: score each hand by proximity to prior wrist and preferred handedness
    const preferredLabel = this.profile.dominantHand === 'right' ? 'Right' : 'Left';

    if (this.lastWristAnchor) {
      const anchor = this.lastWristAnchor;
      const scored = valid
        .map((hand) => {
          const wrist = hand.landmarks[LANDMARK_INDEX.WRIST]!;
          const dist = Math.hypot(wrist.x - anchor.x, wrist.y - anchor.y);
          return { hand, dist };
        })
        .sort((a, b) => a.dist - b.dist);

      const best = scored[0]!;
      const runnerUp = scored[1]!;

      if (
        Math.abs(best.dist - runnerUp.dist) < AMBIGUITY_DISTANCE_EPSILON &&
        best.dist > 0.1
      ) {
        return { hand: null, ambiguous: true };
      }
      if (best.dist <= MAX_CONTINUITY_JUMP) {
        return { hand: best.hand, ambiguous: false };
      }
    }

    const preferredMatches = valid.filter((h) => h.handedness === preferredLabel);
    if (preferredMatches.length === 1) {
      return { hand: preferredMatches[0] ?? null, ambiguous: false };
    }

    // Two hands appeared without clear continuity or single preferred handedness: pause safely
    return { hand: null, ambiguous: true };
  }

  processFrame(frame: HandLandmarkFrame): GestureFrameResult {
    const events: GestureEvent[] = [];

    // Ignore frames from disabled/error states or stale session tokens
    if (
      this.state === 'disabled' ||
      this.state === 'error' ||
      this.state === 'initializing' ||
      frame.sessionToken !== this.sessionToken
    ) {
      return {
        state: this.state,
        airSubMode: 'neutral',
        pointer: null,
        outOfBounds: false,
        pinchRatio: null,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // Ignore out-of-order timestamps
    if (this.lastValidTimestampMs !== null && frame.timestampMs < this.lastValidTimestampMs) {
      return {
        state: this.state,
        airSubMode: 'neutral',
        pointer: null,
        outOfBounds: false,
        pinchRatio: null,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // Handle large frame gaps (e.g. OS suspend/resume)
    if (
      this.lastValidTimestampMs !== null &&
      frame.timestampMs - this.lastValidTimestampMs > MAX_FRAME_GAP_MS
    ) {
      if (this.state === 'drawing') {
        events.push({ type: 'stroke-end', reason: 'tracking-lost', timestampMs: frame.timestampMs });
      }
      this.resetTrackingState();
      this.state = 'lost';
      events.push({ type: 'state-changed', state: 'lost', reason: 'Frame gap exceeded limit' });
    }

    const { hand, ambiguous } = this.selectActiveHand(frame.hands);
    if (!hand) {
      const prevState = this.state;
      if (prevState === 'drawing') {
        events.push({
          type: 'stroke-end',
          reason: ambiguous ? 'ambiguity' : 'tracking-lost',
          timestampMs: frame.timestampMs,
        });
      }
      this.armingStartMs = null;
      this.pointerFilter.reset();
      this.requiresNeutralRelease = true;

      if (prevState === 'hover' || prevState === 'arming' || prevState === 'drawing') {
        this.state = 'lost';
        events.push({
          type: 'state-changed',
          state: 'lost',
          reason: ambiguous ? 'Multiple hands detected' : 'Hand tracking lost',
        });
      } else if (prevState === 'lost') {
        this.state = 'searching';
        events.push({ type: 'state-changed', state: 'searching' });
      }

      return {
        state: this.state,
        airSubMode: 'neutral',
        pointer: null,
        outOfBounds: false,
        pinchRatio: null,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // Valid active hand acquired
    this.lastValidTimestampMs = frame.timestampMs;
    const wrist = hand.landmarks[LANDMARK_INDEX.WRIST]!;
    this.lastWristAnchor = { x: wrist.x, y: wrist.y };

    const rawPointer = getPointerLandmark(hand.landmarks);
    const smoothedNorm = this.pointerFilter.update(
      rawPointer,
      frame.timestampMs,
      this.profile.smoothingFactor,
      this.state === 'drawing' ? undefined : null,
    );
    const mapped = mapNormalizedPointToCanvas(
      smoothedNorm,
      this.profile,
      this.canvasWidth,
      this.canvasHeight,
    );
    const pinchRatio = computePinchRatio(hand.landmarks);

    // Reacquisition requires observing a released neutral hand before drawing can arm
    if (this.requiresNeutralRelease) {
      if (pinchRatio >= this.profile.pinchReleaseRatio) {
        this.requiresNeutralRelease = false;
      }
      if (this.state === 'searching' || this.state === 'lost') {
        this.state = 'hover';
        events.push({ type: 'state-changed', state: 'hover' });
      }
      events.push({
        type: 'pointer-hover',
        canvasPoint: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        timestampMs: frame.timestampMs,
      });
      return {
        state: this.state,
        airSubMode: 'neutral',
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // If paused by user, update pointer hover only (never arm/draw)
    if (this.paused) {
      if (this.state === 'searching' || this.state === 'lost') {
        this.state = 'hover';
        events.push({ type: 'state-changed', state: 'hover' });
      }
      events.push({
        type: 'pointer-hover',
        canvasPoint: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        timestampMs: frame.timestampMs,
      });
      return {
        state: this.state,
        airSubMode: 'neutral',
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // Core state transitions
    if (this.state === 'searching' || this.state === 'lost') {
      this.state = 'hover';
      events.push({ type: 'state-changed', state: 'hover' });
    }

    if (this.state === 'hover') {
      if (pinchRatio <= this.profile.pinchEngageRatio && !mapped.outOfBounds) {
        this.state = 'arming';
        this.armingStartMs = frame.timestampMs;
        events.push({ type: 'state-changed', state: 'arming' });
        events.push({
          type: 'pointer-hover',
          canvasPoint: mapped.point,
          outOfBounds: mapped.outOfBounds,
          pinchRatio,
          armingProgress: 0,
          timestampMs: frame.timestampMs,
        });
        return {
          state: this.state,
          airSubMode: 'neutral',
          pointer: mapped.point,
          outOfBounds: mapped.outOfBounds,
          pinchRatio,
          armingProgress: 0,
          saveTarget: null,
          saveProgress: 0,
          events,
        };
      }

      events.push({
        type: 'pointer-hover',
        canvasPoint: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        timestampMs: frame.timestampMs,
      });
      return {
        state: this.state,
        airSubMode: 'neutral',
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    if (this.state === 'arming') {
      // Hysteresis: reject candidate if ratio exceeds engage + small margin or goes above release
      if (pinchRatio >= this.profile.pinchReleaseRatio || mapped.outOfBounds) {
        this.armingStartMs = null;
        this.state = 'hover';
        events.push({ type: 'state-changed', state: 'hover', reason: 'Candidate pinch released' });
        events.push({
          type: 'pointer-hover',
          canvasPoint: mapped.point,
          outOfBounds: mapped.outOfBounds,
          pinchRatio,
          armingProgress: 0,
          timestampMs: frame.timestampMs,
        });
        return {
          state: this.state,
          airSubMode: 'neutral',
          pointer: mapped.point,
          outOfBounds: mapped.outOfBounds,
          pinchRatio,
          armingProgress: 0,
          saveTarget: null,
          saveProgress: 0,
          events,
        };
      }

      const elapsed = frame.timestampMs - (this.armingStartMs ?? frame.timestampMs);
      const progress = Math.min(1, elapsed / this.profile.armingDurationMs);
      if (elapsed >= this.profile.armingDurationMs) {
        this.armingStartMs = null;
        this.state = 'drawing';
        events.push({ type: 'state-changed', state: 'drawing' });
        events.push({
          type: 'stroke-begin',
          canvasPoint: mapped.point,
          pinchRatio,
          timestampMs: frame.timestampMs,
        });
        return {
          state: this.state,
          airSubMode: 'draw',
          pointer: mapped.point,
          outOfBounds: mapped.outOfBounds,
          pinchRatio,
          armingProgress: 1,
          saveTarget: null,
          saveProgress: 0,
          events,
        };
      }

      events.push({
        type: 'pointer-hover',
        canvasPoint: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: progress,
        timestampMs: frame.timestampMs,
      });
      return {
        state: this.state,
        airSubMode: 'neutral',
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: progress,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // state === 'drawing'
    if (pinchRatio >= this.profile.pinchReleaseRatio) {
      this.state = 'hover';
      events.push({ type: 'stroke-end', reason: 'release', timestampMs: frame.timestampMs });
      events.push({ type: 'state-changed', state: 'hover' });
      events.push({
        type: 'pointer-hover',
        canvasPoint: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        timestampMs: frame.timestampMs,
      });
      return {
        state: this.state,
        airSubMode: 'neutral',
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    events.push({
      type: 'stroke-move',
      canvasPoint: mapped.point,
      pinchRatio,
      timestampMs: frame.timestampMs,
    });
    return {
      state: this.state,
      airSubMode: 'draw',
      pointer: mapped.point,
      outOfBounds: mapped.outOfBounds,
      pinchRatio,
      armingProgress: 1,
      saveTarget: null,
      saveProgress: 0,
      events,
    };
  }
}
