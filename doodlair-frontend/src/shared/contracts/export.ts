import { z } from 'zod';
import { MAX_PNG_EXPORT_BYTES, MAX_PNG_EXPORT_SCALE } from '../limits.js';

export const PngExportOptionsSchema = z.object({
  scale: z.number().int().min(1).max(MAX_PNG_EXPORT_SCALE),
  preserveTransparency: z.boolean(),
  suggestedFileName: z.string().trim().min(1).max(180),
});

export type PngExportOptions = z.infer<typeof PngExportOptionsSchema>;

export const ExportSaveRequestSchema = z.object({
  format: z.literal('png'),
  suggestedFileName: z.string().trim().min(1).max(180),
  pngBytes: z.custom<Uint8Array>(
    (val) => val instanceof Uint8Array && val.byteLength > 8 && val.byteLength <= MAX_PNG_EXPORT_BYTES,
    {
      message: `PNG payload must be between 9 bytes and ${MAX_PNG_EXPORT_BYTES} bytes`,
    },
  ),
});

export type ExportSaveRequest = z.infer<typeof ExportSaveRequestSchema>;

export interface ExportSaveResult {
  readonly displayName: string;
  readonly bytesWritten: number;
}
