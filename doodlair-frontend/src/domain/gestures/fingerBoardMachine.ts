import type { CalibrationProfile, StrokeTool } from '../../shared/index.js';
import type { Point2D } from '../documents/geometry.js';
import { mapNormalizedPointToCanvas } from './calibration.js';
import {
  classifyHandPosture,
  detectThreeFingerSaveTarget,
  getPalmCenterLandmark,
  type HandPosture,
  type SaveHandTarget,
} from './fingerPosture.js';
import type {
  AirSubMode,
  GestureEvent,
  GestureFrameResult,
  GestureTrackingState,
} from './gestureStateMachine.js';
import {
  LANDMARK_INDEX,
  isValidTrackedHand,
  type HandLandmarkFrame,
  type TrackedHand,
} from './landmarks.js';
import { computePinchRatio, getPointerLandmark } from './pinchMetrics.js';
import { TimeAwareEmaFilter } from './pointerFilter.js';

const POSTURE_STABILITY_MS = 45;
const RELEASE_DEBOUNCE_MS = 100;
const LOSS_GRACE_MS = 180;
const SAVE_HOLD_MS = 450;
const SAVE_COOLDOWN_MS = 1600;
const MAX_FRAME_GAP_MS = 450;

const FULL_CAMERA_BOUNDS = {
  minX: 0.03,
  maxX: 0.97,
  minY: 0.03,
  maxY: 0.97,
} as const;

/**
 * Finger-count temporal state machine for Camera-as-Canvas mode:
 * - 1 finger: DRAW mode (draws with current color/tool)
 * - 2 fingers: SELECT mode (hover over colors, eraser, hand)
 * - 3 fingers: SAVE / CLEAR (Left = Save & Export, Right = Save Only, Both = Clear Canvas confirm)
 * - Open palm: ERASE mode (erases board artwork)
 * - Fist / neutral: lifts stroke without drawing
 *
 * Includes short grace & debounce windows so fast hand motion blur never cuts off strokes.
 */
export class FingerBoardStateMachine {
  private state: GestureTrackingState = 'disabled';
  private airSubMode: AirSubMode = 'neutral';
  private sessionToken = 0;
  private profile: CalibrationProfile;
  private canvasWidth: number;
  private canvasHeight: number;

  private readonly pointerFilter = new TimeAwareEmaFilter();
  private lastValidTimestampMs: number | null = null;
  private lastWristAnchor: Point2D | null = null;
  private lastMappedPoint: Point2D | null = null;
  private paused = false;

  private activeStrokeTool: StrokeTool | null = null;
  private candidatePosture: HandPosture = 'neutral';
  private candidateSinceMs: number | null = null;
  private lostSinceMs: number | null = null;

  private saveCandidateTarget: SaveHandTarget | null = null;
  private saveHoldStartMs: number | null = null;
  private saveCooldownUntilMs = 0;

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

