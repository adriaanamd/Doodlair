import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES } from '@doodlair/shared/index.js';
import { PreferencesService } from '../../src/main/storage/preferencesStorage.js';

describe('electron PreferencesService', () => {
  const tempDirs: string[] = [];

  async function makeTempDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-prefs-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('persists preferences across reloads and recovers defaults from corrupt files', async () => {
    const dir = await makeTempDir();
    const service = new PreferencesService(dir);

    const initial = await service.load();
    expect(initial.recoveredFromInvalid).toBe(false);
    expect(initial.preferences).toEqual(DEFAULT_PREFERENCES);

    await service.update({ theme: 'light', enableDiagnostics: true });
    const reloaded = await service.load();
    expect(reloaded.preferences.theme).toBe('light');
    expect(reloaded.preferences.enableDiagnostics).toBe(true);

    // Corrupt preferences file on disk
    await fs.writeFile(path.join(dir, 'preferences.json'), '{not-valid-json', 'utf8');
    const recovered = await service.load();
    expect(recovered.recoveredFromInvalid).toBe(true);
    expect(recovered.preferences).toEqual(DEFAULT_PREFERENCES);
  });
});
