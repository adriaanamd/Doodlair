import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AUTOSAVE_INTERVAL_MS,
  DEFAULT_PREFERENCES,
  type AppVersionInfo,
  type CalibrationProfile,
  type CanvasBackground,
  type DesktopBridge,
  type RecoveryDraftSummary,
  type UserPreferences,
} from '../shared/index.js';
import {
  getPointerLandmark,
  recordRecentProject,
  type HandLandmarkFrame,
  type Point2D,
} from '../domain/index.js';
import {
  ApplicationController,
  matchShortcutAction,
  type ApplicationSnapshot,
} from '../application/index.js';
import { renderDocumentToPngBytes } from '../rendering/index.js';
import {
  CameraService,
  DeterministicReplayVisionAdapter,
  MediaPipeWorkerAdapter,
  type CameraSnapshot,
  type VisionTrackerAdapter,
} from '../vision/index.js';
import { AboutDialog } from '../features/settings/AboutDialog.js';
import { CalibrationWizardDialog } from '../features/calibration/CalibrationWizardDialog.js';
import { CameraSetupDialog } from '../features/camera/CameraSetupDialog.js';
import { ClearCanvasDialog } from '../features/workspace/ClearCanvasDialog.js';
import { DiagnosticsDialog } from '../features/settings/DiagnosticsDialog.js';
import { DirtyPromptDialog } from '../features/workspace/DirtyPromptDialog.js';
import { ExportPngDialog } from '../features/workspace/ExportPngDialog.js';
import { GestureControlsPanel } from '../features/camera/GestureControlsPanel.js';
import { LeftToolShelf } from '../features/workspace/LeftToolShelf.js';
import { NewCanvasDialog } from '../features/workspace/NewCanvasDialog.js';
import { RecoveryDialog } from '../features/recovery/RecoveryDialog.js';
import { SettingsDialog } from '../features/settings/SettingsDialog.js';
import { ShortcutsDialog } from '../features/settings/ShortcutsDialog.js';
import { ToastBanner } from '../features/workspace/ToastBanner.js';
import { TopMenuBar } from '../features/workspace/TopMenuBar.js';
import { WelcomeModal } from '../features/workspace/WelcomeModal.js';
import { CanvasViewport } from '../features/workspace/CanvasViewport.js';
import { BottomStatusBar } from '../features/workspace/BottomStatusBar.js';
import { ToolPropertiesPanel } from '../features/workspace/ToolPropertiesPanel.js';
import { getDesktopBridge } from '../ui/bridgeClient.js';

type ActiveDialog =
  | 'none'
  | 'welcome'
  | 'new-canvas'
  | 'camera-setup'
  | 'calibration'
  | 'export-png'
  | 'recovery'
  | 'settings'
  | 'diagnostics'
  | 'shortcuts'
  | 'about'
  | 'clear-confirm';

type PendingDirtyAction =
  | { type: 'new-canvas' }
  | { type: 'open-project' }
  | { type: 'restore-draft'; draftId: string };

export interface AppProps {
  readonly bridgeOverride?: DesktopBridge;
  readonly visionAdapterOverride?: VisionTrackerAdapter;
  readonly showWelcomeOnLaunch?: boolean;
}

