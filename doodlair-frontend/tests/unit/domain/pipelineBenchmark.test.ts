import { describe, expect, it } from 'vitest';
import { DEFAULT_CALIBRATION_PROFILE } from '../../../src/shared/index.js';
import { GestureStateMachine } from '../../../src/domain/index.js';
import { buildTraceFrame } from '../../fixtures/landmarkFixtures.js';

describe('performance micro-benchmark: gesture state machine throughput', () => {
  it('processes 5,000 landmark frames well within 16ms/frame budget', () => {
    const fsm = new GestureStateMachine({
      profile: DEFAULT_CALIBRATION_PROFILE,
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
    const token = fsm.enable();
    fsm.markReady();

    const start = performance.now();
    for (let i = 0; i < 5000; i++) {
      const pinchRatio = i < 10 ? 0.8 : i % 500 < 400 ? 0.2 : 0.75;
      fsm.processFrame(
        buildTraceFrame(100 + i * 16, token, [
          {
            wristX: 0.5,
            wristY: 0.6,
            indexX: 0.3 + ((i % 100) / 100) * 0.4,
            indexY: 0.3 + ((i % 80) / 80) * 0.4,
            pinchRatio,
          },
        ]),
      );
    }
    const elapsedMs = performance.now() - start;
    // 5000 frames in well under 1000ms (< 0.2ms/frame average)
    expect(elapsedMs).toBeLessThan(1000);
  });
});
