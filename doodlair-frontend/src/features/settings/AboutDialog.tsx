import React from 'react';
import type { AppVersionInfo } from '../../shared/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface AboutDialogProps {
  readonly open: boolean;
  readonly versionInfo: AppVersionInfo | null;
  readonly onClose: () => void;
}

export const AboutDialog: React.FC<AboutDialogProps> = ({ open, versionInfo, onClose }) => {
  return (
    <ModalDialog
      open={open}
      title="About Doodlair"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Close
        </button>
      }
    >
      <div>
        <div style={{ fontSize: 16, fontWeight: 600 }}>Doodlair</div>
        <div className="mono-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          Version {versionInfo?.version ?? '0.1.0'} · Platform: {versionInfo?.platform ?? 'desktop'} ·
          Offline Model Ready: {versionInfo?.offlineReady ? 'Yes' : 'Checking'}
        </div>
      </div>

      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
        Doodlair is an offline-first desktop digital painting studio combining webcam hand-landmark
        drawing with conventional mouse and pen controls. No user account, cloud upload, or
        telemetry is used.
      </p>

      <div>
        <h3 className="section-heading" style={{ marginBottom: 6 }}>
          Third-Party Notices
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(versionInfo?.thirdPartyNotices ?? []).map((notice) => (
            <div
              key={notice.packageName}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 12,
                padding: '6px 8px',
                borderRadius: 6,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <span>
                <strong>{notice.packageName}</strong> — {notice.purpose}
              </span>
              <span className="mono-num" style={{ color: 'var(--text-muted)' }}>
                {notice.license}
              </span>
            </div>
          ))}
        </div>
      </div>
    </ModalDialog>
  );
};
