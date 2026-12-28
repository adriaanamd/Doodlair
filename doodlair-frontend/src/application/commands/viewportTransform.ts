import { clamp, type Point2D } from '../../domain/index.js';

export interface ViewportState {
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;

export const DEFAULT_VIEWPORT_STATE: ViewportState = {
  zoom: 1,
  panX: 0,
  panY: 0,
};

export function screenToCanvas(screenPoint: Point2D, viewport: ViewportState): Point2D {
  const safeZoom = Math.max(MIN_ZOOM, viewport.zoom);
  return {
    x: (screenPoint.x - viewport.panX) / safeZoom,
    y: (screenPoint.y - viewport.panY) / safeZoom,
  };
}

export function canvasToScreen(canvasPoint: Point2D, viewport: ViewportState): Point2D {
  return {
    x: canvasPoint.x * viewport.zoom + viewport.panX,
    y: canvasPoint.y * viewport.zoom + viewport.panY,
  };
}

export function zoomAtScreenPoint(
  viewport: ViewportState,
  targetZoom: number,
  anchorScreen: Point2D,
): ViewportState {
  const nextZoom = clamp(targetZoom, MIN_ZOOM, MAX_ZOOM);
  const canvasAnchor = screenToCanvas(anchorScreen, viewport);
  return {
    zoom: nextZoom,
    panX: anchorScreen.x - canvasAnchor.x * nextZoom,
    panY: anchorScreen.y - canvasAnchor.y * nextZoom,
  };
}

export function panViewportBy(viewport: ViewportState, dx: number, dy: number): ViewportState {
  return {
    ...viewport,
    panX: viewport.panX + dx,
    panY: viewport.panY + dy,
  };
}

export function fitCanvasToViewport(
  canvasWidth: number,
  canvasHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  padding = 48,
): ViewportState {
  const availW = Math.max(64, viewportWidth - padding * 2);
  const availH = Math.max(64, viewportHeight - padding * 2);
  const zoom = clamp(Math.min(availW / canvasWidth, availH / canvasHeight), MIN_ZOOM, 2);
  const panX = (viewportWidth - canvasWidth * zoom) / 2;
  const panY = (viewportHeight - canvasHeight * zoom) / 2;
  return { zoom, panX, panY };
}
