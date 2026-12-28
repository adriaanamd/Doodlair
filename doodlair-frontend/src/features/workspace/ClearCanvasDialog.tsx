import React from 'react';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface ClearCanvasDialogProps {
  readonly open: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

export const ClearCanvasDialog: React.FC<ClearCanvasDialogProps> = ({
  open,
  onConfirm,
  onClose,
}) => {
  return (
    <ModalDialog
      open={open}
      title="Clear Canvas"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            Clear Canvas
          </button>
        </>
      }
    >
      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
        Are you sure you want to clear all artwork on the current canvas without saving? You can
        still undo this action with Ctrl+Z.
      </p>
    </ModalDialog>
  );
};
