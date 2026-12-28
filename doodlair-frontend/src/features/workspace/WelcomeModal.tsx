import React from 'react';
import type { RecentProjectEntry } from '../../shared/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface WelcomeModalProps {
  readonly open: boolean;
  readonly recentProjects: readonly RecentProjectEntry[];
  readonly onNewCanvas: () => void;
  readonly onOpenProject: () => void;
  readonly onSetupCamera: () => void;
  readonly onSkipToWorkspace: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  open,
  recentProjects,
  onNewCanvas,
  onOpenProject,
  onSetupCamera,
  onSkipToWorkspace,
}) => {
  return (
    <ModalDialog
      open={open}
      title="Welcome to Doodlair"
      wide
      onClose={onSkipToWorkspace}
      footer={
        <button type="button" className="btn" onClick={onSkipToWorkspace}>
          Start Drawing Now
        </button>
      }
    >
      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
        Draw directly with mouse or pen, or enable your webcam to sketch contactlessly in the air.
        All tracking and artwork stay on your device.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
        <button type="button" className="btn btn-primary" onClick={onNewCanvas}>
          New Canvas…
        </button>
        <button type="button" className="btn" onClick={onOpenProject}>
          Open Project…
        </button>
        <button type="button" className="btn" onClick={onSetupCamera}>
          Set Up Air Camera…
        </button>
      </div>

      <div>
        <h3 className="section-heading" style={{ marginBottom: 8 }}>
          Recent Projects
        </h3>
        {recentProjects.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
            No recent projects recorded yet.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {recentProjects.map((item) => (
              <div
                key={item.documentId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 10px',
                  borderRadius: 6,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 500 }}>{item.title}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {item.displayName}
                  </div>
                </div>
                <span className="mono-num" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {item.width} × {item.height}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalDialog>
  );
};
