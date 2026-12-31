import { useCallback, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { ApplicationController } from '../application/index.js';
import { recordRecentProject } from '../domain/index.js';
import { renderDocumentToPngBytes } from '../rendering/index.js';
import type { DesktopBridge, UserPreferences } from '../shared/index.js';
import type { VisionTrackerAdapter } from '../vision/index.js';
import type { ActiveDialog, PendingDirtyAction } from './types.js';

interface UseProjectActionsOptions {
  readonly bridge: DesktopBridge;
  readonly controller: ApplicationController;
  readonly preferences: UserPreferences;
  readonly setPreferences: Dispatch<SetStateAction<UserPreferences>>;
  readonly visionAdapter: VisionTrackerAdapter;
  readonly viewportSizeRef: { current: { width: number; height: number } };
  readonly setActiveDialog: Dispatch<SetStateAction<ActiveDialog>>;
  readonly showToast: (message: string, tone?: 'info' | 'warning' | 'error') => void;
}

export const useProjectActions = ({
  bridge,
  controller,
  preferences,
  setPreferences,
  visionAdapter,
  viewportSizeRef,
  setActiveDialog,
  showToast,
}: UseProjectActionsOptions) => {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [pendingDirtyAction, setPendingDirtyAction] = useState<PendingDirtyAction | null>(null);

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
    [bridge, controller, visionAdapter, setPreferences],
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
  }, [bridge, controller, recordOpenedOrSavedRecent, showToast, viewportSizeRef]);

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
    [bridge, controller, showToast, setActiveDialog, viewportSizeRef],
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
    [controller, executeOpenProject, executeRestoreDraft, setActiveDialog],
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
    [executeOpenProject, executeRestoreDraft, setActiveDialog],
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
        showToast(
          `Exported ${saved.data.displayName} (${output.width}×${output.height} px)`,
          'info',
        );
      } catch (err) {
        setExportError(err instanceof Error ? err.message : 'PNG export failed.');
      } finally {
        setExporting(false);
      }
    },
    [bridge, controller, showToast, setActiveDialog],
  );

  return {
    pendingDirtyAction,
    setPendingDirtyAction,
    exporting,
    exportError,
    setExportError,
    persistPreferencePatch,
    handleSave,
    handleSaveAs,
    executeOpenProject,
    executeRestoreDraft,
    runWithDirtyCheck,
    handleCompletePendingAction,
    handleExportPng,
  };
};
