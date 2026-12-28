import { z } from 'zod';
import {
  MAX_BRUSH_SIZE,
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_PIXELS,
  MAX_CANVAS_WIDTH,
  MAX_OPERATIONS,
  MAX_OPACITY,
  MAX_STROKE_POINTS_SINGLE,
  MAX_STROKE_POINTS_TOTAL,
  MIN_BRUSH_SIZE,
  MIN_CANVAS_HEIGHT,
  MIN_CANVAS_WIDTH,
  MIN_OPACITY,
  PROJECT_FORMAT_VERSION,
} from '../limits.js';

export const HexColorRegex = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export const CanvasBackgroundSchema = z.union([
  z.literal('transparent'),
  z.string().regex(HexColorRegex, 'Background must be "transparent" or a 6/8-digit hex color'),
]);

export type CanvasBackground = z.infer<typeof CanvasBackgroundSchema>;

export const CanvasSpecSchema = z
  .object({
    width: z.number().int().min(MIN_CANVAS_WIDTH).max(MAX_CANVAS_WIDTH),
    height: z.number().int().min(MIN_CANVAS_HEIGHT).max(MAX_CANVAS_HEIGHT),
    background: CanvasBackgroundSchema,
  })
  .refine((c) => c.width * c.height <= MAX_CANVAS_PIXELS, {
    message: `Canvas pixel count cannot exceed ${MAX_CANVAS_PIXELS.toLocaleString()} pixels`,
  });

export type CanvasSpec = z.infer<typeof CanvasSpecSchema>;

export const StrokePointSchema = z.object({
  x: z.number().finite().min(-MAX_CANVAS_WIDTH).max(MAX_CANVAS_WIDTH * 2),
  y: z.number().finite().min(-MAX_CANVAS_HEIGHT).max(MAX_CANVAS_HEIGHT * 2),
  pressure: z.number().finite().min(0).max(1).optional(),
  t: z.number().finite().nonnegative().optional(),
});

export type StrokePoint = z.infer<typeof StrokePointSchema>;

export const StrokeToolSchema = z.enum(['brush', 'eraser']);
export type StrokeTool = z.infer<typeof StrokeToolSchema>;

export const StrokeStyleSchema = z.object({
  color: z.string().regex(HexColorRegex, 'Stroke color must be a valid hex color'),
  size: z.number().finite().min(MIN_BRUSH_SIZE).max(MAX_BRUSH_SIZE),
  opacity: z.number().finite().min(MIN_OPACITY).max(MAX_OPACITY),
});

export type StrokeStyle = z.infer<typeof StrokeStyleSchema>;

export const StrokeOperationSchema = z.object({
  id: z.string().min(1).max(128),
  kind: z.literal('stroke'),
  tool: StrokeToolSchema,
  style: StrokeStyleSchema,
  points: z.array(StrokePointSchema).min(1).max(MAX_STROKE_POINTS_SINGLE),
});

export type StrokeOperation = z.infer<typeof StrokeOperationSchema>;

export const ClearOperationSchema = z.object({
  id: z.string().min(1).max(128),
  kind: z.literal('clear'),
});

export type ClearOperation = z.infer<typeof ClearOperationSchema>;

export const DocumentOperationSchema = z.discriminatedUnion('kind', [
  StrokeOperationSchema,
  ClearOperationSchema,
]);

export type DocumentOperation = z.infer<typeof DocumentOperationSchema>;

export const DocumentMetadataSchema = z.object({
  createdAt: z.string().datetime({ offset: true }).or(z.string().min(1).max(64)),
  modifiedAt: z.string().datetime({ offset: true }).or(z.string().min(1).max(64)),
});

export type DocumentMetadata = z.infer<typeof DocumentMetadataSchema>;

export const DoodlairDocumentV1Schema = z
  .object({
    formatVersion: z.literal(PROJECT_FORMAT_VERSION),
    documentId: z.string().min(1).max(128),
    title: z.string().trim().min(1).max(160),
    canvas: CanvasSpecSchema,
    operations: z.array(DocumentOperationSchema).max(MAX_OPERATIONS),
    metadata: DocumentMetadataSchema,
  })
  .superRefine((doc, ctx) => {
    let totalPoints = 0;
    for (const op of doc.operations) {
      if (op.kind === 'stroke') {
        totalPoints += op.points.length;
      }
    }
    if (totalPoints > MAX_STROKE_POINTS_TOTAL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['operations'],
        message: `Total stroke points (${totalPoints}) exceeds limit of ${MAX_STROKE_POINTS_TOTAL}`,
      });
    }
  });

export type DoodlairDocumentV1 = z.infer<typeof DoodlairDocumentV1Schema>;

export type DocumentValidationResult =
  | { ok: true; document: DoodlairDocumentV1 }
  | { ok: false; reason: 'unsupported-version' | 'invalid-schema'; message: string };

export function validateCanvasDimensions(
  width: number,
  height: number,
  background: CanvasBackground = '#ffffff',
): { ok: true; canvas: CanvasSpec } | { ok: false; message: string } {
  const parsed = CanvasSpecSchema.safeParse({ width, height, background });
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Invalid canvas dimensions',
    };
  }
  return { ok: true, canvas: parsed.data };
}

export function validateDocumentPayload(raw: unknown): DocumentValidationResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'invalid-schema', message: 'Project payload must be a JSON object.' };
  }

  const record = raw as Record<string, unknown>;
  if (typeof record['formatVersion'] === 'number' && record['formatVersion'] !== PROJECT_FORMAT_VERSION) {
    return {
      ok: false,
      reason: 'unsupported-version',
      message: `Unsupported project formatVersion ${record['formatVersion']}. This build supports version ${PROJECT_FORMAT_VERSION}.`,
    };
  }

  // Fast pre-check on operation and stroke-point counts before deep Zod validation
  if (Array.isArray(record['operations'])) {
    if (record['operations'].length > MAX_OPERATIONS) {
      return {
        ok: false,
        reason: 'invalid-schema',
        message: `Operation count (${record['operations'].length}) exceeds limit of ${MAX_OPERATIONS}`,
      };
    }
    let totalPoints = 0;
    for (const op of record['operations']) {
      if (op && typeof op === 'object' && Array.isArray((op as Record<string, unknown>)['points'])) {
        const len = ((op as Record<string, unknown>)['points'] as unknown[]).length;
        if (len > MAX_STROKE_POINTS_SINGLE) {
          return {
            ok: false,
            reason: 'invalid-schema',
            message: `Single stroke point count (${len}) exceeds limit of ${MAX_STROKE_POINTS_SINGLE}`,
          };
        }
        totalPoints += len;
        if (totalPoints > MAX_STROKE_POINTS_TOTAL) {
          return {
            ok: false,
            reason: 'invalid-schema',
            message: `Total stroke points (${totalPoints}) exceeds limit of ${MAX_STROKE_POINTS_TOTAL}`,
          };
        }
      }
    }
  }

  const parsed = DoodlairDocumentV1Schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const loc = first?.path.length ? `${first.path.join('.')}: ` : '';
    return {
      ok: false,
      reason: 'invalid-schema',
      message: `${loc}${first?.message ?? 'Invalid project schema'}`,
    };
  }

  return { ok: true, document: parsed.data };
}
