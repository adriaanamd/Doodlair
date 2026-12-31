import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_PREFERENCES,
  type AppVersionInfo,
  type DesktopBridge,
  type RecoveryDraftSummary,
  type UserPreferences,
} from '../shared/index.js';
import type { Point2D } from '../domain/index.js';
import { ApplicationController } from '../application/index.js';
import {
  CameraService,
  MediaPipeWorkerAdapter,
  type VisionTrackerAdapter,
} from '../vision/index.js';
import { ToastBanner } from '../features/workspace/ToastBanner.js';
import { getDesktopBridge } from '../ui/bridgeClient.js';
import type { ActiveDialog } from './types.js';
import { AppDialogs } from './AppDialogs.js';
import { AppWorkspace } from './AppWorkspace.js';
import { useCameraTracking } from './useCameraTracking.js';
import { useProjectActions } from './useProjectActions.js';
import { useAppLifecycle } from './useAppLifecycle.js';
import { useAppShortcuts } from './useAppShortcuts.js';
import { useDeterministicTestApi } from './useDeterministicTestApi.js';
import { useSaveGestureActions } from './useSaveGestureActions.js';

export interface AppProps {
  readonly bridgeOverride?: DesktopBridge;
  readonly visionAdapterOverride?: VisionTrackerAdapter;
  readonly showWelcomeOnLaunch?: boolean;
}

