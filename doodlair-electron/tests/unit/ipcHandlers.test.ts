import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS } from '@doodlair/shared/index.js';

const registeredHandlers = new Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>();
const showOpenDialogMock = vi.fn();
const showSaveDialogMock = vi.fn();

vi.mock('electron', () => ({
  app: { getVersion: () => '0.1.0' },
  ipcMain: {
    removeHandler: (ch: string) => registeredHandlers.delete(ch),
    handle: (ch: string, fn: (event: unknown, ...args: unknown[]) => Promise<unknown>) =>
      registeredHandlers.set(ch, fn),
  },
  dialog: {
    showOpenDialog: (...args: unknown[]) => showOpenDialogMock(...args),
    showSaveDialog: (...args: unknown[]) => showSaveDialogMock(...args),
  },
}));

import { registerIpcHandlers } from '../../src/main/ipc/registerHandlers.js';

describe('electron IPC handlers integration', () => {
  const tempDirs: string[] = [];

  async function makeTempDir() {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'doodlair-ipc-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(async () => {
    registeredHandlers.clear();
    showOpenDialogMock.mockReset();
    showSaveDialogMock.mockReset();
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  const sampleDoc = {
    formatVersion: 1 as const,
    documentId: 'doc-ipc-1',
    title: 'IPC Test',
    canvas: { width: 800, height: 600, background: '#ffffff' as const },
    operations: [],
    metadata: {
      createdAt: '2026-12-28T00:00:00.000Z',
      modifiedAt: '2026-12-28T00:00:00.000Z',
    },
  };

  it('rejects untrusted sender origins and executes full open/save/export/recovery/prefs IPC flows', async () => {
    const userData = await makeTempDir();
    const projectDir = await makeTempDir();
    registerIpcHandlers({
      getWindow: () => null,
      allowedOrigins: ['doodlair://app'],
      userDataDir: userData,
      appVersion: '0.1.0',
      offlineReady: true,
    });

    const trustedEvent = { senderFrame: { url: 'doodlair://app/index.html' } };
    const untrustedEvent = { senderFrame: { url: 'https://evil.example/app' } };

    // Origin guard denial
    const denied = (await registeredHandlers.get(IPC_CHANNELS.APP_VERSION)!(untrustedEvent)) as {
      ok: boolean;
      error: { code: string };
    };
    expect(denied.ok).toBe(false);
    expect(denied.error.code).toBe('INVALID_ORIGIN');

    // Save As + Save + Open round-trip via capability token
    const saveTarget = path.join(projectDir, 'art.doodlair');
    showSaveDialogMock.mockResolvedValueOnce({ canceled: false, filePath: saveTarget });
    const saveAsRes = (await registeredHandlers.get(IPC_CHANNELS.PROJECT_SAVE_AS)!(
      trustedEvent,
      sampleDoc,
    )) as { ok: boolean; data: { fileToken: string; displayName: string } };
    expect(saveAsRes.ok).toBe(true);
    expect(saveAsRes.data.displayName).toBe('art.doodlair');

    const saveRes = (await registeredHandlers.get(IPC_CHANNELS.PROJECT_SAVE)!(
      trustedEvent,
      sampleDoc,
      saveAsRes.data.fileToken,
    )) as { ok: boolean };
    expect(saveRes.ok).toBe(true);

    // Invalid token rejection
    const badTok = (await registeredHandlers.get(IPC_CHANNELS.PROJECT_SAVE)!(
      trustedEvent,
      sampleDoc,
      'fcap-bogus',
    )) as { ok: boolean; error: { code: string } };
    expect(badTok.ok).toBe(false);
    expect(badTok.error.code).toBe('INVALID_TOKEN');

    showOpenDialogMock.mockResolvedValueOnce({ canceled: false, filePaths: [saveTarget] });
    const openRes = (await registeredHandlers.get(IPC_CHANNELS.PROJECT_OPEN)!(trustedEvent)) as {
      ok: boolean;
      data: { document: { documentId: string } };
    };
    expect(openRes.ok && openRes.data.document.documentId).toBe('doc-ipc-1');

    // Export PNG
    const pngPath = path.join(projectDir, 'out.png');
    showSaveDialogMock.mockResolvedValueOnce({ canceled: false, filePath: pngPath });
    const exportRes = (await registeredHandlers.get(IPC_CHANNELS.EXPORT_SAVE)!(trustedEvent, {
      format: 'png',
      suggestedFileName: 'out.png',
      pngBytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2]),
    })) as { ok: boolean; data: { bytesWritten: number } };
    expect(exportRes.ok && exportRes.data.bytesWritten).toBe(10);

    // Recovery & Preferences
    const draft = (await registeredHandlers.get(IPC_CHANNELS.RECOVERY_SAVE_DRAFT)!(
      trustedEvent,
      sampleDoc,
    )) as { ok: boolean; data: { draftId: string } };
    expect(draft.ok).toBe(true);
    const list = (await registeredHandlers.get(IPC_CHANNELS.RECOVERY_LIST)!(trustedEvent)) as {
      ok: boolean;
      data: unknown[];
    };
    expect(list.ok && list.data.length).toBe(1);

    const restored = (await registeredHandlers.get(IPC_CHANNELS.RECOVERY_RESTORE)!(
      trustedEvent,
      draft.data.draftId,
    )) as { ok: boolean };
    expect(restored.ok).toBe(true);

    await registeredHandlers.get(IPC_CHANNELS.RECOVERY_DISMISS)!(trustedEvent, draft.data.draftId);
    const prefs = (await registeredHandlers.get(IPC_CHANNELS.PREFERENCES_UPDATE)!(trustedEvent, {
      theme: 'light',
    })) as { ok: boolean; data: { theme: string } };
    expect(prefs.ok && prefs.data.theme).toBe('light');
  });
});
