import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  loadProjectFromFile,
  saveProjectToFile,
} from '../../src/main/storage/projectStorage.js';

describe('electron projectStorage', () => {
  const tempDirs: string[] = [];

  async function makeTempDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-proj-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  const sampleDoc = {
    formatVersion: 1 as const,
    documentId: 'doc-123',
    title: 'Desk Sketch',
    canvas: { width: 1280, height: 720, background: '#ffffff' as const },
    operations: [
      {
        id: 'op-1',
        kind: 'stroke' as const,
        tool: 'brush' as const,
        style: { color: '#111111', size: 6, opacity: 1 },
        points: [{ x: 10, y: 20 }, { x: 40, y: 60 }],
      },
    ],
    metadata: {
      createdAt: '2026-12-28T00:00:00.000Z',
      modifiedAt: '2026-12-28T00:00:00.000Z',
    },
  };

  it('saves and reloads valid .doodlair files losslessly', async () => {
    const dir = await makeTempDir();
    const target = path.join(dir, 'desk.doodlair');

    const saveRes = await saveProjectToFile(target, sampleDoc);
    expect(saveRes.ok).toBe(true);

    const loadRes = await loadProjectFromFile(target);
    expect(loadRes.ok).toBe(true);
    if (loadRes.ok) {
      expect(loadRes.data.document).toEqual(sampleDoc);
      expect(loadRes.data.displayName).toBe('desk.doodlair');
    }
  });

  it('rejects corrupt JSON and unsupported future versions without throwing', async () => {
    const dir = await makeTempDir();
    const corruptPath = path.join(dir, 'corrupt.doodlair');
    await fs.writeFile(corruptPath, '{bad json', 'utf8');
    const corruptRes = await loadProjectFromFile(corruptPath);
    expect(corruptRes.ok).toBe(false);
    if (!corruptRes.ok) {
      expect(corruptRes.error.code).toBe('INVALID_PAYLOAD');
    }

    const futurePath = path.join(dir, 'future.doodlair');
    await fs.writeFile(
      futurePath,
      JSON.stringify({ ...sampleDoc, formatVersion: 99 }),
      'utf8',
    );
    const futureRes = await loadProjectFromFile(futurePath);
    expect(futureRes.ok).toBe(false);
    if (!futureRes.ok) {
      expect(futureRes.error.code).toBe('UNSUPPORTED_VERSION');
    }
  });

  it('preserves prior valid file if invalid payload is passed to saveProjectToFile', async () => {
    const dir = await makeTempDir();
    const target = path.join(dir, 'safe.doodlair');
    await saveProjectToFile(target, sampleDoc);

    const badSave = await saveProjectToFile(target, { bad: true });
    expect(badSave.ok).toBe(false);

    const reloaded = await loadProjectFromFile(target);
    expect(reloaded.ok && reloaded.data.document.documentId).toBe('doc-123');
  });
});
