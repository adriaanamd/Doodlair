import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MAX_RECOVERY_SNAPSHOTS } from '@doodlair/shared/index.js';
import { RecoveryService } from '../../src/main/storage/recoveryStorage.js';

describe('electron RecoveryService', () => {
  const tempDirs: string[] = [];

  async function makeTempDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-rec-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  function makeDoc(id: string) {
    return {
      formatVersion: 1 as const,
      documentId: id,
      title: `Draft ${id}`,
      canvas: { width: 1000, height: 800, background: '#ffffff' as const },
      operations: [],
      metadata: {
        createdAt: '2026-12-28T00:00:00.000Z',
        modifiedAt: '2026-12-28T00:00:00.000Z',
      },
    };
  }

  it('saves, lists, restores, dismisses, and caps recovery snapshots', async () => {
    const dir = await makeTempDir();
    const service = new RecoveryService(dir);

    for (let i = 0; i < MAX_RECOVERY_SNAPSHOTS + 3; i++) {
      await service.saveDraft(makeDoc(`doc-${i}`));
      await new Promise((r) => setTimeout(r, 2));
    }

    const list = await service.listDrafts();
    expect(list).toHaveLength(MAX_RECOVERY_SNAPSHOTS);

    const first = list[0]!;
    const restored = await service.restoreDraft(first.draftId);
    expect(restored?.document.documentId).toBe(first.documentId);

    // Path traversal draftId must be rejected
    expect(await service.restoreDraft('../../secret')).toBeNull();

    await service.dismissDraft(first.draftId);
    const afterDismiss = await service.listDrafts();
    expect(afterDismiss).toHaveLength(MAX_RECOVERY_SNAPSHOTS - 1);
  });
});
