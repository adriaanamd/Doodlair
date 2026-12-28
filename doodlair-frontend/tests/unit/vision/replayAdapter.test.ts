import { describe, expect, it } from 'vitest';
import { DEFAULT_CALIBRATION_PROFILE } from '../../../src/shared/index.js';
import { GestureStateMachine } from '../../../src/domain/index.js';
import { DeterministicReplayVisionAdapter } from '../../../src/vision/adapters/replayAdapter.js';
import { buildPinchAndLossTrace } from '../../fixtures/landmarkFixtures.js';

describe('vision DeterministicReplayVisionAdapter integration', () => {
  it('replays deterministic landmark trace into GestureStateMachine', async () => {
    const adapter = new DeterministicReplayVisionAdapter();
    await adapter.initialize();
    expect(adapter.getStatus()).toBe('ready');

    const fsm = new GestureStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1280,
      canvasHeight: 720,
    });
    const sessionToken = fsm.enable();
    fsm.markReady();

    let strokesBegun = 0;
    let strokesEnded = 0;
    const unsubscribe = adapter.onFrameResult((frame) => {
      const res = fsm.processFrame(frame);
      for (const ev of res.events) {
        if (ev.type === 'stroke-begin') strokesBegun += 1;
        if (ev.type === 'stroke-end') strokesEnded += 1;
      }
    });

    adapter.replayTrace(buildPinchAndLossTrace(sessionToken));
    unsubscribe();

    expect(adapter.getProcessedCount()).toBe(14);
    expect(strokesBegun).toBe(2);
    expect(strokesEnded).toBe(2);
  });

  it('emits simulated errors cleanly and disposes', async () => {
    const adapter = new DeterministicReplayVisionAdapter();
    await adapter.initialize();
    let seenError = '';
    adapter.onError((err) => {
      seenError = err.message;
    });
    adapter.emitSimulatedError('Simulated worker failure');
    expect(seenError).toBe('Simulated worker failure');
    expect(adapter.getStatus()).toBe('error');
    adapter.dispose();
    expect(adapter.getStatus()).toBe('idle');
  });
});
