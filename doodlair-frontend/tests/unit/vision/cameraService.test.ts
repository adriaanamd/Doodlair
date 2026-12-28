import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraService } from '../../../src/vision/cameraService.js';

describe('vision CameraService lifecycle', () => {
  const originalNavigator = globalThis.navigator;

  afterEach(() => {
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
    });
  });

  it('starts disabled, handles permission denial gracefully, and stops tracks on disable', async () => {
    const stopSpy = vi.fn();
    const endedListeners: Array<() => void> = [];
    const mockStream = {
      getTracks: () => [{ stop: stopSpy }],
      getVideoTracks: () => [
        {
          stop: stopSpy,
          getSettings: () => ({ deviceId: 'cam-abc' }),
          addEventListener: (ev: string, cb: () => void) => {
            if (ev === 'ended') endedListeners.push(cb);
          },
        },
      ],
    } as unknown as MediaStream;

    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'))
      .mockResolvedValueOnce(mockStream);

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        mediaDevices: {
          getUserMedia,
          enumerateDevices: vi.fn().mockResolvedValue([
            { kind: 'videoinput', deviceId: 'cam-abc', label: 'Integrated Webcam' },
          ]),
        },
      },
      configurable: true,
    });

    const service = new CameraService();
    expect(service.getSnapshot().status).toBe('disabled');

    const denied = await service.start();
    expect(denied).toBeNull();
    expect(service.getSnapshot().status).toBe('denied');

    const started = await service.start('cam-abc');
    expect(started).not.toBeNull();
    expect(service.getSnapshot().status).toBe('active');
    expect(service.getSnapshot().devices).toHaveLength(1);

    // Simulate physical unplug
    endedListeners[0]?.();
    expect(service.getSnapshot().status).toBe('unavailable');
    expect(stopSpy).toHaveBeenCalled();

    service.stop();
    expect(service.getSnapshot().status).toBe('disabled');
  });
});
