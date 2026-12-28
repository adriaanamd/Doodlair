import React from 'react';
import type { RecoveryDraftSummary } from '../../shared/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface RecoveryDialogProps {
  readonly open: boolean;
  readonly drafts: readonly RecoveryDraftSummary[];
  readonly onRestore: (draftId: string) => void;
  readonly onDismiss: (draftId: string) => void;
  readonly onClose: () => void;
}

export const RecoveryDialog: React.FC<RecoveryDialogProps> = ({
  open,
  drafts,
  onRestore,
  onDismiss,
  onClose,
}) => {
  return (
    <ModalDialog
      open={open}
      title="Recover Unsaved Drafts"
      wide
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      }
    >
      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
        Restoring a draft opens it as an unsaved workspace copy without overwriting any original{' '}
        <code>.doodlair</code> file on disk.
      </p>

      {drafts.length === 0 ? (
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>No recoverable drafts found.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {drafts.map((draft) => (
            <div
              key={draft.draftId}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{draft.title}</div>
                <div className="mono-num" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {draft.width} × {draft.height} · {draft.operationCount} operations ·{' '}
                  {new Date(draft.savedAt).toLocaleString()}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onDismiss(draft.draftId)}
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onRestore(draft.draftId)}
                >
                  Restore
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalDialog>
  );
};
