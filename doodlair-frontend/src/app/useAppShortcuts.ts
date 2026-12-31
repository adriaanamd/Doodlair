import { useEffect } from 'react';
import type { ApplicationController } from '../application/index.js';
import { matchShortcutAction } from '../application/index.js';
import type { ActiveDialog, PendingDirtyAction } from './types.js';

interface UseAppShortcutsOptions {
  readonly activeDialog: ActiveDialog;
  readonly pendingDirtyAction: PendingDirtyAction | null;
  readonly controller: ApplicationController;
  readonly runWithDirtyCheck: (action: PendingDirtyAction) => void;
  readonly handleSave: () => Promise<boolean>;
  readonly handleSaveAs: () => Promise<boolean>;
  readonly handleFitView: () => void;
  readonly setActiveDialog: (dialog: ActiveDialog) => void;
  readonly clearExportError: () => void;
}

export const useAppShortcuts = ({
  activeDialog,
  pendingDirtyAction,
  controller,
  runWithDirtyCheck,
  handleSave,
  handleSaveAs,
  handleFitView,
  setActiveDialog,
  clearExportError,
}: UseAppShortcutsOptions) => {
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
          clearExportError();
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
    setActiveDialog,
    clearExportError,
  ]);
};
