import { useCallback, useEffect, useRef } from 'react';
import type { ApplicationController } from '../application/index.js';
import type { CameraService, VisionTrackerAdapter } from '../vision/index.js';

interface UseCameraTrackingOptions {
  readonly controller: ApplicationController;
  readonly cameraService: CameraService;
  readonly visionAdapter: VisionTrackerAdapter;
  readonly showToast: (message: string, tone?: 'info' | 'warning' | 'error') => void;
  readonly onTrackingStopped: () => void;
}

export const useCameraTracking = ({
  controller,
  cameraService,
  visionAdapter,
  showToast,
  onTrackingStopped,
}: UseCameraTrackingOptions) => {
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const framePumpRef = useRef<number | null>(null);
  const activeSessionTokenRef = useRef<number>(0);

  const stopFramePump = useCallback(() => {
    if (framePumpRef.current !== null) {
      cancelAnimationFrame(framePumpRef.current);
      framePumpRef.current = null;
    }
    if (hiddenVideoRef.current) {
      hiddenVideoRef.current.srcObject = null;
    }
  }, []);

  const stopCameraAndTracking = useCallback(() => {
    stopFramePump();
    cameraService.stop();
    controller.disableGestureTracking();
    onTrackingStopped();
  }, [stopFramePump, cameraService, controller, onTrackingStopped]);

  const startCameraAndTracking = useCallback(
    async (deviceId: string | null) => {
      stopFramePump();
      const token = controller.enableGestureTracking();
      activeSessionTokenRef.current = token;

      const stream = await cameraService.start(deviceId);
      if (!stream) {
        controller.disableGestureTracking();
        return;
      }

      try {
        await visionAdapter.initialize();
        controller.markGestureReady();

        if (!hiddenVideoRef.current) {
          hiddenVideoRef.current = document.createElement('video');
          hiddenVideoRef.current.muted = true;
          hiddenVideoRef.current.playsInline = true;
        }
        const video = hiddenVideoRef.current;
        video.srcObject = stream;
        await video.play();

        const pump = () => {
          if (
            cameraService.getSnapshot().status !== 'active' ||
            controller.getSnapshot().gestureState === 'disabled'
          ) {
            return;
          }
          if (video.readyState >= 2) {
            void visionAdapter.submitVideoFrame(
              video,
              performance.now(),
              activeSessionTokenRef.current,
            );
          }
          framePumpRef.current = requestAnimationFrame(pump);
        };
        framePumpRef.current = requestAnimationFrame(pump);
      } catch (err) {
        cameraService.stop();
        controller.markGestureError();
        showToast(
          err instanceof Error
            ? `Unable to start vision tracking: ${err.message}`
            : 'Unable to start vision tracking.',
          'error',
        );
      }
    },
    [stopFramePump, controller, cameraService, visionAdapter, showToast],
  );

  useEffect(() => {
    return () => {
      stopFramePump();
      cameraService.stop();
      visionAdapter.dispose();
    };
  }, [stopFramePump, cameraService, visionAdapter]);

  return { hiddenVideoRef, startCameraAndTracking, stopCameraAndTracking };
};
