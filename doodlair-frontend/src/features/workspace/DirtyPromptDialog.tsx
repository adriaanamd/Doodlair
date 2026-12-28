import React from 'react';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface DirtyPromptDialogProps {
  readonly open: boolean;
  readonly documentTitle: string;
  readonly onSaveAndContinue: () => void;
  readonly onDiscardAndContinue: () => void;
  readonly onCancel: () => void;
}

export const DirtyPromptDialog: React.FC<DirtyPromptDialogProps> = ({
  open,
  documentTitle,
  onSaveAndContinue,
  onDiscardAndContinue,
  onCancel,
}) => {
  return (
    <ModalDialog
      open={open}
      title="Unsaved Changes"
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={onDiscardAndContinue}>
            Discard Changes
          </button>
          <button type="button" className="btn btn-primary" onClick={onSaveAndContinue}>
            Save Project
          </button>
        </>
      }
    >
      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
        <strong>{documentTitle}</strong> has unsaved edits. Would you like to save before
        continuing?
      </p>
    </ModalDialog>
  );
};
