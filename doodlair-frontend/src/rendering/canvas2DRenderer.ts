import type { DoodlairDocumentV1, StrokeOperation } from '../shared/index.js';
import type { AirCursorState, ViewportState } from '../application/index.js';
import type { GestureTrackingState } from '../domain/index.js';
import { rasterizeOperations, rasterizeStroke } from './strokeRasterizer.js';

export interface RenderSceneInput {
  readonly document: DoodlairDocumentV1;
  readonly viewport: ViewportState;
  readonly activeStroke: StrokeOperation | null;
  readonly airCursor: AirCursorState | null;
  readonly gestureState: GestureTrackingState;
  readonly theme: 'graphite' | 'light';
}

export function computeDprBufferSize(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): { width: number; height: number; dpr: number } {
  const safeDpr = Math.min(3, Math.max(1, Number.isFinite(dpr) ? dpr : 1));
  return {
    width: Math.max(1, Math.round(cssWidth * safeDpr)),
    height: Math.max(1, Math.round(cssHeight * safeDpr)),
    dpr: safeDpr,
  };
}

export class Canvas2DRenderer {
  private artworkCanvas: HTMLCanvasElement | null = null;
  private previewScratchCanvas: HTMLCanvasElement | null = null;
  private cachedDocSignature = '';

  private ensureOffscreenCanvas(
    existing: HTMLCanvasElement | null,
    width: number,
    height: number,
  ): HTMLCanvasElement {
    const canvas = existing ?? document.createElement('canvas');
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    return canvas;
  }

  private rebuildArtworkIfDirty(doc: DoodlairDocumentV1): HTMLCanvasElement {
    const lastOpId = doc.operations[doc.operations.length - 1]?.id ?? 'empty';
    const signature = `${doc.documentId}:${doc.canvas.width}x${doc.canvas.height}:${doc.operations.length}:${lastOpId}`;
    this.artworkCanvas = this.ensureOffscreenCanvas(
      this.artworkCanvas,
      doc.canvas.width,
      doc.canvas.height,
    );

    if (signature !== this.cachedDocSignature) {
      const ctx = this.artworkCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, doc.canvas.width, doc.canvas.height);
        rasterizeOperations(ctx, doc.operations, doc.canvas.width, doc.canvas.height);
      }
      this.cachedDocSignature = signature;
    }
    return this.artworkCanvas;
  }

  invalidateCache(): void {
    this.cachedDocSignature = '';
  }

  render(
    displayCanvas: HTMLCanvasElement,
    cssWidth: number,
    cssHeight: number,
    dpr: number,
    scene: RenderSceneInput,
  ): void {
    const { width: bufW, height: bufH, dpr: safeDpr } = computeDprBufferSize(
      cssWidth,
      cssHeight,
      dpr,
    );
    if (displayCanvas.width !== bufW || displayCanvas.height !== bufH) {
      displayCanvas.width = bufW;
      displayCanvas.height = bufH;
    }

    const ctx = displayCanvas.getContext('2d');
    if (!ctx) return;

    const { document: doc, viewport, activeStroke, airCursor, gestureState, theme } = scene;
    const artwork = this.rebuildArtworkIfDirty(doc);

    ctx.save();
    ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);

    // Workspace backdrop
    ctx.fillStyle = theme === 'graphite' ? '#121417' : '#e4e7ec';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    // Canvas drop shadow & frame
    ctx.save();
    ctx.translate(viewport.panX, viewport.panY);
    ctx.scale(viewport.zoom, viewport.zoom);

    const { width: cw, height: ch, background } = doc.canvas;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 24 / viewport.zoom;
    ctx.shadowOffsetY = 6 / viewport.zoom;
    ctx.fillStyle = background === 'transparent' ? '#ffffff' : background;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();

    // Draw logical canvas contents clipped to canvas bounds
    ctx.save();
    ctx.translate(viewport.panX, viewport.panY);
    ctx.scale(viewport.zoom, viewport.zoom);
    ctx.beginPath();
    ctx.rect(0, 0, cw, ch);
    ctx.clip();

    if (background === 'transparent') {
      this.drawTransparencyCheckerboard(ctx, cw, ch);
    } else {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, cw, ch);
    }

    // If active stroke is an eraser, composite artwork + active eraser in scratch buffer
    if (activeStroke && activeStroke.tool === 'eraser') {
      this.previewScratchCanvas = this.ensureOffscreenCanvas(this.previewScratchCanvas, cw, ch);
      const sCtx = this.previewScratchCanvas.getContext('2d');
      if (sCtx) {
        sCtx.clearRect(0, 0, cw, ch);
        sCtx.drawImage(artwork, 0, 0);
        rasterizeStroke(sCtx, activeStroke);
        ctx.drawImage(this.previewScratchCanvas, 0, 0);
      }
    } else {
      ctx.drawImage(artwork, 0, 0);
      if (activeStroke) {
        rasterizeStroke(ctx, activeStroke);
      }
    }

    ctx.restore();

    // Hairline canvas border
    ctx.save();
    ctx.translate(viewport.panX, viewport.panY);
    ctx.scale(viewport.zoom, viewport.zoom);
    ctx.strokeStyle = theme === 'graphite' ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.18)';
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.strokeRect(0, 0, cw, ch);
    ctx.restore();

    // Transient air cursor overlay (strictly display-only, never persisted)
    if (airCursor && gestureState !== 'disabled' && gestureState !== 'lost') {
      const screenX = airCursor.x * viewport.zoom + viewport.panX;
      const screenY = airCursor.y * viewport.zoom + viewport.panY;
      this.drawAirCursorOverlay(ctx, screenX, screenY, airCursor, gestureState);
    }

    ctx.restore();
  }

  private drawTransparencyCheckerboard(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
  ): void {
    const tile = 24;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#e2e8f0';
    for (let y = 0; y < height; y += tile) {
      for (let x = 0; x < width; x += tile) {
        if (((x / tile) + (y / tile)) % 2 === 0) {
          ctx.fillRect(x, y, Math.min(tile, width - x), Math.min(tile, height - y));
        }
      }
    }
  }

  private drawAirCursorOverlay(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    cursor: AirCursorState,
    state: GestureTrackingState,
  ): void {
    ctx.save();
    const radius = state === 'drawing' ? 9 : 13;
    const strokeColor = cursor.outOfBounds
      ? '#f59e0b'
      : state === 'drawing'
        ? '#22d3ee'
        : state === 'arming'
          ? '#818cf8'
          : '#38bdf8';

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    if (state === 'arming' && cursor.armingProgress > 0) {
      ctx.beginPath();
      ctx.arc(
        x,
        y,
        radius + 4,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * cursor.armingProgress,
      );
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = strokeColor;
    ctx.fill();
    ctx.restore();
  }
}
