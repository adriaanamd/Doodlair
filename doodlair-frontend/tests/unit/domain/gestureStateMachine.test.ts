import { describe, expect, it } from 'vitest';
import { DEFAULT_CALIBRATION_PROFILE } from '../../../src/shared/index.js';
import { GestureStateMachine } from '../../../src/domain/gestures/gestureStateMachine.js';
import { buildPinchAndLossTrace, buildTraceFrame } from '../../fixtures/landmarkFixtures.js';

describe('gesture temporal state machine', () => {
  it('requires neutral release, confirms pinch after arming window, and prevents bridge strokes after tracking loss', () => {
    const fsm = new GestureStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
    const token = fsm.enable();
    fsm.markReady();

    const trace = buildPinchAndLossTrace(token);
    const beganAt: number[] = [];
    const endedReasons: string[] = [];

    for (const frame of trace) {
      const res = fsm.processFrame(frame);
      for (const ev of res.events) {
        if (ev.type === 'stroke-begin') beganAt.push(ev.timestampMs);
        if (ev.type === 'stroke-end') endedReasons.push(ev.reason);
      }
    }

    expect(beganAt).toEqual([230, 530]);
    expect(endedReasons).toEqual(['tracking-lost', 'release']);
  });

  it('ignores stale session-token frames and out-of-order timestamps', () => {
    const fsm = new GestureStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
    const t1 = fsm.enable();
    fsm.markReady();
    const t2 = fsm.enable();
    fsm.markReady();

    // Stale token t1 must be ignored
    const stale = fsm.processFrame(
      buildTraceFrame(100, t1, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.8 }]),
    );
    expect(stale.events).toHaveLength(0);

    // Valid token t2 advances
    const valid = fsm.processFrame(
      buildTraceFrame(200, t2, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.8 }]),
    );
    expect(valid.state).toBe('hover');

    // Out-of-order timestamp < 200ms ignored
    const backwards = fsm.processFrame(
      buildTraceFrame(150, t2, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.2 }]),
    );
    expect(backwards.events).toHaveLength(0);
  });

  it('rejects noisy transient pinch dips below arming duration and respects hysteresis', () => {
    const fsm = new GestureStateMachine({
      profile: {
        ...DEFAULT_CALIBRATION_PROFILE,
        pinchEngageRatio: 0.3,
        pinchReleaseRatio: 0.48,
        armingDurationMs: 80,
      },
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
    const token = fsm.enable();
    fsm.markReady();

    // Establish neutral open hand
    fsm.processFrame(buildTraceFrame(100, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.8 }]));
    // Brief dip -> arms
    const arm = fsm.processFrame(buildTraceFrame(120, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.25 }]));
    expect(arm.state).toBe('arming');
    // Immediately releases before 80ms -> returns to hover without drawing
    const cancel = fsm.processFrame(buildTraceFrame(150, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.6 }]));
    expect(cancel.state).toBe('hover');
    expect(cancel.events.some((e) => e.type === 'stroke-begin')).toBe(false);

    // Now hold pinch >= 80ms, then wobble inside hysteresis band (0.38 < 0.48) -> stays drawing
    fsm.processFrame(buildTraceFrame(200, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.5, indexY: 0.5, pinchRatio: 0.25 }]));
    const draw = fsm.processFrame(buildTraceFrame(290, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.52, indexY: 0.5, pinchRatio: 0.25 }]));
    expect(draw.state).toBe('drawing');

    const wobble = fsm.processFrame(buildTraceFrame(320, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.54, indexY: 0.5, pinchRatio: 0.4 }]));
    expect(wobble.state).toBe('drawing');

    const release = fsm.processFrame(buildTraceFrame(350, token, [{ wristX: 0.5, wristY: 0.6, indexX: 0.56, indexY: 0.5, pinchRatio: 0.52 }]));
    expect(release.state).toBe('hover');
  });

  it('pauses safely when an ambiguous second hand appears during active drawing', () => {
    const fsm = new GestureStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
    const token = fsm.enable();
    fsm.markReady();

    fsm.processFrame(buildTraceFrame(100, token, [{ wristX: 0.2, wristY: 0.6, indexX: 0.2, indexY: 0.5, pinchRatio: 0.8 }]));
    fsm.processFrame(buildTraceFrame(120, token, [{ wristX: 0.2, wristY: 0.6, indexX: 0.2, indexY: 0.5, pinchRatio: 0.2 }]));
    fsm.processFrame(buildTraceFrame(220, token, [{ wristX: 0.2, wristY: 0.6, indexX: 0.22, indexY: 0.5, pinchRatio: 0.2 }]));
    expect(fsm.getState()).toBe('drawing');

    // Two equidistant ambiguous hands jump in
    const ambig = fsm.processFrame(
      buildTraceFrame(250, token, [
        { wristX: 0.7, wristY: 0.6, indexX: 0.7, indexY: 0.5, pinchRatio: 0.2, handedness: 'Right' },
        { wristX: 0.72, wristY: 0.6, indexX: 0.72, indexY: 0.5, pinchRatio: 0.2, handedness: 'Left' },
      ]),
    );
    expect(ambig.state).toBe('lost');
    expect(ambig.events.some((e) => e.type === 'stroke-end' && e.reason === 'ambiguity')).toBe(true);
  });
});
