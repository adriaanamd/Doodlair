import React from 'react';
import {
  MAX_BRUSH_SIZE,
  MIN_BRUSH_SIZE,
} from '../../shared/index.js';
import type { ToolProperties } from '../../application/index.js';

const STUDIO_SWATCHES = [
  '#1e293b',
  '#0f172a',
  '#ffffff',
  '#22d3ee',
  '#6366f1',
  '#0284c7',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
] as const;

export interface ToolPropertiesPanelProps {
  readonly properties: ToolProperties;
  readonly onChangeColor: (color: string) => void;
  readonly onChangeSize: (size: number) => void;
  readonly onChangeOpacity: (opacity: number) => void;
  readonly onRequestClearCanvas: () => void;
}

export const ToolPropertiesPanel: React.FC<ToolPropertiesPanelProps> = ({
  properties,
  onChangeColor,
  onChangeSize,
  onChangeOpacity,
  onRequestClearCanvas,
}) => {
  return (
    <section className="inspector-section" aria-label="Tool properties">
      <h3 className="section-heading">Tool Properties</h3>

      <div className="field-row">
        <div className="field-label-row">
          <span>Color</span>
          <span className="mono-num">{properties.color.toUpperCase()}</span>
        </div>
        <div className="swatch-grid" role="group" aria-label="Color palette">
          {STUDIO_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              className="swatch-btn"
              style={{ backgroundColor: hex }}
              aria-label={`Select color ${hex}`}
              aria-pressed={properties.color.toLowerCase() === hex.toLowerCase()}
              onClick={() => onChangeColor(hex)}
            />
          ))}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Custom</span>
          <input
            type="color"
            aria-label="Custom brush color"
            value={properties.color}
            onChange={(e) => onChangeColor(e.target.value)}
            style={{
              width: 36,
              height: 24,
              padding: 0,
              border: '1px solid var(--border-strong)',
              borderRadius: 4,
              background: 'transparent',
              cursor: 'pointer',
            }}
          />
        </label>
      </div>

      <label className="field-row">
        <div className="field-label-row">
          <span>Size</span>
          <span className="mono-num">{properties.size} px</span>
        </div>
        <input
          type="range"
          className="range-input"
          aria-label="Brush size"
          min={MIN_BRUSH_SIZE}
          max={MAX_BRUSH_SIZE}
          step={1}
          value={properties.size}
          onChange={(e) => onChangeSize(Number(e.target.value))}
        />
      </label>

      <label className="field-row">
        <div className="field-label-row">
          <span>Opacity</span>
          <span className="mono-num">{Math.round(properties.opacity * 100)}%</span>
        </div>
        <input
          type="range"
          className="range-input"
          aria-label="Brush opacity"
          min={5}
          max={100}
          step={5}
          value={Math.round(properties.opacity * 100)}
          onChange={(e) => onChangeOpacity(Number(e.target.value) / 100)}
        />
      </label>

      <button type="button" className="btn btn-sm" onClick={onRequestClearCanvas}>
        Clear Canvas…
      </button>
    </section>
  );
};
