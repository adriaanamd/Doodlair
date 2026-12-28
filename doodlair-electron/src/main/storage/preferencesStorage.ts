import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_PREFERENCES,
  parsePreferencesWithFallback,
  type UserPreferences,
} from '@doodlair/shared/index.js';
import { readFileBounded, writeFileAtomically } from './atomicWrite.js';

const MAX_PREFERENCES_BYTES = 1024 * 1024; // 1 MB

export class PreferencesService {
  private readonly filePath: string;

  constructor(userDataDir: string) {
    this.filePath = path.join(userDataDir, 'preferences.json');
  }

  async load(): Promise<{ preferences: UserPreferences; recoveredFromInvalid: boolean }> {
    try {
      const buf = await readFileBounded(this.filePath, MAX_PREFERENCES_BYTES);
      const raw = JSON.parse(buf.toString('utf8'));
      const parsed = parsePreferencesWithFallback(raw);
      if (parsed.recoveredFromInvalid) {
        await this.save(parsed.preferences).catch(() => undefined);
      }
      return parsed;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENOENT') {
        return { preferences: structuredClone(DEFAULT_PREFERENCES), recoveredFromInvalid: false };
      }
      const defaults = structuredClone(DEFAULT_PREFERENCES);
      await this.save(defaults).catch(() => undefined);
      return { preferences: defaults, recoveredFromInvalid: true };
    }
  }

  async save(preferences: UserPreferences): Promise<UserPreferences> {
    const normalized = parsePreferencesWithFallback(preferences).preferences;
    await writeFileAtomically(this.filePath, JSON.stringify(normalized, null, 2));
    return normalized;
  }

  async update(patch: unknown): Promise<UserPreferences> {
    const { preferences: current } = await this.load();
    if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) {
      return current;
    }
    const merged = parsePreferencesWithFallback({ ...current, ...(patch as Record<string, unknown>) })
      .preferences;
    return this.save(merged);
  }

  async reset(): Promise<UserPreferences> {
    const defaults = structuredClone(DEFAULT_PREFERENCES);
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    return this.save(defaults);
  }
}
