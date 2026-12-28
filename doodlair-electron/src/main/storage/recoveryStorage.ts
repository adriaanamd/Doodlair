import fs from 'node:fs/promises';
import path from 'node:path';
import {
  MAX_PROJECT_FILE_BYTES,
  MAX_RECOVERY_SNAPSHOTS,
  RecoveryDraftPayloadSchema,
  validateDocumentPayload,
  type DoodlairDocumentV1,
  type RecoveryDraftPayload,
  type RecoveryDraftSummary,
  type RecoveryRestoreResult,
} from '@doodlair/shared/index.js';
import { readFileBounded, writeFileAtomically } from './atomicWrite.js';

function sanitizeDraftId(raw: string): string | null {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(raw)) {
    return null;
  }
  return raw;
}

export class RecoveryService {
  private readonly recoveryDir: string;

  constructor(userDataDir: string) {
    this.recoveryDir = path.join(userDataDir, 'recovery');
  }

  private getDraftPath(draftId: string): string {
    return path.join(this.recoveryDir, `${draftId}.json`);
  }

  async saveDraft(rawDocument: unknown): Promise<RecoveryDraftSummary> {
    const docCheck = validateDocumentPayload(rawDocument);
    if (!docCheck.ok) {
      throw new Error(docCheck.message);
    }

    const doc: DoodlairDocumentV1 = docCheck.document;
    const safeDocId = doc.documentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
    const draftId = `draft-${safeDocId}`;
    const savedAt = new Date().toISOString();

    const payload: RecoveryDraftPayload = {
      draftId,
      savedAt,
      document: doc,
    };

    await fs.mkdir(this.recoveryDir, { recursive: true });
    await writeFileAtomically(this.getDraftPath(draftId), JSON.stringify(payload, null, 2));
    await this.pruneOldDrafts();

    return {
      draftId,
      documentId: doc.documentId,
      title: doc.title,
      savedAt,
      width: doc.canvas.width,
      height: doc.canvas.height,
      operationCount: doc.operations.length,
    };
  }

  async listDrafts(): Promise<RecoveryDraftSummary[]> {
    try {
      const entries = await fs.readdir(this.recoveryDir, { withFileTypes: true });
      const summaries: RecoveryDraftSummary[] = [];

      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
        const fullPath = path.join(this.recoveryDir, entry.name);
        try {
          const buf = await readFileBounded(fullPath, MAX_PROJECT_FILE_BYTES);
          const parsed = RecoveryDraftPayloadSchema.safeParse(JSON.parse(buf.toString('utf8')));
          if (!parsed.success) continue;
          const d = parsed.data;
          summaries.push({
            draftId: d.draftId,
            documentId: d.document.documentId,
            title: d.document.title,
            savedAt: d.savedAt,
            width: d.document.canvas.width,
            height: d.document.canvas.height,
            operationCount: d.document.operations.length,
          });
        } catch {
          // Skip unreadable or corrupt recovery files without crashing list
        }
      }

      return summaries.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  async restoreDraft(draftId: string): Promise<RecoveryRestoreResult | null> {
    const cleanId = sanitizeDraftId(draftId);
    if (!cleanId) return null;

    const fullPath = this.getDraftPath(cleanId);
    try {
      const buf = await readFileBounded(fullPath, MAX_PROJECT_FILE_BYTES);
      const parsed = RecoveryDraftPayloadSchema.safeParse(JSON.parse(buf.toString('utf8')));
      if (!parsed.success) return null;
      return parsed.data;
    } catch {
      return null;
    }
  }

  async dismissDraft(draftId: string): Promise<void> {
    const cleanId = sanitizeDraftId(draftId);
    if (!cleanId) return;
    await fs.rm(this.getDraftPath(cleanId), { force: true });
  }

  private async pruneOldDrafts(): Promise<void> {
    const all = await this.listDrafts();
    if (all.length <= MAX_RECOVERY_SNAPSHOTS) return;
    const stale = all.slice(MAX_RECOVERY_SNAPSHOTS);
    for (const draft of stale) {
      await this.dismissDraft(draft.draftId).catch(() => undefined);
    }
  }
}
