import React from 'react';
import type {
  ActiveTool,
  ApplicationController,
  ApplicationSnapshot,
} from '../application/index.js';
import type { CameraSnapshot, CameraService } from '../vision/index.js';
import type { UserPreferences } from '../shared/index.js';
import { GestureControlsPanel } from '../features/camera/GestureControlsPanel.js';
import { LeftToolShelf } from '../features/workspace/LeftToolShelf.js';
import { TopMenuBar } from '../features/workspace/TopMenuBar.js';
import { CanvasViewport } from '../features/workspace/CanvasViewport.js';
import { BottomStatusBar } from '../features/workspace/BottomStatusBar.js';
import { ToolPropertiesPanel } from '../features/workspace/ToolPropertiesPanel.js';

export interface AppWorkspaceActions {
  readonly onNewDocument: () => void;
  readonly onOpenDocument: () => void;
  readonly onSave: () => void;
  readonly onSaveAs: () => void;
  readonly onExportPng: () => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onClearCanvas: () => void;
  readonly onFitView: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onToggleTheme: () => void;
  readonly onOpenCameraSetup: () => void;
  readonly onOpenCalibration: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenDiagnostics: () => void;
  readonly onOpenRecovery: () => void;
  readonly onOpenShortcuts: () => void;
  readonly onOpenAbout: () => void;
  readonly onMenuOpenChange: (open: boolean) => void;
  readonly onSelectTool: (tool: ActiveTool) => void;
  readonly onChangeColor: (color: string) => void;
  readonly onChangeSize: (size: number) => void;
  readonly onChangeOpacity: (opacity: number) => void;
  readonly onToggleCamera: () => void;
  readonly onTogglePreview: () => void;
  readonly onToggleCameraAsCanvas: () => void;
  readonly onToggleAirPause: () => void;
  readonly onViewportSizeChange: (width: number, height: number) => void;
}

interface AppWorkspaceProps {
  readonly controller: ApplicationController;
  readonly snapshot: ApplicationSnapshot;
  readonly preferences: UserPreferences;
  readonly cameraSnapshot: CameraSnapshot;
  readonly cameraService: CameraService;
  readonly cameraVideo: HTMLVideoElement | null;
  readonly livePinchRatio: number | null;
  readonly actions: AppWorkspaceActions;
}

export const AppWorkspace: React.FC<AppWorkspaceProps> = ({
  controller,
  snapshot,
  preferences,
  cameraSnapshot,
  cameraService,
  cameraVideo,
  livePinchRatio,
  actions,
}) => {
  const doc = snapshot.session.document;

  return (
    <>
      <TopMenuBar
        documentTitle={doc.title}
        displayName={snapshot.session.displayName}
        dirty={snapshot.session.dirty}
        canUndo={snapshot.canUndo}
        canRedo={snapshot.canRedo}
        theme={preferences.theme}
        onNewDocument={actions.onNewDocument}
        onOpenDocument={actions.onOpenDocument}
        onSave={actions.onSave}
        onSaveAs={actions.onSaveAs}
        onExportPng={actions.onExportPng}
        onUndo={actions.onUndo}
        onRedo={actions.onRedo}
        onClearCanvas={actions.onClearCanvas}
        onFitView={actions.onFitView}
        onZoomIn={actions.onZoomIn}
        onZoomOut={actions.onZoomOut}
        onToggleTheme={actions.onToggleTheme}
        onOpenCameraSetup={actions.onOpenCameraSetup}
        onOpenCalibration={actions.onOpenCalibration}
        onOpenSettings={actions.onOpenSettings}
        onOpenDiagnostics={actions.onOpenDiagnostics}
        onOpenRecovery={actions.onOpenRecovery}
        onOpenShortcuts={actions.onOpenShortcuts}
        onOpenAbout={actions.onOpenAbout}
        onMenuOpenChange={actions.onMenuOpenChange}
      />

      <main className="workspace-body">
        <LeftToolShelf
          activeTool={snapshot.toolProperties.tool}
          canUndo={snapshot.canUndo}
          canRedo={snapshot.canRedo}
          onSelectTool={actions.onSelectTool}
          onUndo={actions.onUndo}
          onRedo={actions.onRedo}
        />

        <CanvasViewport
          controller={controller}
          snapshot={snapshot}
          theme={preferences.theme}
          cameraAsCanvas={preferences.cameraAsCanvas}
          mirrored={preferences.calibration.mirrored}
          cameraVideo={cameraVideo}
          cameraActive={cameraSnapshot.status === 'active'}
          onViewportSizeChange={actions.onViewportSizeChange}
        />

        <aside className="right-inspector" aria-label="Studio inspector">
          <ToolPropertiesPanel
            properties={snapshot.toolProperties}
            onChangeColor={actions.onChangeColor}
            onChangeSize={actions.onChangeSize}
            onChangeOpacity={actions.onChangeOpacity}
            onRequestClearCanvas={actions.onClearCanvas}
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
            onToggleCamera={actions.onToggleCamera}
            onTogglePreview={actions.onTogglePreview}
            onToggleCameraAsCanvas={actions.onToggleCameraAsCanvas}
            onToggleAirPause={actions.onToggleAirPause}
            onOpenCameraSetup={actions.onOpenCameraSetup}
            onOpenCalibration={actions.onOpenCalibration}
          />
        </aside>
      </main>

      <BottomStatusBar
        gestureState={snapshot.gestureState}
        airPaused={snapshot.airPaused}
        zoom={snapshot.viewport.zoom}
        canvasWidth={doc.canvas.width}
        canvasHeight={doc.canvas.height}
        onFitView={actions.onFitView}
        onZoomIn={actions.onZoomIn}
        onZoomOut={actions.onZoomOut}
      />
    </>
  );
};
