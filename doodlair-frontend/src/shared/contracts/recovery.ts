import { z } from 'zod';
import { DoodlairDocumentV1Schema } from './document.js';

export const RecoveryDraftSummarySchema = z.object({
  draftId: z.string().min(1).max(128),
  documentId: z.string().min(1).max(128),
  title: z.string().min(1).max(160),
  savedAt: z.string().min(1).max(64),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  operationCount: z.number().int().nonnegative(),
});

export type RecoveryDraftSummary = z.infer<typeof RecoveryDraftSummarySchema>;

export const RecoveryDraftPayloadSchema = z.object({
  draftId: z.string().min(1).max(128),
  savedAt: z.string().min(1).max(64),
  document: DoodlairDocumentV1Schema,
});

export type RecoveryDraftPayload = z.infer<typeof RecoveryDraftPayloadSchema>;

export const SaveRecoveryDraftRequestSchema = z.object({
  document: DoodlairDocumentV1Schema,
});

export type SaveRecoveryDraftRequest = z.infer<typeof SaveRecoveryDraftRequestSchema>;

export interface RecoveryRestoreResult {
  readonly draftId: string;
  readonly savedAt: string;
  readonly document: z.infer<typeof DoodlairDocumentV1Schema>;
}
