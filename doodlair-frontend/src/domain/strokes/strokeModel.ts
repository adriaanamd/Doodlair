import {
  HexColorRegex,
  MAX_BRUSH_SIZE,
  MAX_OPACITY,
  MAX_STROKE_POINTS_SINGLE,
  MIN_BRUSH_SIZE,
  MIN_OPACITY,
  type DocumentOperation,
  type StrokeOperation,
  type StrokePoint,
  type StrokeStyle,
  type StrokeTool,
} from '../../shared/index.js';
import { clamp, distance } from '../documents/geometry.js';

export function normalizeStrokeStyle(style: StrokeStyle): StrokeStyle {
  const color = HexColorRegex.test(style.color) ? style.color : '#202020';
  return {
    color,
    size: clamp(style.size, MIN_BRUSH_SIZE, MAX_BRUSH_SIZE),
    opacity: clamp(style.opacity, MIN_OPACITY, MAX_OPACITY),
  };
}

export function countStrokePointsInOperations(operations: readonly DocumentOperation[]): number {
  let total = 0;
  for (const op of operations) {
    if (op.kind === 'stroke') {
      total += op.points.length;
    }
  }
  return total;
}

export function createStrokeOperation(params: {
  id: string;
  tool: StrokeTool;
  style: StrokeStyle;
  points: readonly StrokePoint[];
}): StrokeOperation {
  if (params.points.length === 0) {
    throw new Error('Cannot create a stroke operation with zero points.');
  }
  return {
    id: params.id,
    kind: 'stroke',
    tool: params.tool,
    style: normalizeStrokeStyle(params.style),
    points: params.points.slice(0, MAX_STROKE_POINTS_SINGLE),
  };
}

/**
 * Accumulates pointer or gesture points for an in-progress stroke before commit.
 * Deduplicates near-identical consecutive samples to keep document size bounded.
 */
export class StrokeBuilder {
  readonly id: string;
  readonly tool: StrokeTool;
  readonly style: StrokeStyle;
  private readonly points: StrokePoint[] = [];
  private readonly minStepDistance: number;
  private readonly maxPoints: number;

  constructor(params: {
    id: string;
    tool: StrokeTool;
    style: StrokeStyle;
    initialPoint: StrokePoint;
    minStepDistance?: number;
    maxPoints?: number;
  }) {
    this.id = params.id;
    this.tool = params.tool;
    this.style = normalizeStrokeStyle(params.style);
    this.minStepDistance = params.minStepDistance ?? 0.75;
    this.maxPoints = Math.min(params.maxPoints ?? MAX_STROKE_POINTS_SINGLE, MAX_STROKE_POINTS_SINGLE);
    this.points.push(this.sanitizePoint(params.initialPoint));
  }

  private sanitizePoint(point: StrokePoint): StrokePoint {
    const out: StrokePoint = {
      x: Number(point.x.toFixed(2)),
      y: Number(point.y.toFixed(2)),
    };
    if (typeof point.pressure === 'number' && Number.isFinite(point.pressure)) {
      out.pressure = Number(clamp(point.pressure, 0.05, 1).toFixed(3));
    }
    if (typeof point.t === 'number' && Number.isFinite(point.t) && point.t >= 0) {
      out.t = Math.round(point.t);
    }
    return out;
  }

  addPoint(point: StrokePoint): boolean {
    if (this.points.length >= this.maxPoints) {
      return false;
    }
    const last = this.points[this.points.length - 1];
    const clean = this.sanitizePoint(point);
    if (last && distance(last, clean) < this.minStepDistance) {
      return false;
    }
    this.points.push(clean);
    return true;
  }

  getPoints(): readonly StrokePoint[] {
    return this.points;
  }

  getPointCount(): number {
    return this.points.length;
  }

  build(): StrokeOperation {
    return createStrokeOperation({
      id: this.id,
      tool: this.tool,
      style: this.style,
      points: this.points,
    });
  }
}
