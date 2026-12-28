import type { DocumentOperation, StrokeOperation, StrokePoint } from '../shared/index.js';

function getPointLineWidth(point: StrokePoint, baseSize: number): number {
  if (typeof point.pressure === 'number' && Number.isFinite(point.pressure)) {
    return Math.max(1, baseSize * (0.35 + 0.85 * point.pressure));
  }
  return baseSize;
}

function hasVariablePressure(points: readonly StrokePoint[]): boolean {
  return points.some((p) => typeof p.pressure === 'number');
}

export function rasterizeStroke(ctx: CanvasRenderingContext2D, stroke: StrokeOperation): void {
  const { points, style, tool } = stroke;
  if (points.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
  ctx.globalAlpha = style.opacity;
  ctx.strokeStyle = style.color;
  ctx.fillStyle = style.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const first = points[0]!;
  if (points.length === 1) {
    const radius = getPointLineWidth(first, style.size) / 2;
    ctx.beginPath();
    ctx.arc(first.x, first.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Variable pen pressure segments
  if (hasVariablePressure(points)) {
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1]!;
      const curr = points[i]!;
      ctx.lineWidth = (getPointLineWidth(prev, style.size) + getPointLineWidth(curr, style.size)) / 2;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Constant-width smooth quadratic midpoint interpolation for mouse and air gestures
  ctx.lineWidth = style.size;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);

  if (points.length === 2) {
    const second = points[1]!;
    ctx.lineTo(second.x, second.y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i]!;
    const next = points[i + 1]!;
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  const last = points[points.length - 1]!;
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export function rasterizeOperations(
  ctx: CanvasRenderingContext2D,
  operations: readonly DocumentOperation[],
  width: number,
  height: number,
): void {
  for (const op of operations) {
    if (op.kind === 'clear') {
      ctx.clearRect(0, 0, width, height);
    } else if (op.kind === 'stroke') {
      rasterizeStroke(ctx, op);
    }
  }
}
