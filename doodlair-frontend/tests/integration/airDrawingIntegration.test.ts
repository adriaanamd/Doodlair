import { describe, expect, it } from 'vitest';
import { ApplicationController } from '../../src/application/commands/applicationController.js';
import { DeterministicReplayVisionAdapter } from '../../src/vision/adapters/replayAdapter.js';
import { buildPinchAndLossTrace } from '../fixtures/landmarkFixtures.js';

describe('AT-03 integration: replay adapter -> gesture engine -> document operations', () => {
  it('creates two distinct strokes across tracking loss with no connecting bridge marks', async () => {
    const controller = new ApplicationController({ gestureMode: 'pinch' });
    const adapter = new DeterministicReplayVisionAdapter();
    await adapter.initialize();

    const token = controller.enableGestureTracking();
    controller.markGestureReady();

    adapter.onFrameResult((frame, diag) => {
      controller.processGestureFrame(frame, diag);
    });

    adapter.replayTrace(buildPinchAndLossTrace(token));

    const snap = controller.getSnapshot();
    expect(snap.activeStroke).toBeNull();
    expect(snap.session.document.operations).toHaveLength(2);

    const first = snap.session.document.operations[0];
    const second = snap.session.document.operations[1];
    expect(first?.kind).toBe('stroke');
    expect(second?.kind).toBe('stroke');

    if (first?.kind === 'stroke' && second?.kind === 'stroke') {
      const lastPointOfFirst = first.points[first.points.length - 1]!;
      const firstPointOfSecond = second.points[0]!;
      // Ensure the two strokes live in separated canvas regions with zero bridge
      expect(Math.hypot(firstPointOfSecond.x - lastPointOfFirst.x, firstPointOfSecond.y - lastPointOfFirst.y)).toBeGreaterThan(200);
    }
  });
});