export const App: React.FC<AppProps> = ({
  bridgeOverride,
  visionAdapterOverride,
  showWelcomeOnLaunch = false,
}) => {
  const bridge = useMemo(() => bridgeOverride ?? getDesktopBridge(), [bridgeOverride]);
  const controllerRef = useRef<ApplicationController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new ApplicationController();
  }
  const controller = controllerRef.current;

  const cameraServiceRef = useRef<CameraService | null>(null);
  if (!cameraServiceRef.current) {
    cameraServiceRef.current = new CameraService();
  }
  const cameraService = cameraServiceRef.current;

  const visionAdapterRef = useRef<VisionTrackerAdapter | null>(null);
  if (!visionAdapterRef.current) {
    visionAdapterRef.current = visionAdapterOverride ?? new MediaPipeWorkerAdapter();
  }
  const visionAdapter = visionAdapterRef.current;

  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    structuredClone(DEFAULT_PREFERENCES),
  );
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(
    showWelcomeOnLaunch ? 'welcome' : 'none',
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [recoveryDrafts, setRecoveryDrafts] = useState<readonly RecoveryDraftSummary[]>([]);
  const [versionInfo, setVersionInfo] = useState<AppVersionInfo | null>(null);

  const [livePinchRatio, setLivePinchRatio] = useState<number | null>(null);
  const [liveNormPointer, setLiveNormPointer] = useState<Point2D | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'warning' | 'error';
  } | null>(null);

  const viewportSizeRef = useRef<{ width: number; height: number }>({ width: 1000, height: 700 });

  const showToast = useCallback((message: string, tone: 'info' | 'warning' | 'error' = 'info') => {
    setToast({ message, tone });
  }, []);
  const refreshCameraDevices = useCallback(async () => {
    await cameraService.refreshDevices();
  }, [cameraService]);
  const clearLiveTrackingMetrics = useCallback(() => {
    setLivePinchRatio(null);
    setLiveNormPointer(null);
  }, []);

  const { hiddenVideoRef, startCameraAndTracking, stopCameraAndTracking } = useCameraTracking({
    controller,
    cameraService,
    visionAdapter,
    showToast,
    onTrackingStopped: clearLiveTrackingMetrics,
  });
  const {
    pendingDirtyAction,
    setPendingDirtyAction,
    exporting,
    exportError,
    setExportError,
    persistPreferencePatch,
    handleSave,
    handleSaveAs,
    executeOpenProject,
    runWithDirtyCheck,
    handleCompletePendingAction,
    handleExportPng,
  } = useProjectActions({
    bridge,
    controller,
    preferences,
    setPreferences,
    visionAdapter,
    viewportSizeRef,
    setActiveDialog,
    showToast,
  });

  const { snapshot, cameraSnapshot } = useAppLifecycle({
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
  });

  const handleFitView = useCallback(() => {
    const vp = viewportSizeRef.current;
    controller.fitToViewport(vp.width, vp.height);
  }, [controller]);

  const handleViewportSizeChange = useCallback(
    (width: number, height: number) => {
      const firstInit =
        viewportSizeRef.current.width === 1000 && viewportSizeRef.current.height === 700;
      viewportSizeRef.current = { width, height };
      if (firstInit) {
        controller.fitToViewport(width, height);
      }
    },
    [controller],
  );

  useAppShortcuts({
    activeDialog,
    pendingDirtyAction,
    controller,
    runWithDirtyCheck,
    handleSave,
    handleSaveAs,
    handleFitView,
    setActiveDialog,
    clearExportError: () => setExportError(null),
  });

  useDeterministicTestApi(bridge, controller);
  useSaveGestureActions({ controller, handleSave, handleExportPng, setActiveDialog });

  return (
    <div className="studio-shell">
      <AppWorkspace
        controller={controller}
        snapshot={snapshot}
        preferences={preferences}
        cameraSnapshot={cameraSnapshot}
        cameraService={cameraService}
        cameraVideo={hiddenVideoRef.current}
        livePinchRatio={livePinchRatio}
        actions={{
          onNewDocument: () => runWithDirtyCheck({ type: 'new-canvas' }),
          onOpenDocument: () => runWithDirtyCheck({ type: 'open-project' }),
          onSave: () => void handleSave(),
          onSaveAs: () => void handleSaveAs(),
          onExportPng: () => {
            setExportError(null);
            setActiveDialog('export-png');
          },
          onUndo: () => controller.undo(),
          onRedo: () => controller.redo(),
          onClearCanvas: () => setActiveDialog('clear-confirm'),
          onFitView: handleFitView,
          onZoomIn: () => controller.zoomAt(snapshot.viewport.zoom * 1.25),
          onZoomOut: () => controller.zoomAt(snapshot.viewport.zoom * 0.8),
          onToggleTheme: () =>
            void persistPreferencePatch({
              theme: preferences.theme === 'graphite' ? 'light' : 'graphite',
            }),
          onOpenCameraSetup: () => setActiveDialog('camera-setup'),
          onOpenCalibration: () => setActiveDialog('calibration'),
          onOpenSettings: () => setActiveDialog('settings'),
          onOpenDiagnostics: () => setActiveDialog('diagnostics'),
          onOpenRecovery: () => {
            void bridge.listRecoveryDrafts().then((res) => {
              if (res.ok) setRecoveryDrafts(res.data);
              setActiveDialog('recovery');
            });
          },
          onOpenShortcuts: () => setActiveDialog('shortcuts'),
          onOpenAbout: () => setActiveDialog('about'),
          onMenuOpenChange: setMenuOpen,
          onSelectTool: (tool) => controller.setTool(tool),
          onChangeColor: (color) => controller.setColor(color),
          onChangeSize: (size) => controller.setBrushSize(size),
          onChangeOpacity: (opacity) => controller.setOpacity(opacity),
          onToggleCamera: () => {
            if (snapshot.gestureState === 'disabled') {
              void startCameraAndTracking(preferences.preferredCameraId);
            } else {
              stopCameraAndTracking();
            }
          },
          onTogglePreview: () =>
            void persistPreferencePatch({ showCameraPreview: !preferences.showCameraPreview }),
          onToggleCameraAsCanvas: () =>
            void persistPreferencePatch({ cameraAsCanvas: !preferences.cameraAsCanvas }),
          onToggleAirPause: () => controller.toggleAirPaused(),
          onViewportSizeChange: handleViewportSizeChange,
        }}
      />

      <AppDialogs
        activeDialog={activeDialog}
        setActiveDialog={setActiveDialog}
        pendingDirtyAction={pendingDirtyAction}
        snapshot={snapshot}
        preferences={preferences}
        cameraSnapshot={cameraSnapshot}
        recoveryDrafts={recoveryDrafts}
        versionInfo={versionInfo}
        livePinchRatio={livePinchRatio}
        liveNormPointer={liveNormPointer}
        exporting={exporting}
        exportError={exportError}
        actions={{
          onCreateCanvas: (params) => {
            controller.newDocument(params);
            const vp = viewportSizeRef.current;
            controller.fitToViewport(vp.width, vp.height);
            setActiveDialog('none');
          },
          onSave: handleSave,
          onCompletePendingAction: handleCompletePendingAction,
          onCancelPendingAction: () => setPendingDirtyAction(null),
          onOpenProject: () => {
            setActiveDialog('none');
            void executeOpenProject();
          },
          onRestoreDraft: (draftId) => runWithDirtyCheck({ type: 'restore-draft', draftId }),
          onDismissRecovery: (draftId) => {
            void bridge.dismissRecoveryDraft(draftId).then(() => {
              setRecoveryDrafts((prev) => prev.filter((draft) => draft.draftId !== draftId));
            });
          },
          onRefreshDevices: refreshCameraDevices,
          onStartCamera: async (deviceId) => {
            await persistPreferencePatch({ preferredCameraId: deviceId });
            await startCameraAndTracking(deviceId);
          },
          onStopCamera: stopCameraAndTracking,
          onTogglePreview: (show) => void persistPreferencePatch({ showCameraPreview: show }),
          onSavePreferences: (patch) => void persistPreferencePatch(patch),
          onResetPreferences: () => {
            void persistPreferencePatch(DEFAULT_PREFERENCES);
            showToast('Preferences reset to defaults.', 'info');
          },
          onExportPng: (options) => void handleExportPng(options),
          onClearCanvas: () => controller.clearCanvas(),
          onEnableDiagnostics: () => void persistPreferencePatch({ enableDiagnostics: true }),
          onToast: showToast,
        }}
      />
      <ToastBanner
        message={toast?.message ?? null}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
};
