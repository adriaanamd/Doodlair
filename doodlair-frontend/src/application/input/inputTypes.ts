import type { StrokeTool } from '../../shared/index.js';
import type { Point2D } from '../../domain/index.js';

export type ActiveTool = StrokeTool | 'hand' | 'zoom';
export type InputSource = 'mouse' | 'pen' | 'air';

export interface ToolProperties {
  readonly tool: ActiveTool;
  readonly color: string;
  readonly size: number;
  readonly opacity: number;
}

export const DEFAULT_TOOL_PROPERTIES: ToolProperties = {
  tool: 'brush',
  color: '#1e293b',
  size: 8,
  opacity: 1,
};

export interface PointerSample {
  readonly source: 'mouse' | 'pen';
  readonly canvasPoint: Point2D;
  readonly pressure?: number;
  readonly timestampMs: number;
}

export interface AirCursorState {
  readonly x: number;
  readonly y: number;
  readonly outOfBounds: boolean;
  readonly speedClamped?: boolean;
  readonly armingProgress: number;
}
