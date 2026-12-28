import {
  MAX_PNG_EXPORT_SCALE,
  type DoodlairDocumentV1,
  type PngExportOptions,
} from '../shared/index.js';
import { clamp } from '../domain/index.js';
import { rasterizeOperations } from './strokeRasterizer.js';

export interface ExportedPngOutput {
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
}

/**
 * Renders the document deterministically onto a dedicated offscreen canvas
 * at exact logical bounds * scale, free of DPR scaling, checkerboard, cursors, or UI.
 */
export async function renderDocumentToPngBytes(
  documentData: DoodlairDocumentV1,
  options: Pick<PngExportOptions, 'scale' | 'preserveTransparency'>,
): Promise<ExportedPngOutput> {
  const scale = Math.round(clamp(options.scale, 1, MAX_PNG_EXPORT_SCALE));
  const targetWidth = documentData.canvas.width * scale;
  const targetHeight = documentData.canvas.height * scale;

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D rendering context for PNG export.');
  }

  // Render artwork on its own offscreen layer first so destination-out eraser
  // only erases artwork strokes, never punching holes through a solid background.
  const artCanvas = document.createElement('canvas');
  artCanvas.width = targetWidth;
  artCanvas.height = targetHeight;
  const artCtx = artCanvas.getContext('2d');
  if (!artCtx) {
    throw new Error('Failed to acquire artwork offscreen buffer for PNG export.');
  }

  artCtx.save();
  artCtx.scale(scale, scale);
  rasterizeOperations(
    artCtx,
    documentData.operations,
    documentData.canvas.width,
    documentData.canvas.height,
  );
  artCtx.restore();

  const shouldStayTransparent =
    options.preserveTransparency && documentData.canvas.background === 'transparent';

  if (!shouldStayTransparent) {
    ctx.fillStyle =
      documentData.canvas.background === 'transparent'
        ? '#ffffff'
        : documentData.canvas.background;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  ctx.drawImage(artCanvas, 0, 0);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png');
  });

  if (!blob) {
    throw new Error('PNG encoding returned an empty image blob.');
  }

  const buffer =
    typeof blob.arrayBuffer === 'function'
      ? await blob.arrayBuffer()
      : await new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = () => reject(reader.error ?? new Error('Failed to read PNG blob.'));
          reader.readAsArrayBuffer(blob);
        });
  return {
    bytes: new Uint8Array(buffer),
    width: targetWidth,
    height: targetHeight,
  };
}
