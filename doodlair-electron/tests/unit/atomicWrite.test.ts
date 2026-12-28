import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileBounded, writeFileAtomically } from '../../src/main/storage/atomicWrite.js';

describe('electron atomic file write', () => {
  const tempDirs: string[] = [];

  async function makeTempDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-atomic-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('writes text and binary files cleanly and leaves no temp sibling files', async () => {
    const dir = await makeTempDir();
    const target = path.join(dir, 'sample.doodlair');

    await writeFileAtomically(target, '{"ok":1}');
    await writeFileAtomically(target, '{"ok":2}');

    const content = await fs.readFile(target, 'utf8');
    expect(content).toBe('{"ok":2}');

    const files = await fs.readdir(dir);
    expect(files).toEqual(['sample.doodlair']);
  });

  it('enforces bounded file reads', async () => {
    const dir = await makeTempDir();
    const target = path.join(dir, 'big.bin');
    await writeFileAtomically(target, new Uint8Array(1024));

    await expect(readFileBounded(target, 512)).rejects.toThrow(/exceeds maximum allowed size/i);
    const okBuf = await readFileBounded(target, 2048);
    expect(okBuf.byteLength).toBe(1024);
  });
});
