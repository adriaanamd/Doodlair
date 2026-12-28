import { describe, expect, it } from 'vitest';
import {
  canvasToScreen,
  fitCanvasToViewport,
  MAX_ZOOM,
  MIN_ZOOM,
  panViewportBy,
  screenToCanvas,
  zoomAtScreenPoint,
} from '../../../src/application/commands/viewportTransform.js';

describe('application ViewportTransform', () => {
  it('round-trips screenToCanvas and canvasToScreen accurately', () => {
    const vp = { zoom: 1.5, panX: 120, panY: 80 };
    const canvasPt = screenToCanvas({ x: 420, y: 380 }, vp);
    expect(canvasPt).toEqual({ x: 200, y: 200 });
    expect(canvasToScreen(canvasPt, vp)).toEqual({ x: 420, y: 380 });
  });

  it('preserves anchor screen coordinates when zooming and clamps zoom bounds', () => {
    const initial = { zoom: 1, panX: 100, panY: 50 };
    const anchor = { x: 300, y: 250 };
    const beforeCanvas = screenToCanvas(anchor, initial);

    const zoomed = zoomAtScreenPoint(initial, 2.5, anchor);
    const afterCanvas = screenToCanvas(anchor, zoomed);
    expect(afterCanvas.x).toBeCloseTo(beforeCanvas.x, 5);
    expect(afterCanvas.y).toBeCloseTo(beforeCanvas.y, 5);

    expect(zoomAtScreenPoint(initial, 100, anchor).zoom).toBe(MAX_ZOOM);
    expect(zoomAtScreenPoint(initial, 0.001, anchor).zoom).toBe(MIN_ZOOM);
  });

  it('centers and scales canvas cleanly on fitCanvasToViewport', () => {
    const fit = fitCanvasToViewport(1920, 1080, 1000, 600, 40);
    expect(fit.zoom).toBeCloseTo((1000 - 80) / 1920, 4);
    const panned = panViewportBy(fit, 10, -20);
    expect(panned.panX).toBeCloseTo(fit.panX + 10, 4);
    expect(panned.panY).toBeCloseTo(fit.panY - 20, 4);
  });
});
