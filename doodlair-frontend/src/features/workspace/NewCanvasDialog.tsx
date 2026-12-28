import React, { useState } from 'react';
import {
  CANVAS_PRESETS,
  validateCanvasDimensions,
  type CanvasBackground,
} from '../../shared/index.js';
import { ModalDialog } from '../../ui/components/Primitives.js';

export interface NewCanvasDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onCreate: (params: {
    title: string;
    width: number;
    height: number;
    background: CanvasBackground;
  }) => void;
}

export const NewCanvasDialog: React.FC<NewCanvasDialogProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('Untitled Sketch');
  const [widthText, setWidthText] = useState('1920');
  const [heightText, setHeightText] = useState('1080');
  const [background, setBackground] = useState<'#ffffff' | '#181b20' | 'transparent'>('#ffffff');
  const [error, setError] = useState<string | null>(null);

  const handleApplyPreset = (presetId: string) => {
    const preset = CANVAS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setWidthText(String(preset.width));
    setHeightText(String(preset.height));
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const width = Number(widthText);
    const height = Number(heightText);
    if (!Number.isInteger(width) || !Number.isInteger(height)) {
      setError('Width and height must be whole integers.');
      return;
    }
    const validation = validateCanvasDimensions(width, height, background);
    if (!validation.ok) {
      setError(validation.message);
      return;
    }
    setError(null);
    onCreate({
      title: title.trim() || 'Untitled Sketch',
      width: validation.canvas.width,
      height: validation.canvas.height,
      background: validation.canvas.background,
    });
  };

  return (
    <ModalDialog
      open={open}
      title="New Canvas"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="new-canvas-form" className="btn btn-primary">
            Create Canvas
          </button>
        </>
      }
    >
      <form id="new-canvas-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label className="field-row">
          <span>Project Title</span>
          <input
            type="text"
            className="text-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
          />
        </label>

        <label className="field-row">
          <span>Preset Dimensions</span>
          <select
            className="select-input"
            defaultValue="hd-1080"
            onChange={(e) => handleApplyPreset(e.target.value)}
          >
            {CANVAS_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <label className="field-row">
            <span>Width (px)</span>
            <input
              type="number"
              className="text-input mono-num"
              value={widthText}
              onChange={(e) => setWidthText(e.target.value)}
            />
          </label>
          <label className="field-row">
            <span>Height (px)</span>
            <input
              type="number"
              className="text-input mono-num"
              value={heightText}
              onChange={(e) => setHeightText(e.target.value)}
            />
          </label>
        </div>

        <label className="field-row">
          <span>Background</span>
          <select
            className="select-input"
            value={background}
            onChange={(e) =>
              setBackground(e.target.value as '#ffffff' | '#181b20' | 'transparent')
            }
          >
            <option value="#ffffff">White (#FFFFFF)</option>
            <option value="#181b20">Dark Charcoal (#181B20)</option>
            <option value="transparent">Transparent</option>
          </select>
        </label>

        {error ? (
          <div role="alert" style={{ color: 'var(--status-error)', fontSize: 12.5 }}>
            {error}
          </div>
        ) : null}
      </form>
    </ModalDialog>
  );
};
