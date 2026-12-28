import { afterEach, describe, expect, it, vi } from 'vitest';
import { MediaPipeWorkerAdapter } from '../../../src/vision/adapters/mediapipeWorkerAdapter.js';

class MockWorker {
  listeners = new Map<string, Set<(ev: unknown) => void>>();
  posted: unknown[] = [];

  addEventListener(type: string, cb: (ev: unknown) => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(cb);
  }
  removeEventListener(type: string, cb: (ev: unknown) => void) {
    this.listeners.get(type)?.delete(cb);
  }
  emit(type: string, data: unknown) {
    for (const cb of this.listeners.get(type) ?? []) {
      cb({ data, message: 'worker failure' });
    }
  }
  postMessage(msg: unknown) {
    this.posted.push(msg);
    const m = msg as { type: string; timestampMs?: number; sessionToken?: number };
    if (m.type === 'init') {
      queueMicrotask(() => this.emit('message', { type: 'ready' }));
    } else if (m.type === 'frame') {
      queueMicrotask(() =>
        this.emit('message', {
          type: 'result',
          inferenceMs: 58, // > 50ms triggers adaptive throttling
          frame: {
            timestampMs: m.timestampMs ?? 0,
            sessionToken: m.sessionToken ?? 1,
            hands: [],
          },
        }),
      );
    }
  }
  terminate = vi.fn();
}

describe('vision MediaPipeWorkerAdapter', () => {
  const originalWorker = globalThis.Worker;

  afterEach(() => {
    globalThis.Worker = originalWorker;
  });

  it('initializes worker, processes ImageBitmap frames, and engages adaptive throttling', async () => {
    const mockWorker = new MockWorker();
    globalThis.Worker = class {
      constructor() {
        return mockWorker as unknown as Worker;
      }
    } as unknown as typeof Worker;

    // Polyfill ImageBitmap instanceof check
    const fakeBitmap = { close: vi.fn() };
    globalThis.ImageBitmap = class {} as unknown as typeof ImageBitmap;
    Object.setPrototypeOf(fakeBitmap, globalThis.ImageBitmap.prototype);

    const adapter = new MediaPipeWorkerAdapter();
    await adapter.initialize();
    expect(adapter.getStatus()).toBe('ready');

    let seenDiag: { throttled: boolean; lastInferenceMs: number } | null = null;
    adapter.onFrameResult((_frame, diag) => {
      seenDiag = diag;
    });

    await adapter.submitVideoFrame(fakeBitmap as unknown as ImageBitmap, 100, 1);
    await new Promise((r) => setTimeout(r, 20));

    expect(seenDiag).not.toBeNull();
    expect(seenDiag!.throttled).toBe(true);
    expect(seenDiag!.lastInferenceMs).toBe(58);

    adapter.setAdaptiveRateEnabled(false);
    adapter.dispose();
    expect(mockWorker.terminate).toHaveBeenCalled();
    expect(adapter.getStatus()).toBe('idle');
  });
});
