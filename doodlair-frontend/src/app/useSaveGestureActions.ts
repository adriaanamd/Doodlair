import { useEffect } from 'react';
import type { ApplicationController } from '../application/index.js';
import type { ActiveDialog } from './types.js';

interface UseSaveGestureActionsOptions {
  readonly controller: ApplicationController;
  readonly handleSave: () => Promise<boolean>;
  readonly handleExportPng: (opts: {
    scale: number;
    preserveTransparency: boolean;
    suggestedFileName: string;
  }) => Promise<unknown>;
  readonly setActiveDialog: (dialog: ActiveDialog) => void;
}

/**
 * Maps the 3-finger air gestures to app actions:
 * Left = Save + Export PNG, Right = Save, Both = Clear Canvas confirmation.
 */
export const useSaveGestureActions = ({
  controller,
  handleSave,
  handleExportPng,
  setActiveDialog,
}: UseSaveGestureActionsOptions) => {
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
  }, [controller, handleSave, handleExportPng, setActiveDialog]);
};
