import { describe, expect, it } from 'vitest';
import {
  clamp,
  clampPointToCanvasMargin,
  computePointsBounds,
  distance,
  lerp,
} from '../../../src/domain/documents/geometry.js';

describe('domain geometry utilities', () => {
  it('clamps numeric values including NaN safely', () => {
    expect(clamp(50, 0, 100)).toBe(50);
    expect(clamp(-10, 0, 100)).toBe(0);
    expect(clamp(150, 0, 100)).toBe(100);
    expect(clamp(Number.NaN, 5, 10)).toBe(5);
  });

  it('interpolates linearly with clamped t', () => {
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect(lerp(10, 20, -1)).toBe(10);
    expect(lerp(10, 20, 2)).toBe(20);
  });

  it('computes Euclidean distance and point bounds', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(computePointsBounds([])).toBeNull();
    expect(
      computePointsBounds([
        { x: 10, y: 20 },
        { x: 40, y: 5 },
        { x: 25, y: 35 },
      ]),
    ).toEqual({ x: 10, y: 5, width: 30, height: 30 });
  });

  it('clamps points within canvas margin bounds', () => {
    expect(clampPointToCanvasMargin({ x: -200, y: 2000 }, 1920, 1080, 64)).toEqual({
      x: -64,
      y: 1144,
    });
  });
});