  getAirSubMode(): AirSubMode {
    return this.airSubMode;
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
    if (this.activeStrokeTool !== null) {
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
    if (paused && this.activeStrokeTool !== null) {
      events.push({ type: 'stroke-end', reason: 'paused', timestampMs });
      this.activeStrokeTool = null;
      this.airSubMode = 'neutral';
      this.state = 'hover';
      events.push({ type: 'state-changed', state: 'hover', reason: 'Air mode paused' });
    }
    return events;
  }

  private resetTrackingState(): void {
    this.pointerFilter.reset();
    this.lastValidTimestampMs = null;
    this.lastWristAnchor = null;
    this.lastMappedPoint = null;
    this.activeStrokeTool = null;
    this.airSubMode = 'neutral';
    this.candidatePosture = 'neutral';
    this.candidateSinceMs = null;
    this.lostSinceMs = null;
    this.saveCandidateTarget = null;
    this.saveHoldStartMs = null;
    this.saveCooldownUntilMs = 0;
  }

  private getEffectiveProfile(): CalibrationProfile {
    if (this.profile.calibratedAt !== null) {
      return this.profile;
    }
    return {
      ...this.profile,
      bounds: FULL_CAMERA_BOUNDS,
    };
  }

  private selectPrimaryHand(hands: readonly TrackedHand[]): TrackedHand | null {
    const valid = hands.filter((h) => isValidTrackedHand(h));
    if (valid.length === 0) return null;
    if (valid.length === 1) return valid[0] ?? null;

    if (this.lastWristAnchor) {
      const anchor = this.lastWristAnchor;
      return (
        [...valid].sort((a, b) => {
          const wa = a.landmarks[LANDMARK_INDEX.WRIST]!;
          const wb = b.landmarks[LANDMARK_INDEX.WRIST]!;
          return (
            Math.hypot(wa.x - anchor.x, wa.y - anchor.y) -
            Math.hypot(wb.x - anchor.x, wb.y - anchor.y)
          );
        })[0] ?? null
      );
    }

    const preferredLabel = this.profile.dominantHand === 'right' ? 'Right' : 'Left';
    return valid.find((h) => h.handedness === preferredLabel) ?? valid[0] ?? null;
  }

  private emptyResult(events: GestureEvent[]): GestureFrameResult {
    return {
      state: this.state,
      airSubMode: this.airSubMode,
      pointer: null,
      outOfBounds: false,
      pinchRatio: null,
      armingProgress: 0,
      saveTarget: null,
      saveProgress: 0,
      events,
    };
  }

  processFrame(frame: HandLandmarkFrame): GestureFrameResult {
    const events: GestureEvent[] = [];

    if (
      this.state === 'disabled' ||
      this.state === 'error' ||
      this.state === 'initializing' ||
      frame.sessionToken !== this.sessionToken
    ) {
      return this.emptyResult(events);
    }

    if (this.lastValidTimestampMs !== null && frame.timestampMs < this.lastValidTimestampMs) {
      return this.emptyResult(events);
    }

    if (
      this.lastValidTimestampMs !== null &&
      frame.timestampMs - this.lastValidTimestampMs > MAX_FRAME_GAP_MS
    ) {
      if (this.activeStrokeTool !== null) {
        events.push({ type: 'stroke-end', reason: 'tracking-lost', timestampMs: frame.timestampMs });
      }
      this.resetTrackingState();
      this.state = 'lost';
      events.push({ type: 'state-changed', state: 'lost', reason: 'Frame gap exceeded limit' });
    }

    const hand = this.selectPrimaryHand(frame.hands);
    if (!hand) {
      // Grace window during active drawing/erasing so 1-3 motion-blurred frames don't cut strokes
      if (this.activeStrokeTool !== null) {
        if (this.lostSinceMs === null) {
          this.lostSinceMs = frame.timestampMs;
        }
        if (frame.timestampMs - this.lostSinceMs <= LOSS_GRACE_MS) {
          return {
            state: this.state,
            airSubMode: this.airSubMode,
            pointer: this.lastMappedPoint,
            outOfBounds: false,
            pinchRatio: null,
            armingProgress: 1,
            saveTarget: null,
            saveProgress: 0,
            events,
          };
        }
      }

      const prev = this.state;
      if (this.activeStrokeTool !== null) {
        events.push({ type: 'stroke-end', reason: 'tracking-lost', timestampMs: frame.timestampMs });
      }
      this.activeStrokeTool = null;
      this.airSubMode = 'neutral';
      this.candidatePosture = 'neutral';
      this.candidateSinceMs = null;
      this.lostSinceMs = null;
      this.saveCandidateTarget = null;
      this.saveHoldStartMs = null;
      this.lastMappedPoint = null;
      this.pointerFilter.reset();

      if (prev === 'hover' || prev === 'arming' || prev === 'drawing') {
        this.state = 'lost';
        events.push({ type: 'state-changed', state: 'lost', reason: 'Hand tracking lost' });
      } else if (prev === 'lost') {
        this.state = 'searching';
        events.push({ type: 'state-changed', state: 'searching' });
      }
      return this.emptyResult(events);
    }

    // Valid hand present -> clear any transient loss grace timer
    this.lostSinceMs = null;
    this.lastValidTimestampMs = frame.timestampMs;
    const wrist = hand.landmarks[LANDMARK_INDEX.WRIST]!;
    this.lastWristAnchor = { x: wrist.x, y: wrist.y };

    const posture = classifyHandPosture(hand.landmarks);
    const saveTarget = detectThreeFingerSaveTarget(frame.hands);

    const rawAnchor =
      posture === 'open-palm'
        ? getPalmCenterLandmark(hand.landmarks)
        : getPointerLandmark(hand.landmarks);

    const smoothed = this.pointerFilter.update(
      rawAnchor,
      frame.timestampMs,
      this.profile.smoothingFactor,
      this.activeStrokeTool !== null ? undefined : null,
    );
    const mapped = mapNormalizedPointToCanvas(
      smoothed,
      this.getEffectiveProfile(),
      this.canvasWidth,
      this.canvasHeight,
    );
    this.lastMappedPoint = mapped.point;
    const pinchRatio = computePinchRatio(hand.landmarks);

    if (this.state === 'searching' || this.state === 'lost') {
      this.state = 'hover';
      events.push({ type: 'state-changed', state: 'hover' });
    }

    if (this.paused) {
      this.airSubMode = 'neutral';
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
        airSubMode: this.airSubMode,
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // Track 3-finger save posture across single/both hands
    if (saveTarget !== null) {
      if (this.activeStrokeTool !== null) {
        events.push({ type: 'stroke-end', reason: 'mode-switch', timestampMs: frame.timestampMs });
        this.activeStrokeTool = null;
      }

      this.airSubMode = 'save-pending';
      this.state = 'arming';

      if (frame.timestampMs < this.saveCooldownUntilMs) {
        return {
          state: this.state,
          airSubMode: this.airSubMode,
          pointer: mapped.point,
          outOfBounds: mapped.outOfBounds,
          pinchRatio,
          armingProgress: 0,
          saveTarget,
          saveProgress: 1,
          events,
        };
      }

      if (this.saveCandidateTarget !== saveTarget || this.saveHoldStartMs === null) {
        this.saveCandidateTarget = saveTarget;
        this.saveHoldStartMs = frame.timestampMs;
      }

      const elapsed = frame.timestampMs - this.saveHoldStartMs;
      const saveProgress = Math.min(1, elapsed / SAVE_HOLD_MS);

      if (elapsed >= SAVE_HOLD_MS) {
        this.saveCooldownUntilMs = frame.timestampMs + SAVE_COOLDOWN_MS;
        this.saveHoldStartMs = null;
        events.push({
          type: 'save-gesture',
          target: saveTarget,
          timestampMs: frame.timestampMs,
        });
      }

      return {
        state: this.state,
        airSubMode: this.airSubMode,
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: saveProgress,
        saveTarget,
        saveProgress,
        events,
      };
    }

    // Reset 3-finger hold if not showing 3 fingers
    this.saveCandidateTarget = null;
    this.saveHoldStartMs = null;

    if (posture !== this.candidatePosture) {
      this.candidatePosture = posture;
      this.candidateSinceMs = frame.timestampMs;
    }

    const postureStableMs = frame.timestampMs - (this.candidateSinceMs ?? frame.timestampMs);

    // Neutral / 2-finger Select close active stroke once sustained past debounce window
    if (posture === 'neutral' || posture === 'two-fingers') {
      if (this.activeStrokeTool !== null) {
        // Hold stroke through brief 1-frame posture blur during fast hand movement
        if (posture === 'neutral' && postureStableMs < RELEASE_DEBOUNCE_MS) {
          events.push({
            type: 'stroke-move',
            canvasPoint: mapped.point,
            pinchRatio,
            timestampMs: frame.timestampMs,
          });
          return {
            state: this.state,
            airSubMode: this.airSubMode,
            pointer: mapped.point,
            outOfBounds: mapped.outOfBounds,
            pinchRatio,
            armingProgress: 1,
            saveTarget: null,
            saveProgress: 0,
            events,
          };
        }
        events.push({ type: 'stroke-end', reason: 'release', timestampMs: frame.timestampMs });
        this.activeStrokeTool = null;
      }

      this.state = 'hover';
      this.airSubMode = posture === 'two-fingers' ? 'select' : 'neutral';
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
        airSubMode: this.airSubMode,
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 0,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // 1 finger -> DRAW, Open palm -> ERASE
    const desiredTool: StrokeTool = posture === 'open-palm' ? 'eraser' : 'brush';
    const desiredSubMode: AirSubMode = posture === 'open-palm' ? 'erase' : 'draw';

    if (this.activeStrokeTool !== null && this.activeStrokeTool !== desiredTool) {
      events.push({ type: 'stroke-end', reason: 'mode-switch', timestampMs: frame.timestampMs });
      this.activeStrokeTool = null;
    }

    if (this.activeStrokeTool === null) {
      if (postureStableMs < POSTURE_STABILITY_MS || mapped.outOfBounds) {
        this.state = 'arming';
        this.airSubMode = desiredSubMode;
        const armingProgress = Math.min(1, postureStableMs / POSTURE_STABILITY_MS);
        events.push({
          type: 'pointer-hover',
          canvasPoint: mapped.point,
          outOfBounds: mapped.outOfBounds,
          pinchRatio,
          armingProgress,
          timestampMs: frame.timestampMs,
        });
        return {
          state: this.state,
          airSubMode: this.airSubMode,
          pointer: mapped.point,
          outOfBounds: mapped.outOfBounds,
          pinchRatio,
          armingProgress,
          saveTarget: null,
          saveProgress: 0,
          events,
        };
      }

      this.activeStrokeTool = desiredTool;
      this.state = 'drawing';
      this.airSubMode = desiredSubMode;
      events.push({
        type: 'stroke-begin',
        canvasPoint: mapped.point,
        pinchRatio,
        toolOverride: desiredTool,
        timestampMs: frame.timestampMs,
      });
      return {
        state: this.state,
        airSubMode: this.airSubMode,
        pointer: mapped.point,
        outOfBounds: mapped.outOfBounds,
        pinchRatio,
        armingProgress: 1,
        saveTarget: null,
        saveProgress: 0,
        events,
      };
    }

    // Continuing active stroke
    this.state = 'drawing';
    this.airSubMode = desiredSubMode;
    events.push({
      type: 'stroke-move',
      canvasPoint: mapped.point,
      pinchRatio,
      timestampMs: frame.timestampMs,
    });
    return {
      state: this.state,
      airSubMode: this.airSubMode,
      pointer: mapped.point,
      outOfBounds: mapped.outOfBounds,
      speedClamped: this.pointerFilter.wasSpeedClamped(),
      pinchRatio,
      armingProgress: 1,
      saveTarget: null,
      saveProgress: 0,
      events,
    };
  }
}
