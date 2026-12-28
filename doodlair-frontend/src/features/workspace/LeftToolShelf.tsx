import React from 'react';
import type { ActiveTool } from '../../application/index.js';
import {
  BrushIcon,
  EraserIcon,
  HandIcon,
  RedoIcon,
  UndoIcon,
  ZoomIcon,
} from '../../ui/icons/StudioIcons.js';

export interface LeftToolShelfProps {
  readonly activeTool: ActiveTool;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly onSelectTool: (tool: ActiveTool) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
}

export const LeftToolShelf: React.FC<LeftToolShelfProps> = ({
  activeTool,
  canUndo,
  canRedo,
  onSelectTool,
  onUndo,
  onRedo,
}) => {
  return (
    <aside className="tool-shelf" aria-label="Drawing tools">
      <button
        type="button"
        className="tool-btn"
        aria-label="Brush (B)"
        title="Brush (B)"
        aria-pressed={activeTool === 'brush'}
        onClick={() => onSelectTool('brush')}
      >
        <BrushIcon />
        <span className="tool-btn-label">Brush</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        aria-label="Eraser (E)"
        title="Eraser (E)"
        aria-pressed={activeTool === 'eraser'}
        onClick={() => onSelectTool('eraser')}
      >
        <EraserIcon />
        <span className="tool-btn-label">Eraser</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        aria-label="Hand Pan (H)"
        title="Hand Pan (H)"
        aria-pressed={activeTool === 'hand'}
        onClick={() => onSelectTool('hand')}
      >
        <HandIcon />
        <span className="tool-btn-label">Hand</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        aria-label="Zoom (Z)"
        title="Zoom (Z)"
        aria-pressed={activeTool === 'zoom'}
        onClick={() => onSelectTool('zoom')}
      >
        <ZoomIcon />
        <span className="tool-btn-label">Zoom</span>
      </button>

      <div className="tool-shelf-spacer" />

      <button
        type="button"
        className="tool-btn"
        aria-label="Undo (Ctrl+Z)"
        title="Undo (Ctrl+Z)"
        disabled={!canUndo}
        onClick={onUndo}
      >
        <UndoIcon />
        <span className="tool-btn-label">Undo</span>
      </button>

      <button
        type="button"
        className="tool-btn"
        aria-label="Redo (Ctrl+Y)"
        title="Redo (Ctrl+Y)"
        disabled={!canRedo}
        onClick={onRedo}
      >
        <RedoIcon />
        <span className="tool-btn-label">Redo</span>
      </button>
    </aside>
  );
};
