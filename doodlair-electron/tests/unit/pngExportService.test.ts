import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { isValidPngBytes, writePngExportFile } from '../../src/main/export/pngExportService.js';

describe('electron pngExportService', () => {
  const tempDirs: string[] = [];

  async function makeTempDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-png-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('validates PNG magic header and writes valid exports atomically', async () => {
    const invalid = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(isValidPngBytes(invalid)).toBe(false);

    const validPng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
    expect(isValidPngBytes(validPng)).toBe(true);

    const dir = await makeTempDir();
    const outPath = path.join(dir, 'artwork.png');

    const badRes = await writePngExportFile(outPath, invalid);
    expect(badRes.ok).toBe(false);

    const okRes = await writePngExportFile(outPath, validPng);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.displayName).toBe('artwork.png');
      expect(okRes.data.bytesWritten).toBe(validPng.byteLength);
    }
  });
});
