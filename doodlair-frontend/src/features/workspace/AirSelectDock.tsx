import React, { useEffect, useRef, useState } from 'react';
import type { ActiveTool } from '../../application/index.js';
import { BrushIcon, EraserIcon, HandIcon } from '../../ui/icons/StudioIcons.js';

const AIR_SELECT_COLORS = [
  '#1e293b',
  '#ffffff',
  '#22d3ee',
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
] as const;

const DWELL_MS = 350;

export interface AirSelectDockProps {
  readonly visible: boolean;
  readonly cursorStagePoint: { x: number; y: number } | null;
  readonly activeTool: ActiveTool;
  readonly activeColor: string;
  readonly onSelectColor: (color: string) => void;
  readonly onSelectTool: (tool: ActiveTool) => void;
}

type DockTargetId = `color:${string}` | 'tool:brush' | 'tool:eraser' | 'tool:hand';

export const AirSelectDock: React.FC<AirSelectDockProps> = ({
  visible,
  cursorStagePoint,
  activeTool,
  activeColor,
  onSelectColor,
  onSelectTool,
}) => {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<DockTargetId, HTMLButtonElement>>(new Map());
  const hoverStateRef = useRef<{
    id: DockTargetId | null;
    sinceMs: number;
    triggered: boolean;
  }>({ id: null, sinceMs: 0, triggered: false });

  const [hoveredId, setHoveredId] = useState<DockTargetId | null>(null);
  const [dwellProgress, setDwellProgress] = useState(0);

  const registerRef = (id: DockTargetId) => (el: HTMLButtonElement | null) => {
    if (el) {
      itemRefs.current.set(id, el);
    } else {
      itemRefs.current.delete(id);
    }
  };

  useEffect(() => {
    if (!visible || !cursorStagePoint || !dockRef.current) {
      hoverStateRef.current = { id: null, sinceMs: 0, triggered: false };
      setHoveredId(null);
      setDwellProgress(0);
      return;
    }

    const stageEl = dockRef.current.parentElement;
    if (!stageEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    const clientX = stageRect.left + cursorStagePoint.x;
    const clientY = stageRect.top + cursorStagePoint.y;

    let hitId: DockTargetId | null = null;
    for (const [id, btn] of itemRefs.current.entries()) {
      const rect = btn.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        hitId = id;
        break;
      }
    }

    const now = performance.now();
    if (hitId === null) {
      hoverStateRef.current = { id: null, sinceMs: 0, triggered: false };
      setHoveredId(null);
      setDwellProgress(0);
      return;
    }

    if (hoverStateRef.current.id !== hitId) {
      hoverStateRef.current = { id: hitId, sinceMs: now, triggered: false };
      setHoveredId(hitId);
      setDwellProgress(0);
      return;
    }

    if (hoverStateRef.current.triggered) {
      setHoveredId(hitId);
      setDwellProgress(1);
      return;
    }

    const elapsed = now - hoverStateRef.current.sinceMs;
    const progress = Math.min(1, elapsed / DWELL_MS);
    setHoveredId(hitId);
    setDwellProgress(progress);

    if (elapsed >= DWELL_MS) {
      hoverStateRef.current.triggered = true;
      if (hitId.startsWith('color:')) {
        const hex = hitId.slice('color:'.length);
        onSelectColor(hex);
        onSelectTool('brush');
      } else if (hitId === 'tool:brush') {
        onSelectTool('brush');
      } else if (hitId === 'tool:eraser') {
        onSelectTool('eraser');
      } else if (hitId === 'tool:hand') {
        onSelectTool('hand');
      }
    }
  }, [visible, cursorStagePoint, onSelectColor, onSelectTool]);

  if (!visible) return null;

  return (
    <div
      ref={dockRef}
      className="air-select-dock"
      role="toolbar"
      aria-label="Two-finger Air Selection Dock"
      data-testid="air-select-dock"
    >
      <span className="air-select-title">Select Mode (2 Fingers)</span>

      <div className="air-select-group" role="group" aria-label="Air colors">
        {AIR_SELECT_COLORS.map((hex) => {
          const id: DockTargetId = `color:${hex}`;
          const isHovered = hoveredId === id;
          return (
            <button
              key={hex}
              ref={registerRef(id)}
              type="button"
              className={`air-dock-swatch ${isHovered ? 'hovered' : ''}`}
              style={{ backgroundColor: hex }}
              aria-label={`Air color ${hex}`}
              aria-pressed={activeColor.toLowerCase() === hex.toLowerCase()}
              onClick={() => {
                onSelectColor(hex);
                onSelectTool('brush');
              }}
            >
              {isHovered ? (
                <span className="air-dock-dwell" style={{ width: `${dwellProgress * 100}%` }} />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="air-select-divider" />

      <div className="air-select-group" role="group" aria-label="Air tools">
        <button
          ref={registerRef('tool:brush')}
          type="button"
          className={`air-dock-tool ${hoveredId === 'tool:brush' ? 'hovered' : ''}`}
          aria-pressed={activeTool === 'brush'}
          onClick={() => onSelectTool('brush')}
        >
          <BrushIcon size={15} />
          <span>Brush</span>
          {hoveredId === 'tool:brush' ? (
            <span className="air-dock-dwell" style={{ width: `${dwellProgress * 100}%` }} />
          ) : null}
        </button>

        <button
          ref={registerRef('tool:eraser')}
          type="button"
          className={`air-dock-tool ${hoveredId === 'tool:eraser' ? 'hovered' : ''}`}
          aria-pressed={activeTool === 'eraser'}
          onClick={() => onSelectTool('eraser')}
        >
          <EraserIcon size={15} />
          <span>Eraser</span>
          {hoveredId === 'tool:eraser' ? (
            <span className="air-dock-dwell" style={{ width: `${dwellProgress * 100}%` }} />
          ) : null}
        </button>

        <button
          ref={registerRef('tool:hand')}
          type="button"
          className={`air-dock-tool ${hoveredId === 'tool:hand' ? 'hovered' : ''}`}
          aria-pressed={activeTool === 'hand'}
          onClick={() => onSelectTool('hand')}
        >
          <HandIcon size={15} />
          <span>Hand</span>
          {hoveredId === 'tool:hand' ? (
            <span className="air-dock-dwell" style={{ width: `${dwellProgress * 100}%` }} />
          ) : null}
        </button>
      </div>
    </div>
  );
};
