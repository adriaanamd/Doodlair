import { describe, expect, it } from 'vitest';
import { LatestFrameScheduler } from '../../../src/vision/adapters/latestFrameScheduler.js';

describe('vision LatestFrameScheduler', () => {
  it('processes latest pending frame and drops stale intermediate frames', async () => {
    const processed: number[] = [];
    const dropped: number[] = [];
    let releaseFirst!: () => void;

    const scheduler = new LatestFrameScheduler<number>({
      processor: async (frame) => {
        processed.push(frame);
        if (frame === 1) {
          await new Promise<void>((resolve) => {
            releaseFirst = resolve;
          });
        }
      },
      onDrop: (frame) => dropped.push(frame),
    });

    scheduler.enqueue(1);
    scheduler.enqueue(2);
    scheduler.enqueue(3);
    scheduler.enqueue(4);

    expect(scheduler.isBusy()).toBe(true);
    expect(dropped).toEqual([2, 3]);
    expect(scheduler.getDroppedCount()).toBe(2);

    releaseFirst();
    await new Promise((r) => setTimeout(r, 15));

    expect(processed).toEqual([1, 4]);
    expect(scheduler.isBusy()).toBe(false);
  });

  it('drops newly enqueued frames after disposal', () => {
    const dropped: number[] = [];
    const scheduler = new LatestFrameScheduler<number>({
      processor: async () => undefined,
      onDrop: (f) => dropped.push(f),
    });
    scheduler.dispose();
    scheduler.enqueue(99);
    expect(dropped).toEqual([99]);
  });
});