declare global {
  interface Window {
    __DOODLAIR_TEST_API__?: {
      getSnapshot: () => ApplicationSnapshot;
      enableReplayTracking: () => Promise<number>;
      replayFrames: (frames: readonly HandLandmarkFrame[]) => void;
      triggerAutosaveNow: () => Promise<void>;
    };
  }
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

  const [snapshot, setSnapshot] = useState<ApplicationSnapshot>(() => controller.getSnapshot());
  const [cameraSnapshot, setCameraSnapshot] = useState<CameraSnapshot>(() =>
    cameraService.getSnapshot(),
  );
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    structuredClone(DEFAULT_PREFERENCES),
  );
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(
    showWelcomeOnLaunch ? 'welcome' : 'none',
  );
  const [pendingDirtyAction, setPendingDirtyAction] = useState<PendingDirtyAction | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [recoveryDrafts, setRecoveryDrafts] = useState<readonly RecoveryDraftSummary[]>([]);
  const [versionInfo, setVersionInfo] = useState<AppVersionInfo | null>(null);

  const [livePinchRatio, setLivePinchRatio] = useState<number | null>(null);
  const [liveNormPointer, setLiveNormPointer] = useState<Point2D | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'warning' | 'error' } | null>(
    null,
  );

  const viewportSizeRef = useRef<{ width: number; height: number }>({ width: 1000, height: 700 });
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const framePumpRef = useRef<number | null>(null);
  const activeSessionTokenRef = useRef<number>(0);

  const showToast = useCallback(
    (message: string, tone: 'info' | 'warning' | 'error' = 'info') => {
      setToast({ message, tone });
    },
    [],
  );

  // Sync controller & camera subscriptions
  useEffect(() => {
    const unsubCtrl = controller.subscribe((next) => setSnapshot(next));
    const unsubCam = cameraService.subscribe((nextCam) => {
      setCameraSnapshot(nextCam);
      if (nextCam.status === 'unavailable' || nextCam.status === 'denied' || nextCam.status === 'error') {
        controller.disableGestureTracking();
        setLivePinchRatio(null);
      }
    });
    return () => {
      unsubCtrl();
      unsubCam();
    };
  }, [controller, cameraService]);

  // Sync dirty flag to Electron main process
  useEffect(() => {
    bridge.setDirtyState?.(snapshot.session.dirty);
  }, [bridge, snapshot.session.dirty]);

  // Apply active theme to document root
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset['theme'] = preferences.theme;
    }
  }, [preferences.theme]);

  // Suspend canvas input when menus or modals are open per PRD §4.1
  useEffect(() => {
    controller.setModalSuspended(activeDialog !== 'none' || pendingDirtyAction !== null || menuOpen);
  }, [controller, activeDialog, pendingDirtyAction, menuOpen]);

  // Load initial preferences, recovery drafts, and app version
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
  }, [bridge, controller, visionAdapter]);

  // Vision adapter result/error wiring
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
  }, [visionAdapter, controller, showToast]);

  // Cleanup camera and vision worker on unmount
  useEffect(() => {
    return () => {
      if (framePumpRef.current !== null) {
        cancelAnimationFrame(framePumpRef.current);
      }
      cameraService.stop();
      visionAdapter.dispose();
    };
  }, [cameraService, visionAdapter]);

  // Periodic autosave of dirty project into recovery storage
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = controller.getSnapshot();
      if (current.session.dirty) {
        void bridge.saveRecoveryDraft(current.session.document);
      }
    }, AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [bridge, controller]);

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
    setLivePinchRatio(null);
    setLiveNormPointer(null);
  }, [stopFramePump, cameraService, controller]);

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

  const persistPreferencePatch = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const res = await bridge.updatePreferences(patch);
      if (res.ok) {
        setPreferences(res.data);
        controller.setGestureMode(res.data.gestureMode);
        controller.updateCalibration(res.data.calibration);
        visionAdapter.setAdaptiveRateEnabled?.(res.data.adaptiveFrameRate);
      }
    },
    [bridge, controller, visionAdapter],
  );

  const recordOpenedOrSavedRecent = useCallback(
    async (displayName: string) => {
      const doc = controller.getSnapshot().session.document;
      const updatedRecent = recordRecentProject(preferences.recentProjects, {
        documentId: doc.documentId,
        title: doc.title,
        displayName,
        openedAt: new Date().toISOString(),
        width: doc.canvas.width,
        height: doc.canvas.height,
      });
      await persistPreferencePatch({ recentProjects: updatedRecent });
    },
    [controller, preferences.recentProjects, persistPreferencePatch],
  );

  const handleSave = useCallback(async (): Promise<boolean> => {
    const snap = controller.getSnapshot();
    const res = snap.session.fileToken
      ? await bridge.saveProject(snap.session.document, snap.session.fileToken)
      : await bridge.saveProjectAs(snap.session.document);

    if (!res.ok) {
      if (res.error.code !== 'CANCELLED') {
        showToast(res.error.message, 'error');
      }
      return false;
    }

    controller.markSaved(res.data.fileToken, res.data.displayName, res.data.savedAt);
    await recordOpenedOrSavedRecent(res.data.displayName);
    showToast(`Saved ${res.data.displayName}`, 'info');
    return true;
  }, [bridge, controller, recordOpenedOrSavedRecent, showToast]);

  const handleSaveAs = useCallback(async (): Promise<boolean> => {
    const snap = controller.getSnapshot();
    const res = await bridge.saveProjectAs(snap.session.document);
    if (!res.ok) {
      if (res.error.code !== 'CANCELLED') {
        showToast(res.error.message, 'error');
      }
      return false;
    }
    controller.markSaved(res.data.fileToken, res.data.displayName, res.data.savedAt);
    await recordOpenedOrSavedRecent(res.data.displayName);
    showToast(`Saved ${res.data.displayName}`, 'info');
    return true;
  }, [bridge, controller, recordOpenedOrSavedRecent, showToast]);

  const executeOpenProject = useCallback(async () => {
    const res = await bridge.openProject();
    if (!res.ok) {
      if (res.error.code !== 'CANCELLED') {
        showToast(res.error.message, 'error');
      }
      return;
    }
    controller.openDocument(res.data.document, {
      fileToken: res.data.fileToken,
      displayName: res.data.displayName,
      dirty: false,
    });
    const vp = viewportSizeRef.current;
    controller.fitToViewport(vp.width, vp.height);
    await recordOpenedOrSavedRecent(res.data.displayName);
  }, [bridge, controller, recordOpenedOrSavedRecent, showToast]);

  const executeRestoreDraft = useCallback(
    async (draftId: string) => {
      const res = await bridge.restoreRecoveryDraft(draftId);
      if (!res.ok) {
        showToast(res.error.message, 'error');
        return;
      }
      // Restore without fileToken so original saved project cannot be overwritten implicitly
      controller.openDocument(res.data.document, {
        fileToken: null,
        displayName: `${res.data.document.title} (Recovered)`,
        dirty: true,
      });
      const vp = viewportSizeRef.current;
      controller.fitToViewport(vp.width, vp.height);
      setActiveDialog('none');
      showToast('Restored draft into a new unsaved session.', 'info');
    },
    [bridge, controller, showToast],
  );

  const runWithDirtyCheck = useCallback(
    (action: PendingDirtyAction) => {
      if (!controller.getSnapshot().session.dirty) {
        if (action.type === 'new-canvas') {
          setActiveDialog('new-canvas');
        } else if (action.type === 'open-project') {
          void executeOpenProject();
        } else if (action.type === 'restore-draft') {
          void executeRestoreDraft(action.draftId);
        }
        return;
      }
      setPendingDirtyAction(action);
    },
    [controller, executeOpenProject, executeRestoreDraft],
  );

  const handleCompletePendingAction = useCallback(
    async (action: PendingDirtyAction) => {
      setPendingDirtyAction(null);
      if (action.type === 'new-canvas') {
        setActiveDialog('new-canvas');
      } else if (action.type === 'open-project') {
        await executeOpenProject();
      } else if (action.type === 'restore-draft') {
        await executeRestoreDraft(action.draftId);
      }
    },
    [executeOpenProject, executeRestoreDraft],
  );

  const handleExportPng = useCallback(
    async (opts: { scale: number; preserveTransparency: boolean; suggestedFileName: string }) => {
      setExporting(true);
      setExportError(null);
      try {
        const doc = controller.getSnapshot().session.document;
        const output = await renderDocumentToPngBytes(doc, {
          scale: opts.scale,
          preserveTransparency: opts.preserveTransparency,
        });
        const saved = await bridge.exportPng({
          format: 'png',
          suggestedFileName: opts.suggestedFileName,
          pngBytes: output.bytes,
        });
        if (!saved.ok) {
          if (saved.error.code !== 'CANCELLED') {
            setExportError(saved.error.message);
          }
          return;
        }
        setActiveDialog('none');
        showToast(`Exported ${saved.data.displayName} (${output.width}×${output.height} px)`, 'info');
      } catch (err) {
        setExportError(err instanceof Error ? err.message : 'PNG export failed.');
      } finally {
        setExporting(false);
      }
    },
    [bridge, controller, showToast],
  );

  // Handle 3-finger Save / Export / Clear gestures
  useEffect(() => {
    return controller.onSaveGesture((target) => {
      if (target === 'both') {
        setActiveDialog('clear-confirm');
        return;
      }

      if (target === 'right') {
        void handleSave();
        return;
      }

      // target === 'left': Save project AND export PNG
      void (async () => {
        const saved = await handleSave();
        if (!saved) return;
        const doc = controller.getSnapshot().session.document;
        await handleExportPng({
          scale: 1,
          preserveTransparency: doc.canvas.background === 'transparent',
          suggestedFileName: `${doc.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'doodlair'}.png`,
        });
      })();
    });
  }, [controller, handleSave, handleExportPng]);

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

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (activeDialog !== 'none' || pendingDirtyAction !== null) return;

      const action = matchShortcutAction(e);
      if (!action) return;
      e.preventDefault();

      switch (action) {
        case 'tool:brush':
          controller.setTool('brush');
          break;
        case 'tool:eraser':
          controller.setTool('eraser');
          break;
        case 'tool:hand':
          controller.setTool('hand');
          break;
        case 'tool:zoom':
          controller.setTool('zoom');
          break;
        case 'edit:undo':
          controller.undo();
          break;
        case 'edit:redo':
          controller.redo();
          break;
        case 'file:new':
          runWithDirtyCheck({ type: 'new-canvas' });
          break;
        case 'file:open':
          runWithDirtyCheck({ type: 'open-project' });
          break;
        case 'file:save':
          void handleSave();
          break;
        case 'file:saveAs':
          void handleSaveAs();
          break;
        case 'file:exportPng':
          setExportError(null);
          setActiveDialog('export-png');
          break;
        case 'view:fit':
          handleFitView();
          break;
        case 'view:zoomIn':
          controller.zoomAt(controller.getSnapshot().viewport.zoom * 1.2);
          break;
        case 'view:zoomOut':
          controller.zoomAt(controller.getSnapshot().viewport.zoom * 0.8);
          break;
        case 'air:togglePause':
          controller.toggleAirPaused();
          break;
        case 'brush:decrease':
          controller.setBrushSize(controller.getSnapshot().toolProperties.size - 2);
          break;
        case 'brush:increase':
          controller.setBrushSize(controller.getSnapshot().toolProperties.size + 2);
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeDialog,
    pendingDirtyAction,
    controller,
    runWithDirtyCheck,
    handleSave,
    handleSaveAs,
    handleFitView,
  ]);

  // Deterministic test & E2E hook
  useEffect(() => {
    const replayAdapter = new DeterministicReplayVisionAdapter();
    window.__DOODLAIR_TEST_API__ = {
      getSnapshot: () => controller.getSnapshot(),
      enableReplayTracking: async () => {
        await replayAdapter.initialize();
        replayAdapter.onFrameResult((frame, diag) => {
          controller.processGestureFrame(frame, diag);
        });
        const token = controller.enableGestureTracking();
        controller.markGestureReady();
        return token;
      },
      replayFrames: (frames) => {
        replayAdapter.replayTrace(frames);
      },
      triggerAutosaveNow: async () => {
        const doc = controller.getSnapshot().session.document;
        await bridge.saveRecoveryDraft(doc);
      },
    };
    return () => {
      replayAdapter.dispose();
      delete window.__DOODLAIR_TEST_API__;
    };
  }, [bridge, controller]);

  const doc = snapshot.session.document;

  return (
    <div className="studio-shell">
      <TopMenuBar
        documentTitle={doc.title}
        displayName={snapshot.session.displayName}
        dirty={snapshot.session.dirty}
        canUndo={snapshot.canUndo}
        canRedo={snapshot.canRedo}
        theme={preferences.theme}
        onNewDocument={() => runWithDirtyCheck({ type: 'new-canvas' })}
        onOpenDocument={() => runWithDirtyCheck({ type: 'open-project' })}
        onSave={() => void handleSave()}
        onSaveAs={() => void handleSaveAs()}
        onExportPng={() => {
          setExportError(null);
          setActiveDialog('export-png');
        }}
        onUndo={() => controller.undo()}
        onRedo={() => controller.redo()}
        onClearCanvas={() => setActiveDialog('clear-confirm')}
        onFitView={handleFitView}
        onZoomIn={() => controller.zoomAt(snapshot.viewport.zoom * 1.25)}
        onZoomOut={() => controller.zoomAt(snapshot.viewport.zoom * 0.8)}
        onToggleTheme={() =>
          void persistPreferencePatch({
            theme: preferences.theme === 'graphite' ? 'light' : 'graphite',
          })
        }
        onOpenCameraSetup={() => setActiveDialog('camera-setup')}
        onOpenCalibration={() => setActiveDialog('calibration')}
        onOpenSettings={() => setActiveDialog('settings')}
        onOpenDiagnostics={() => setActiveDialog('diagnostics')}
        onOpenRecovery={() => {
          void bridge.listRecoveryDrafts().then((res) => {
            if (res.ok) setRecoveryDrafts(res.data);
            setActiveDialog('recovery');
          });
        }}
        onOpenShortcuts={() => setActiveDialog('shortcuts')}
        onOpenAbout={() => setActiveDialog('about')}
        onMenuOpenChange={setMenuOpen}
      />

      <main className="workspace-body">
        <LeftToolShelf
          activeTool={snapshot.toolProperties.tool}
          canUndo={snapshot.canUndo}
          canRedo={snapshot.canRedo}
          onSelectTool={(t) => controller.setTool(t)}
          onUndo={() => controller.undo()}
          onRedo={() => controller.redo()}
        />

        <CanvasViewport
          controller={controller}
          snapshot={snapshot}
          theme={preferences.theme}
          cameraAsCanvas={preferences.cameraAsCanvas}
          mirrored={preferences.calibration.mirrored}
          cameraVideo={hiddenVideoRef.current}
          cameraActive={cameraSnapshot.status === 'active'}
          onViewportSizeChange={handleViewportSizeChange}
        />

        <aside className="right-inspector" aria-label="Studio inspector">
          <ToolPropertiesPanel
            properties={snapshot.toolProperties}
            onChangeColor={(c) => controller.setColor(c)}
            onChangeSize={(s) => controller.setBrushSize(s)}
            onChangeOpacity={(o) => controller.setOpacity(o)}
            onRequestClearCanvas={() => setActiveDialog('clear-confirm')}
          />

          <GestureControlsPanel
            gestureMode={snapshot.gestureMode}
            gestureState={snapshot.gestureState}
            airSubMode={snapshot.airSubMode}
            airPaused={snapshot.airPaused}
            pinchRatio={livePinchRatio}
            cameraSnapshot={cameraSnapshot}
            cameraStream={cameraService.getStream()}
            showPreview={preferences.showCameraPreview}
            cameraAsCanvas={preferences.cameraAsCanvas}
            mirrored={preferences.calibration.mirrored}
            onToggleCamera={() => {
              if (snapshot.gestureState === 'disabled') {
                void startCameraAndTracking(preferences.preferredCameraId);
              } else {
                stopCameraAndTracking();
              }
            }}
            onTogglePreview={() =>
              void persistPreferencePatch({ showCameraPreview: !preferences.showCameraPreview })
            }
            onToggleCameraAsCanvas={() =>
              void persistPreferencePatch({ cameraAsCanvas: !preferences.cameraAsCanvas })
            }
            onToggleAirPause={() => controller.toggleAirPaused()}
            onOpenCameraSetup={() => setActiveDialog('camera-setup')}
            onOpenCalibration={() => setActiveDialog('calibration')}
          />
        </aside>
      </main>

      <BottomStatusBar
        gestureState={snapshot.gestureState}
        airPaused={snapshot.airPaused}
        zoom={snapshot.viewport.zoom}
        canvasWidth={doc.canvas.width}
        canvasHeight={doc.canvas.height}
        onFitView={handleFitView}
        onZoomIn={() => controller.zoomAt(snapshot.viewport.zoom * 1.25)}
        onZoomOut={() => controller.zoomAt(snapshot.viewport.zoom * 0.8)}
      />

      <WelcomeModal
        open={activeDialog === 'welcome'}
        recentProjects={preferences.recentProjects}
        onNewCanvas={() => setActiveDialog('new-canvas')}
        onOpenProject={() => {
          setActiveDialog('none');
          void executeOpenProject();
        }}
        onSetupCamera={() => setActiveDialog('camera-setup')}
        onSkipToWorkspace={() => setActiveDialog('none')}
      />

      <NewCanvasDialog
        open={activeDialog === 'new-canvas'}
        onClose={() => setActiveDialog('none')}
        onCreate={(params: {
          title: string;
          width: number;
          height: number;
          background: CanvasBackground;
        }) => {
          controller.newDocument(params);
          const vp = viewportSizeRef.current;
          controller.fitToViewport(vp.width, vp.height);
          setActiveDialog('none');
        }}
      />

      <DirtyPromptDialog
        open={pendingDirtyAction !== null}
        documentTitle={doc.title}
        onCancel={() => setPendingDirtyAction(null)}
        onDiscardAndContinue={() => {
          if (pendingDirtyAction) void handleCompletePendingAction(pendingDirtyAction);
        }}
        onSaveAndContinue={() => {
          const action = pendingDirtyAction;
          void handleSave().then((savedOk) => {
            if (savedOk && action) {
              void handleCompletePendingAction(action);
            }
          });
        }}
      />

      <CameraSetupDialog
        open={activeDialog === 'camera-setup'}
        cameraSnapshot={cameraSnapshot}
        selectedCameraId={preferences.preferredCameraId}
        showPreview={preferences.showCameraPreview}
        onRefreshDevices={async () => {
          await cameraService.refreshDevices();
        }}
        onStartCamera={async (deviceId) => {
          await persistPreferencePatch({ preferredCameraId: deviceId });
          await startCameraAndTracking(deviceId);
        }}
        onStopCamera={stopCameraAndTracking}
        onTogglePreview={(show) => void persistPreferencePatch({ showCameraPreview: show })}
        onClose={() => setActiveDialog('none')}
      />

      <CalibrationWizardDialog
        open={activeDialog === 'calibration'}
        currentProfile={preferences.calibration}
        livePinchRatio={livePinchRatio}
        liveNormalizedPointer={liveNormPointer}
        onSaveProfile={(profile: CalibrationProfile) => {
          void persistPreferencePatch({ calibration: profile });
          showToast('Gesture calibration saved.', 'info');
        }}
        onResetDefaults={() => {
          void persistPreferencePatch({ calibration: DEFAULT_PREFERENCES.calibration });
          showToast('Calibration reset to defaults.', 'info');
        }}
        onClose={() => setActiveDialog('none')}
      />

      <ExportPngDialog
        open={activeDialog === 'export-png'}
        documentTitle={doc.title}
        width={doc.canvas.width}
        height={doc.canvas.height}
        background={doc.canvas.background}
        exporting={exporting}
        errorMessage={exportError}
        onExport={(opts) => void handleExportPng(opts)}
        onClose={() => setActiveDialog('none')}
      />

      <RecoveryDialog
        open={activeDialog === 'recovery'}
        drafts={recoveryDrafts}
        onRestore={(draftId) => runWithDirtyCheck({ type: 'restore-draft', draftId })}
        onDismiss={(draftId) => {
          void bridge.dismissRecoveryDraft(draftId).then(() => {
            setRecoveryDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
          });
        }}
        onClose={() => setActiveDialog('none')}
      />

      <SettingsDialog
        open={activeDialog === 'settings'}
        preferences={preferences}
        onSave={(patch) => void persistPreferencePatch(patch)}
        onResetDefaults={() => {
          void persistPreferencePatch(DEFAULT_PREFERENCES);
          showToast('Preferences reset to defaults.', 'info');
        }}
        onClose={() => setActiveDialog('none')}
      />

      <DiagnosticsDialog
        open={activeDialog === 'diagnostics'}
        enabled={preferences.enableDiagnostics}
        diagnostics={snapshot.diagnostics}
        gestureState={snapshot.gestureState}
        operationCount={doc.operations.length}
        onEnableDiagnostics={() => void persistPreferencePatch({ enableDiagnostics: true })}
        onClose={() => setActiveDialog('none')}
      />

      <ShortcutsDialog
        open={activeDialog === 'shortcuts'}
        onClose={() => setActiveDialog('none')}
      />

      <AboutDialog
        open={activeDialog === 'about'}
        versionInfo={versionInfo}
        onClose={() => setActiveDialog('none')}
      />

      <ClearCanvasDialog
        open={activeDialog === 'clear-confirm'}
        onConfirm={() => controller.clearCanvas()}
        onClose={() => setActiveDialog('none')}
      />

      <ToastBanner
        message={toast?.message ?? null}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
};
