import React, { useState } from 'react';
import { MAX_PNG_EXPORT_SCALE, type CanvasBackground } from '../../shared/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface ExportPngDialogProps {
  readonly open: boolean;
  readonly documentTitle: string;
  readonly width: number;
  readonly height: number;
  readonly background: CanvasBackground;
  readonly exporting: boolean;
  readonly errorMessage: string | null;
  readonly onExport: (options: {
    scale: number;
    preserveTransparency: boolean;
    suggestedFileName: string;
  }) => void;
  readonly onClose: () => void;
}

export const ExportPngDialog: React.FC<ExportPngDialogProps> = ({
  open,
  documentTitle,
  width,
  height,
  background,
  exporting,
  errorMessage,
  onExport,
  onClose,
}) => {
  const [scale, setScale] = useState(1);
  const [preserveTransparency, setPreserveTransparency] = useState(background === 'transparent');
  const [fileName, setFileName] = useState(
    `${documentTitle.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'doodlair'}.png`,
  );

  return (
    <ModalDialog
      open={open}
      title="Export PNG"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={exporting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={exporting}
            onClick={() =>
              onExport({
                scale,
                preserveTransparency,
                suggestedFileName: fileName.trim() || 'doodlair-export.png',
              })
            }
          >
            {exporting ? 'Exporting…' : 'Export PNG'}
          </button>
        </>
      }
    >
      <label className="field-row">
        <span>File Name</span>
        <input
          type="text"
          className="text-input"
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
        />
      </label>

      <label className="field-row">
        <span>Resolution Scale</span>
        <select
          className="select-input"
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
        >
          {Array.from({ length: MAX_PNG_EXPORT_SCALE }, (_, idx) => idx + 1).map((s) => (
            <option key={s} value={s}>
              {s}× ({width * s} × {height * s} px)
            </option>
          ))}
        </select>
      </label>

      {background === 'transparent' ? (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            type="checkbox"
            checked={preserveTransparency}
            onChange={(e) => setPreserveTransparency(e.target.checked)}
          />
          <span>Preserve transparent canvas alpha channel</span>
        </label>
      ) : null}

      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
        Exported image dimensions:{' '}
        <span className="mono-num">
          {width * scale} × {height * scale} px
        </span>
      </div>

      {errorMessage ? (
        <div role="alert" style={{ color: 'var(--status-error)', fontSize: 12.5 }}>
          {errorMessage}
        </div>
      ) : null}
    </ModalDialog>
  );
};
