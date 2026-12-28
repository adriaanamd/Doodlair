import React from 'react';
import type { DiagnosticsSnapshot } from '../../application/index.js';
import type { GestureTrackingState } from '../../domain/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface DiagnosticsDialogProps {
  readonly open: boolean;
  readonly enabled: boolean;
  readonly diagnostics: DiagnosticsSnapshot;
  readonly gestureState: GestureTrackingState;
  readonly operationCount: number;
  readonly onEnableDiagnostics: () => void;
  readonly onClose: () => void;
}

export const DiagnosticsDialog: React.FC<DiagnosticsDialogProps> = ({
  open,
  enabled,
  diagnostics,
  gestureState,
  operationCount,
  onEnableDiagnostics,
  onClose,
}) => {
  return (
    <ModalDialog
      open={open}
      title="Local Diagnostics"
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      }
    >
      {!enabled ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Diagnostics collection is currently disabled. Enable opt-in metrics to inspect local
            tracking frame rate, inference duration, and dropped-frame counts. Raw video frames are
            never recorded.
          </p>
          <button type="button" className="btn btn-primary" onClick={onEnableDiagnostics}>
            Enable Diagnostics
          </button>
        </div>
      ) : (
        <div
          className="mono-num"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto',
            gap: '8px 16px',
            padding: 12,
            borderRadius: 8,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <span>Tracking State</span>
          <span>{gestureState}</span>
          <span>Vision Adapter</span>
          <span>{diagnostics.adapterMode}</span>
          <span>Processed Vision FPS</span>
          <span>{diagnostics.processedFps} fps</span>
          <span>Last Inference Duration</span>
          <span>{diagnostics.lastInferenceMs} ms</span>
          <span>Dropped Stale Frames</span>
          <span>{diagnostics.droppedFrames}</span>
          <span>Adaptive Rate Active</span>
          <span>{diagnostics.throttled ? 'Yes' : 'No'}</span>
          <span>Committed Operations</span>
          <span>{operationCount}</span>
        </div>
      )}
    </ModalDialog>
  );
};
