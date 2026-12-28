import React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { ApplicationSnapshot } from '../application/index.js';
import type {
  AppVersionInfo,
  CalibrationProfile,
  CanvasBackground,
  RecoveryDraftSummary,
  UserPreferences,
} from '../shared/index.js';
import { DEFAULT_PREFERENCES } from '../shared/index.js';
import type { CameraSnapshot } from '../vision/index.js';
import { AboutDialog } from '../features/settings/AboutDialog.js';
import { CalibrationWizardDialog } from '../features/calibration/CalibrationWizardDialog.js';
import { CameraSetupDialog } from '../features/camera/CameraSetupDialog.js';
import { ClearCanvasDialog } from '../features/workspace/ClearCanvasDialog.js';
import { DiagnosticsDialog } from '../features/settings/DiagnosticsDialog.js';
import { DirtyPromptDialog } from '../features/workspace/DirtyPromptDialog.js';
import { ExportPngDialog } from '../features/workspace/ExportPngDialog.js';
import { NewCanvasDialog } from '../features/workspace/NewCanvasDialog.js';
import { RecoveryDialog } from '../features/recovery/RecoveryDialog.js';
import { SettingsDialog } from '../features/settings/SettingsDialog.js';
import { ShortcutsDialog } from '../features/settings/ShortcutsDialog.js';
import { WelcomeModal } from '../features/workspace/WelcomeModal.js';
import type { ActiveDialog, PendingDirtyAction } from './types.js';

interface AppDialogsActions {
  readonly onCreateCanvas: (params: {
    title: string;
    width: number;
    height: number;
    background: CanvasBackground;
  }) => void;
  readonly onSave: () => Promise<boolean>;
  readonly onCompletePendingAction: (action: PendingDirtyAction) => Promise<void>;
  readonly onCancelPendingAction: () => void;
  readonly onOpenProject: () => void;
  readonly onRestoreDraft: (draftId: string) => void;
  readonly onDismissRecovery: (draftId: string) => void;
  readonly onRefreshDevices: () => Promise<void>;
  readonly onStartCamera: (deviceId: string | null) => Promise<void>;
  readonly onStopCamera: () => void;
  readonly onTogglePreview: (show: boolean) => void;
  readonly onSavePreferences: (patch: Partial<UserPreferences>) => void;
  readonly onResetPreferences: () => void;
  readonly onExportPng: (options: {
    scale: number;
    preserveTransparency: boolean;
    suggestedFileName: string;
  }) => void;
  readonly onClearCanvas: () => void;
  readonly onEnableDiagnostics: () => void;
  readonly onToast: (message: string, tone?: 'info' | 'warning' | 'error') => void;
}

interface AppDialogsProps {
  readonly activeDialog: ActiveDialog;
  readonly setActiveDialog: Dispatch<SetStateAction<ActiveDialog>>;
  readonly pendingDirtyAction: PendingDirtyAction | null;
  readonly snapshot: ApplicationSnapshot;
  readonly preferences: UserPreferences;
  readonly cameraSnapshot: CameraSnapshot;
  readonly recoveryDrafts: readonly RecoveryDraftSummary[];
  readonly versionInfo: AppVersionInfo | null;
  readonly livePinchRatio: number | null;
  readonly liveNormPointer: { readonly x: number; readonly y: number } | null;
  readonly exporting: boolean;
  readonly exportError: string | null;
  readonly actions: AppDialogsActions;
}

export const AppDialogs: React.FC<AppDialogsProps> = ({
  activeDialog,
  setActiveDialog,
  pendingDirtyAction,
  snapshot,
  preferences,
  cameraSnapshot,
  recoveryDrafts,
  versionInfo,
  livePinchRatio,
  liveNormPointer,
  exporting,
  exportError,
  actions,
}) => {
  const doc = snapshot.session.document;

  return (
    <>
      <WelcomeModal
        open={activeDialog === 'welcome'}
        recentProjects={preferences.recentProjects}
        onNewCanvas={() => setActiveDialog('new-canvas')}
        onOpenProject={actions.onOpenProject}
        onSetupCamera={() => setActiveDialog('camera-setup')}
        onSkipToWorkspace={() => setActiveDialog('none')}
      />

      <NewCanvasDialog
        open={activeDialog === 'new-canvas'}
        onClose={() => setActiveDialog('none')}
        onCreate={actions.onCreateCanvas}
      />

      <DirtyPromptDialog
        open={pendingDirtyAction !== null}
        documentTitle={doc.title}
        onCancel={actions.onCancelPendingAction}
        onDiscardAndContinue={() => {
          if (pendingDirtyAction) void actions.onCompletePendingAction(pendingDirtyAction);
        }}
        onSaveAndContinue={() => {
          const action = pendingDirtyAction;
          void actions.onSave().then((savedOk) => {
            if (savedOk && action) {
              void actions.onCompletePendingAction(action);
            }
          });
        }}
      />

      <CameraSetupDialog
        open={activeDialog === 'camera-setup'}
        cameraSnapshot={cameraSnapshot}
        selectedCameraId={preferences.preferredCameraId}
        showPreview={preferences.showCameraPreview}
        onRefreshDevices={actions.onRefreshDevices}
        onStartCamera={actions.onStartCamera}
        onStopCamera={actions.onStopCamera}
        onTogglePreview={actions.onTogglePreview}
        onClose={() => setActiveDialog('none')}
      />

      <CalibrationWizardDialog
        open={activeDialog === 'calibration'}
        currentProfile={preferences.calibration}
        livePinchRatio={livePinchRatio}
        liveNormalizedPointer={liveNormPointer}
        onSaveProfile={(profile: CalibrationProfile) => {
          actions.onSavePreferences({ calibration: profile });
          actions.onToast('Gesture calibration saved.', 'info');
        }}
        onResetDefaults={() => {
          actions.onSavePreferences({ calibration: DEFAULT_PREFERENCES.calibration });
          actions.onToast('Calibration reset to defaults.', 'info');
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
        onExport={actions.onExportPng}
        onClose={() => setActiveDialog('none')}
      />

      <RecoveryDialog
        open={activeDialog === 'recovery'}
        drafts={recoveryDrafts}
        onRestore={actions.onRestoreDraft}
        onDismiss={actions.onDismissRecovery}
        onClose={() => setActiveDialog('none')}
      />

      <SettingsDialog
        open={activeDialog === 'settings'}
        preferences={preferences}
        onSave={actions.onSavePreferences}
        onResetDefaults={actions.onResetPreferences}
        onClose={() => setActiveDialog('none')}
      />

      <DiagnosticsDialog
        open={activeDialog === 'diagnostics'}
        enabled={preferences.enableDiagnostics}
        diagnostics={snapshot.diagnostics}
        gestureState={snapshot.gestureState}
        operationCount={doc.operations.length}
        onEnableDiagnostics={actions.onEnableDiagnostics}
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
        onConfirm={actions.onClearCanvas}
        onClose={() => setActiveDialog('none')}
      />
    </>
  );
};
