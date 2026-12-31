import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { ApplicationController, ApplicationSnapshot } from '../application/index.js';
import { getPointerLandmark, type Point2D } from '../domain/index.js';
import {
  AUTOSAVE_INTERVAL_MS,
  type AppVersionInfo,
  type RecoveryDraftSummary,
  type UserPreferences,
  type DesktopBridge,
} from '../shared/index.js';
import type { CameraService, CameraSnapshot, VisionTrackerAdapter } from '../vision/index.js';
import type { ActiveDialog, PendingDirtyAction } from './types.js';

interface UseAppLifecycleOptions {
  readonly bridge: DesktopBridge;
  readonly controller: ApplicationController;
  readonly cameraService: CameraService;
  readonly visionAdapter: VisionTrackerAdapter;
  readonly preferences: UserPreferences;
  readonly activeDialog: ActiveDialog;
  readonly pendingDirtyAction: PendingDirtyAction | null;
  readonly menuOpen: boolean;
  readonly setPreferences: Dispatch<SetStateAction<UserPreferences>>;
  readonly setActiveDialog: Dispatch<SetStateAction<ActiveDialog>>;
  readonly setRecoveryDrafts: Dispatch<SetStateAction<readonly RecoveryDraftSummary[]>>;
  readonly setVersionInfo: Dispatch<SetStateAction<AppVersionInfo | null>>;
  readonly setLivePinchRatio: Dispatch<SetStateAction<number | null>>;
  readonly setLiveNormPointer: Dispatch<SetStateAction<Point2D | null>>;
  readonly showToast: (message: string, tone?: 'info' | 'warning' | 'error') => void;
}

export const useAppLifecycle = ({
  bridge,
  controller,
  cameraService,
  visionAdapter,
  preferences,
  activeDialog,
  pendingDirtyAction,
  menuOpen,
  setPreferences,
  setActiveDialog,
  setRecoveryDrafts,
  setVersionInfo,
  setLivePinchRatio,
  setLiveNormPointer,
  showToast,
}: UseAppLifecycleOptions) => {
  const [snapshot, setSnapshot] = useState<ApplicationSnapshot>(() => controller.getSnapshot());
  const [cameraSnapshot, setCameraSnapshot] = useState<CameraSnapshot>(() =>
    cameraService.getSnapshot(),
  );

  useEffect(() => {
    const unsubCtrl = controller.subscribe((next) => setSnapshot(next));
    const unsubCam = cameraService.subscribe((nextCam) => {
      setCameraSnapshot(nextCam);
      if (
        nextCam.status === 'unavailable' ||
        nextCam.status === 'denied' ||
        nextCam.status === 'error'
      ) {
        controller.disableGestureTracking();
        setLivePinchRatio(null);
      }
    });
    return () => {
      unsubCtrl();
      unsubCam();
    };
  }, [controller, cameraService, setLivePinchRatio]);

  useEffect(() => {
    bridge.setDirtyState?.(snapshot.session.dirty);
  }, [bridge, snapshot.session.dirty]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset['theme'] = preferences.theme;
    }
  }, [preferences.theme]);

  useEffect(() => {
    controller.setModalSuspended(
      activeDialog !== 'none' || pendingDirtyAction !== null || menuOpen,
    );
  }, [controller, activeDialog, pendingDirtyAction, menuOpen]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [prefsRes, recRes, verRes] = await Promise.all([
        bridge.getPreferences(),
        bridge.listRecoveryDrafts(),
        bridge.getAppVersion(),
      ]);
      if (!active) return;
      if (prefsRes.ok) {
        setPreferences(prefsRes.data);
        controller.setGestureMode(prefsRes.data.gestureMode);
        controller.updateCalibration(prefsRes.data.calibration);
        visionAdapter.setAdaptiveRateEnabled?.(prefsRes.data.adaptiveFrameRate);
      }
      if (recRes.ok && recRes.data.length > 0) {
        setRecoveryDrafts(recRes.data);
        setActiveDialog('recovery');
      }
      if (verRes.ok) {
        setVersionInfo(verRes.data);
      }
    })();

    return () => {
      active = false;
    };
  }, [
    bridge,
    controller,
    visionAdapter,
    setPreferences,
    setRecoveryDrafts,
    setActiveDialog,
    setVersionInfo,
  ]);

  useEffect(() => {
    const unsubResult = visionAdapter.onFrameResult((frame, diag) => {
      const res = controller.processGestureFrame(frame, diag);
      setLivePinchRatio(res.pinchRatio);
      const firstHand = frame.hands[0];
      if (firstHand) {
        const pt = getPointerLandmark(firstHand.landmarks);
        setLiveNormPointer({ x: pt.x, y: pt.y });
      }
    });
    const unsubErr = visionAdapter.onError((err) => {
      controller.markGestureError();
      showToast(`Vision inference error: ${err.message}. Mouse drawing remains active.`, 'warning');
    });
    return () => {
      unsubResult();
      unsubErr();
    };
  }, [visionAdapter, controller, setLivePinchRatio, setLiveNormPointer, showToast]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = controller.getSnapshot();
      if (current.session.dirty) {
        void bridge.saveRecoveryDraft(current.session.document);
      }
    }, AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [bridge, controller]);

  return { snapshot, cameraSnapshot };
};
