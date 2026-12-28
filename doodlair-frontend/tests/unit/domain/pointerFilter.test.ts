import { describe, expect, it } from 'vitest';
import { TimeAwareEmaFilter } from '../../../src/domain/gestures/pointerFilter.js';

describe('gesture time-aware pointer filter', () => {
  it('smooths pointer steps and resets after long timestamp gaps', () => {
    const filter = new TimeAwareEmaFilter(250);
    const p1 = filter.update({ x: 0.2, y: 0.2 }, 100, 0.4);
    expect(p1).toEqual({ x: 0.2, y: 0.2 });

    const p2 = filter.update({ x: 0.8, y: 0.2 }, 116, 0.4);
    expect(p2.x).toBeGreaterThan(0.2);
    expect(p2.x).toBeLessThan(0.8);

    // Gap > 250ms resets filter directly to new sample
    const p3 = filter.update({ x: 0.9, y: 0.9 }, 500, 0.4);
    expect(p3).toEqual({ x: 0.9, y: 0.9 });
    expect(filter.wasSpeedClamped()).toBe(false);
  });

  it('clamps sudden motion-blur teleportation spikes via maxSpeedPerSec', () => {
    const filter = new TimeAwareEmaFilter(250, 2.0);
    filter.update({ x: 0.2, y: 0.5 }, 100, 0.7);
    // 0.7 jump in 20ms (= 35.0/sec >> 2.0/sec) must be speed-clamped
    const clamped = filter.update({ x: 0.9, y: 0.5 }, 120, 0.7);
    expect(filter.wasSpeedClamped()).toBe(true);
    expect(clamped.x).toBeLessThan(0.3);
  });
});
