// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNewDocument } from '../../src/domain/index.js';
import { computeDprBufferSize } from '../../src/rendering/canvas2DRenderer.js';
import { renderDocumentToPngBytes } from '../../src/rendering/offscreenExportRenderer.js';
import { rasterizeStroke } from '../../src/rendering/strokeRasterizer.js';

describe('rendering & export integrity', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('computes bounded DPR backing buffer sizes', () => {
    expect(computeDprBufferSize(1000, 600, 2)).toEqual({ width: 2000, height: 1200, dpr: 2 });
    expect(computeDprBufferSize(1000, 600, 6)).toEqual({ width: 3000, height: 1800, dpr: 3 });
    expect(computeDprBufferSize(1000, 600, Number.NaN)).toEqual({ width: 1000, height: 600, dpr: 1 });
  });

  it('rasterizes brush (source-over) and eraser (destination-out) operations', () => {
    const ops: string[] = [];
    const fakeCtx = {
      save: () => ops.push('save'),
      restore: () => ops.push('restore'),
      beginPath: () => ops.push('beginPath'),
      moveTo: () => ops.push('moveTo'),
      lineTo: () => ops.push('lineTo'),
      quadraticCurveTo: () => ops.push('quadraticCurveTo'),
      arc: () => ops.push('arc'),
      fill: () => ops.push('fill'),
      stroke: () => ops.push('stroke'),
      globalCompositeOperation: 'source-over',
      globalAlpha: 1,
      strokeStyle: '#000',
      fillStyle: '#000',
      lineCap: 'butt',
      lineJoin: 'miter',
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;

    rasterizeStroke(fakeCtx, {
      id: 'b1',
      kind: 'stroke',
      tool: 'brush',
      style: { color: '#22d3ee', size: 10, opacity: 0.9 },
      points: [{ x: 10, y: 10 }, { x: 20, y: 20 }, { x: 40, y: 25 }],
    });
    expect(ops).toContain('quadraticCurveTo');

    rasterizeStroke(fakeCtx, {
      id: 'e1',
      kind: 'stroke',
      tool: 'eraser',
      style: { color: '#000000', size: 20, opacity: 1 },
      points: [{ x: 15, y: 15 }],
    });
    expect(ops).toContain('arc');
  });

  it('exports PNG at exact scaled pixel dimensions without UI overlays', async () => {
    const doc = createNewDocument({ width: 800, height: 600, background: 'transparent' });
    const createdWidths: number[] = [];
    const createdHeights: number[] = [];

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName === 'canvas') {
        const canvas = el as HTMLCanvasElement;
        const fakeCtx = {
          save: vi.fn(),
          restore: vi.fn(),
          scale: vi.fn(),
          fillRect: vi.fn(),
          clearRect: vi.fn(),
          drawImage: vi.fn(),
          beginPath: vi.fn(),
          moveTo: vi.fn(),
          lineTo: vi.fn(),
          quadraticCurveTo: vi.fn(),
          arc: vi.fn(),
          fill: vi.fn(),
          stroke: vi.fn(),
        } as unknown as CanvasRenderingContext2D;

        vi.spyOn(canvas, 'getContext').mockReturnValue(fakeCtx);
        vi.spyOn(canvas, 'toBlob').mockImplementation((cb) => {
          createdWidths.push(canvas.width);
          createdHeights.push(canvas.height);
          const pngHeader = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 1]);
          cb(new Blob([pngHeader], { type: 'image/png' }));
        });
      }
      return el;
    }) as typeof document.createElement);

    const out = await renderDocumentToPngBytes(doc, { scale: 2, preserveTransparency: true });
    expect(out.width).toBe(1600);
    expect(out.height).toBe(1200);
    expect(createdWidths).toContain(1600);
    expect(createdHeights).toContain(1200);
    expect(Array.from(out.bytes.slice(0, 4))).toEqual([137, 80, 78, 71]);
  });
});
