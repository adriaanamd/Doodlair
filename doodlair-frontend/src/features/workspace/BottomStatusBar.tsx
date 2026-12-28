import React from 'react';
import type { GestureTrackingState } from '../../domain/index.js';

export interface BottomStatusBarProps {
  readonly gestureState: GestureTrackingState;
  readonly airPaused: boolean;
  readonly zoom: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly onFitView: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
}

export const BottomStatusBar: React.FC<BottomStatusBarProps> = ({
  gestureState,
  airPaused,
  zoom,
  canvasWidth,
  canvasHeight,
  onFitView,
  onZoomIn,
  onZoomOut,
}) => {
  const inputModeLabel =
    gestureState === 'disabled'
      ? 'Mouse / Pen Mode'
      : airPaused
        ? 'Air Mode (Paused)'
        : 'Air + Mouse Mode';

  return (
    <footer className="bottom-statusbar" role="contentinfo">
      <div className="statusbar-group">
        <span>{inputModeLabel}</span>
        <span style={{ color: 'var(--border-strong)' }}>|</span>
        <span>Tracking: {gestureState}</span>
      </div>

      <div className="statusbar-group">
        <button type="button" className="btn btn-sm" aria-label="Zoom out" onClick={onZoomOut}>
          -
        </button>
        <span className="mono-num" aria-label="Zoom percentage">
          {Math.round(zoom * 100)}%
        </span>
        <button type="button" className="btn btn-sm" aria-label="Zoom in" onClick={onZoomIn}>
          +
        </button>
        <button type="button" className="btn btn-sm" onClick={onFitView}>
          Fit
        </button>
        <span style={{ color: 'var(--border-strong)' }}>|</span>
        <span className="mono-num">
          {canvasWidth} × {canvasHeight}
        </span>
      </div>
    </footer>
  );
};
