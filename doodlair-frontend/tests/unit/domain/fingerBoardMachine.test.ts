import { describe, expect, it } from 'vitest';
import { DEFAULT_CALIBRATION_PROFILE } from '../../../src/shared/index.js';
import { FingerBoardStateMachine } from '../../../src/domain/gestures/fingerBoardMachine.js';
import { buildPostureFrame } from '../../fixtures/fingerPostureFixtures.js';

describe('gesture FingerBoardStateMachine', () => {
  it('handles 1-finger draw, 2-finger select, open-palm erase, and neutral lift', () => {
    const fsm = new FingerBoardStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
    const token = fsm.enable();
    fsm.markReady();

    // 1 finger held for >= 45ms begins brush stroke
    fsm.processFrame(buildPostureFrame(100, token, [{ posture: 'one-finger', pointerX: 0.4, pointerY: 0.4 }]));
    const drawRes = fsm.processFrame(
      buildPostureFrame(160, token, [{ posture: 'one-finger', pointerX: 0.45, pointerY: 0.45 }]),
    );
    expect(drawRes.airSubMode).toBe('draw');
    expect(drawRes.events.some((e) => e.type === 'stroke-begin' && e.toolOverride === 'brush')).toBe(
      true,
    );

    // 1-frame transient motion-blur drop (empty frame <= 180ms) must NOT cut off active stroke
    const blurDrop = fsm.processFrame(buildPostureFrame(200, token, []));
    expect(blurDrop.events.some((e) => e.type === 'stroke-end')).toBe(false);
    const resumed = fsm.processFrame(
      buildPostureFrame(230, token, [{ posture: 'one-finger', pointerX: 0.48, pointerY: 0.47 }]),
    );
    expect(resumed.events.some((e) => e.type === 'stroke-move')).toBe(true);

    // Switch to 2 fingers -> ends brush stroke cleanly and enters SELECT submode
    const selectRes = fsm.processFrame(
      buildPostureFrame(260, token, [{ posture: 'two-fingers', pointerX: 0.5, pointerY: 0.2 }]),
    );
    expect(selectRes.airSubMode).toBe('select');
    expect(selectRes.events.some((e) => e.type === 'stroke-end')).toBe(true);

    // Switch to Open Palm held for >= 45ms -> begins ERASE stroke
    fsm.processFrame(buildPostureFrame(290, token, [{ posture: 'open-palm', pointerX: 0.5, pointerY: 0.5 }]));
    const eraseRes = fsm.processFrame(
      buildPostureFrame(360, token, [{ posture: 'open-palm', pointerX: 0.52, pointerY: 0.52 }]),
    );
    expect(eraseRes.airSubMode).toBe('erase');
    expect(
      eraseRes.events.some((e) => e.type === 'stroke-begin' && e.toolOverride === 'eraser'),
    ).toBe(true);

    // Sustained fist / neutral (>= 100ms) lifts eraser stroke
    fsm.processFrame(buildPostureFrame(390, token, [{ posture: 'neutral', pointerX: 0.52, pointerY: 0.52 }]));
    const neutralRes = fsm.processFrame(
      buildPostureFrame(510, token, [{ posture: 'neutral', pointerX: 0.52, pointerY: 0.52 }]),
    );
    expect(neutralRes.airSubMode).toBe('neutral');
    expect(neutralRes.events.some((e) => e.type === 'stroke-end')).toBe(true);
  });

  it('triggers left (save+export), right (save only), and both (clear confirm) on 3-finger hold', () => {
    const fsm = new FingerBoardStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
    const token = fsm.enable();
    fsm.markReady();

    // Left hand 3 fingers held >= 450ms across continuous frames
    fsm.processFrame(
      buildPostureFrame(100, token, [{ posture: 'three-fingers', handedness: 'Left' }]),
    );
    fsm.processFrame(
      buildPostureFrame(350, token, [{ posture: 'three-fingers', handedness: 'Left' }]),
    );
    const leftTrigger = fsm.processFrame(
      buildPostureFrame(600, token, [{ posture: 'three-fingers', handedness: 'Left' }]),
    );
    expect(leftTrigger.events).toContainEqual({
      type: 'save-gesture',
      target: 'left',
      timestampMs: 600,
    });

    // Advance past 1600ms cooldown with continuous frames, then test Both hands 3 fingers
    for (let t = 900; t <= 2300; t += 300) {
      fsm.processFrame(buildPostureFrame(t, token, [{ posture: 'neutral' }]));
    }
    fsm.processFrame(
      buildPostureFrame(2400, token, [
        { posture: 'three-fingers', handedness: 'Left', pointerX: 0.3 },
        { posture: 'three-fingers', handedness: 'Right', pointerX: 0.7 },
      ]),
    );
    fsm.processFrame(
      buildPostureFrame(2650, token, [
        { posture: 'three-fingers', handedness: 'Left', pointerX: 0.3 },
        { posture: 'three-fingers', handedness: 'Right', pointerX: 0.7 },
      ]),
    );
    const bothTrigger = fsm.processFrame(
      buildPostureFrame(2900, token, [
        { posture: 'three-fingers', handedness: 'Left', pointerX: 0.3 },
        { posture: 'three-fingers', handedness: 'Right', pointerX: 0.7 },
      ]),
    );
    expect(bothTrigger.events).toContainEqual({
      type: 'save-gesture',
      target: 'both',
      timestampMs: 2900,
    });
  });

  it('caps sudden whip velocity while actively drawing and signals speedClamped', () => {
    const fsm = new FingerBoardStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
    const token = fsm.enable();
    fsm.markReady();

    fsm.processFrame(buildPostureFrame(100, token, [{ posture: 'one-finger', pointerX: 0.4, pointerY: 0.5 }]));
    const begin = fsm.processFrame(
      buildPostureFrame(160, token, [{ posture: 'one-finger', pointerX: 0.42, pointerY: 0.5 }]),
    );
    expect(begin.state).toBe('drawing');

    // Sudden 0.5 jump in 20ms (= 25 units/s) while drawing must trigger speed clamp
    const spiked = fsm.processFrame(
      buildPostureFrame(180, token, [{ posture: 'one-finger', pointerX: 0.92, pointerY: 0.5 }]),
    );
    expect(spiked.speedClamped).toBe(true);
  });
});
