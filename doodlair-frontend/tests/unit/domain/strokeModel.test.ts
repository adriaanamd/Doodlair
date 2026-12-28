import { describe, expect, it } from 'vitest';
import {
  MAX_BRUSH_SIZE,
  MAX_STROKE_POINTS_SINGLE,
  MIN_BRUSH_SIZE,
  MIN_OPACITY,
} from '../../../src/shared/index.js';
import {
  StrokeBuilder,
  createStrokeOperation,
  normalizeStrokeStyle,
} from '../../../src/domain/strokes/strokeModel.js';

describe('domain stroke model & builder', () => {
  it('normalizes out-of-range brush styles and invalid hex colors', () => {
    const normalized = normalizeStrokeStyle({
      color: 'not-a-hex',
      size: 999,
      opacity: 0,
    });
    expect(normalized).toEqual({
      color: '#202020',
      size: MAX_BRUSH_SIZE,
      opacity: MIN_OPACITY,
    });

    expect(
      normalizeStrokeStyle({ color: '#112233', size: 0, opacity: 2 }),
    ).toEqual({
      color: '#112233',
      size: MIN_BRUSH_SIZE,
      opacity: 1,
    });
  });

  it('throws when creating a stroke with zero points', () => {
    expect(() =>
      createStrokeOperation({
        id: 's1',
        tool: 'brush',
        style: { color: '#000000', size: 4, opacity: 1 },
        points: [],
      }),
    ).toThrow(/zero points/i);
  });

  it('deduplicates near-identical points and enforces max point cap', () => {
    const builder = new StrokeBuilder({
      id: 's2',
      tool: 'brush',
      style: { color: '#22d3ee', size: 6, opacity: 0.9 },
      initialPoint: { x: 100, y: 100, pressure: 0.8, t: 10 },
      minStepDistance: 1,
    });

    expect(builder.addPoint({ x: 100.2, y: 100.2, t: 15 })).toBe(false);
    expect(builder.addPoint({ x: 104, y: 103, t: 20 })).toBe(true);
    expect(builder.getPointCount()).toBe(2);

    const op = builder.build();
    expect(op.tool).toBe('brush');
    expect(op.points).toHaveLength(2);
    expect(op.points[0]?.pressure).toBe(0.8);
  });

  it('stops accepting points once MAX_STROKE_POINTS_SINGLE is reached', () => {
    const builder = new StrokeBuilder({
      id: 's-cap',
      tool: 'eraser',
      style: { color: '#000000', size: 12, opacity: 1 },
      initialPoint: { x: 0, y: 0 },
      minStepDistance: 0,
    });
    for (let i = 1; i < MAX_STROKE_POINTS_SINGLE; i++) {
      expect(builder.addPoint({ x: i, y: 0 })).toBe(true);
    }
    expect(builder.addPoint({ x: MAX_STROKE_POINTS_SINGLE + 1, y: 0 })).toBe(false);
    expect(builder.getPointCount()).toBe(MAX_STROKE_POINTS_SINGLE);
  });
});
