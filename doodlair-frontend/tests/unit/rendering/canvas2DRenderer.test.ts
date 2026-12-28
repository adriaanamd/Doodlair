// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNewDocument } from '../../../src/domain/index.js';
import { Canvas2DRenderer } from '../../../src/rendering/canvas2DRenderer.js';

describe('rendering Canvas2DRenderer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeMockCtx() {
    return {
      save: vi.fn(),
      restore: vi.fn(),
      setTransform: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      beginPath: vi.fn(),
      rect: vi.fn(),
      clip: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      drawImage: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      shadowColor: 'transparent',
      shadowBlur: 0,
      shadowOffsetY: 0,
    } as unknown as CanvasRenderingContext2D;
  }

  it('renders transparent checkerboard, committed strokes, eraser preview, and air cursor overlay', () => {
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const el = origCreate(tag);
      if (tag === 'canvas') {
        vi.spyOn(el as HTMLCanvasElement, 'getContext').mockReturnValue(makeMockCtx());
      }
      return el;
    }) as typeof document.createElement);

    const renderer = new Canvas2DRenderer();
    const displayCanvas = document.createElement('canvas');
    const doc = createNewDocument({ width: 256, height: 256, background: 'transparent' });

    // Render with active eraser stroke + arming air cursor
    renderer.render(displayCanvas, 800, 600, 2, {
      document: doc,
      viewport: { zoom: 1, panX: 40, panY: 30 },
      activeStroke: {
        id: 'eraser-preview',
        kind: 'stroke',
        tool: 'eraser',
        style: { color: '#000000', size: 12, opacity: 1 },
        points: [{ x: 20, y: 20 }, { x: 40, y: 40 }],
      },
      airCursor: { x: 50, y: 60, outOfBounds: false, armingProgress: 0.5 },
      gestureState: 'arming',
      theme: 'graphite',
    });

    expect(displayCanvas.width).toBe(1600);
    expect(displayCanvas.height).toBe(1200);

    // Render in light theme with active brush stroke and drawing cursor
    renderer.invalidateCache();
    renderer.render(displayCanvas, 800, 600, 1, {
      document: { ...doc, canvas: { ...doc.canvas, background: '#ffffff' } },
      viewport: { zoom: 1, panX: 0, panY: 0 },
      activeStroke: {
        id: 'brush-preview',
        kind: 'stroke',
        tool: 'brush',
        style: { color: '#22d3ee', size: 8, opacity: 0.8 },
        points: [{ x: 10, y: 10 }, { x: 30, y: 30 }],
      },
      airCursor: { x: 100, y: 100, outOfBounds: true, armingProgress: 1 },
      gestureState: 'drawing',
      theme: 'light',
    });

    expect(displayCanvas.width).toBe(800);
    expect(displayCanvas.height).toBe(600);
  });
});
