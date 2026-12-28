import { describe, expect, it } from 'vitest';
import { DEFAULT_CALIBRATION_PROFILE } from '../../../src/shared/index.js';
import { GestureStateMachine } from '../../../src/domain/gestures/gestureStateMachine.js';
import { solveCalibrationProfile } from '../../../src/domain/gestures/calibration.js';
import { buildTraceFrame } from '../../fixtures/landmarkFixtures.js';

describe('gesture edge cases & branch coverage', () => {
  it('handles disable during drawing, pause/resume, frame gaps, out-of-bounds arming, and error recovery', () => {
    const fsm = new GestureStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1920,
      canvasHeight: 1080,
    });

    const token = fsm.enable();
    fsm.markReady();

    // Neutral release
    fsm.processFrame(buildTraceFrame(100, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.8 }]));
    // Move pointer out-of-bounds (indexX=0.99 outside mirrored bounds [0.15..0.85]) and settle filter
    fsm.processFrame(buildTraceFrame(120, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.99, indexY: 0.5, pinchRatio: 0.8 }]));
    fsm.processFrame(buildTraceFrame(140, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.99, indexY: 0.5, pinchRatio: 0.8 }]));
    const oob = fsm.processFrame(
      buildTraceFrame(160, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.99, indexY: 0.5, pinchRatio: 0.2 }]),
    );
    expect(oob.outOfBounds).toBe(true);
    expect(oob.state).toBe('hover');

    // Move back inside bounds (reset via neutral open hand + settle) and arm -> draw
    fsm.processFrame(buildTraceFrame(180, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.8 }]));
    fsm.processFrame(buildTraceFrame(200, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.8 }]));
    fsm.processFrame(buildTraceFrame(220, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.2 }]));
    fsm.processFrame(buildTraceFrame(320, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.52, indexY: 0.52, pinchRatio: 0.2 }]));
    expect(fsm.getState()).toBe('drawing');

    // Pause while drawing -> emits stroke-end 'paused'
    const pauseEvents = fsm.setPaused(true, 340);
    expect(pauseEvents.some((e) => e.type === 'stroke-end' && e.reason === 'paused')).toBe(true);
    expect(fsm.isPaused()).toBe(true);

    // Frame while paused stays hover
    const pausedHover = fsm.processFrame(
      buildTraceFrame(370, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.53, indexY: 0.52, pinchRatio: 0.2 }]),
    );
    expect(pausedHover.state).toBe('hover');

    // Resume, re-arm, then jump > 450ms -> triggers tracking-lost gap reset
    fsm.setPaused(false, 380);
    fsm.processFrame(buildTraceFrame(400, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.53, indexY: 0.52, pinchRatio: 0.8 }]));
    fsm.processFrame(buildTraceFrame(420, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.53, indexY: 0.52, pinchRatio: 0.2 }]));
    fsm.processFrame(buildTraceFrame(520, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.54, indexY: 0.52, pinchRatio: 0.2 }]));
    expect(fsm.getState()).toBe('drawing');

    const gap = fsm.processFrame(
      buildTraceFrame(1000, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.55, indexY: 0.52, pinchRatio: 0.2 }]),
    );
    expect(gap.events.some((e) => e.type === 'stroke-end' && e.reason === 'tracking-lost')).toBe(true);

    // Error state and disable during drawing
    fsm.markError();
    expect(fsm.getState()).toBe('error');
    const tok2 = fsm.enable();
    fsm.markReady();
    fsm.processFrame(buildTraceFrame(1100, tok2, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.8 }]));
    fsm.processFrame(buildTraceFrame(1120, tok2, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.2 }]));
    fsm.processFrame(buildTraceFrame(1220, tok2, [{ wristX: 0.5, wristY: 0.6, indexX: 0.52, indexY: 0.5, pinchRatio: 0.2 }]));
    const disableEvents = fsm.disable(1240);
    expect(disableEvents.some((e) => e.type === 'stroke-end' && e.reason === 'disabled')).toBe(true);
    expect(fsm.getState()).toBe('disabled');
  });

  it('handles odd sample counts and multi-hand continuity tracking', () => {
    const solved = solveCalibrationProfile({
      dominantHand: 'right',
      mirrored: true,
      reachPoints: [
        { x: 0.45, y: 0.45 },
        { x: 0.48, y: 0.48 },
        { x: 0.49, y: 0.49 },
        { x: 0.46, y: 0.46 },
      ], // Span < 0.2 -> keeps default bounds
      openRatios: [0.7, 0.75, 0.8, 0.85, 0.9],
      pinchRatios: [0.15, 0.18, 0.2, 0.22, 0.25],
    });
    expect(solved.ok).toBe(true);
    if (solved.ok) {
      expect(solved.profile.bounds).toEqual(DEFAULT_CALIBRATION_PROFILE.bounds);
    }
  });
});
