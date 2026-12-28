import { describe, expect, it } from 'vitest';
import {
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_WIDTH,
  MAX_STROKE_POINTS_TOTAL,
  MIN_CANVAS_WIDTH,
  PROJECT_FORMAT_VERSION,
  validateCanvasDimensions,
  validateDocumentPayload,
} from '../../../src/shared/index.js';

describe('shared document schema & bounds', () => {
  const validDoc = {
    formatVersion: PROJECT_FORMAT_VERSION,
    documentId: 'doc-123',
    title: 'Sample Sketch',
    canvas: { width: 1920, height: 1080, background: '#ffffff' },
    operations: [
      {
        id: 'op-1',
        kind: 'stroke',
        tool: 'brush',
        style: { color: '#202020', size: 8, opacity: 1 },
        points: [
          { x: 10, y: 20 },
          { x: 15, y: 25, pressure: 0.5, t: 16 },
        ],
      },
    ],
    metadata: {
      createdAt: '2026-12-28T00:00:00.000Z',
      modifiedAt: '2026-12-28T00:00:00.000Z',
    },
  };

  it('accepts valid canvas dimensions and rejects out-of-range sizes', () => {
    expect(validateCanvasDimensions(1920, 1080, '#ffffff').ok).toBe(true);
    expect(validateCanvasDimensions(1280, 720, 'transparent').ok).toBe(true);
    expect(validateCanvasDimensions(MIN_CANVAS_WIDTH - 1, 500).ok).toBe(false);
    expect(validateCanvasDimensions(MAX_CANVAS_WIDTH + 1, 500).ok).toBe(false);
    expect(validateCanvasDimensions(4096, MAX_CANVAS_HEIGHT).ok).toBe(false); // 16,777,216 > 16M pixel cap
  });

  it('validates a well-formed formatVersion 1 document', () => {
    const res = validateDocumentPayload(validDoc);
    expect(res.ok).toBe(true);
  });

  it('rejects non-object and future formatVersion documents cleanly', () => {
    expect(validateDocumentPayload(null).ok).toBe(false);
    expect(validateDocumentPayload([]).ok).toBe(false);

    const future = validateDocumentPayload({ ...validDoc, formatVersion: 99 });
    expect(future.ok).toBe(false);
    if (!future.ok) {
      expect(future.reason).toBe('unsupported-version');
    }
  });

  it('rejects malformed colors, empty stroke points, and excessive total point count', () => {
    const badColor = validateDocumentPayload({
      ...validDoc,
      canvas: { width: 800, height: 600, background: 'red' },
    });
    expect(badColor.ok).toBe(false);

    const emptyStroke = validateDocumentPayload({
      ...validDoc,
      operations: [
        {
          id: 'op-empty',
          kind: 'stroke',
          tool: 'brush',
          style: { color: '#000000', size: 4, opacity: 1 },
          points: [],
        },
      ],
    });
    expect(emptyStroke.ok).toBe(false);

    // Build 5 strokes of 210k points each -> 1.05M > MAX_STROKE_POINTS_TOTAL (1M)
    const bigPoints = Array.from({ length: 210_000 }, (_, i) => ({ x: i % 100, y: 10 }));
    const ops = Array.from({ length: 5 }, (_, idx) => ({
      id: `op-${idx}`,
      kind: 'stroke',
      tool: 'brush',
      style: { color: '#111111', size: 4, opacity: 1 },
      points: bigPoints,
    }));
    expect(ops.length * bigPoints.length).toBeGreaterThan(MAX_STROKE_POINTS_TOTAL);
    const overPoints = validateDocumentPayload({ ...validDoc, operations: ops });
    expect(overPoints.ok).toBe(false);
  });
});
