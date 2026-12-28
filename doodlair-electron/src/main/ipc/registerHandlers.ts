import path from 'node:path';
import { app, dialog, ipcMain, type BrowserWindow } from 'electron';
import {
  IPC_CHANNELS,
  SaveRecoveryDraftRequestSchema,
  ipcErr,
  ipcOk,
  type ExportSaveRequest,
  type IpcResult,
  type UserPreferences,
} from '@doodlair/shared/index.js';
import { writePngExportFile } from '../export/pngExportService.js';
import { FileCapabilityRegistry } from '../storage/capabilityTokens.js';
import { PreferencesService } from '../storage/preferencesStorage.js';
import { loadProjectFromFile, saveProjectToFile } from '../storage/projectStorage.js';
import { RecoveryService } from '../storage/recoveryStorage.js';
import { isTrustedIpcSender } from './originGuard.js';

export interface IpcDependencies {
  readonly getWindow: () => BrowserWindow | null;
  readonly allowedOrigins: readonly string[];
  readonly userDataDir: string;
  readonly appVersion: string;
  readonly offlineReady: boolean;
}

export function registerIpcHandlers(deps: IpcDependencies): {
  capabilities: FileCapabilityRegistry;
  preferences: PreferencesService;
  recovery: RecoveryService;
} {
  const capabilities = new FileCapabilityRegistry();
  const preferences = new PreferencesService(deps.userDataDir);
  const recovery = new RecoveryService(deps.userDataDir);

  function handleGuarded<TArgs extends unknown[], TResult>(
    channel: string,
    handler: (...args: TArgs) => Promise<IpcResult<TResult>>,
  ): void {
    ipcMain.removeHandler(channel);
    ipcMain.handle(channel, async (event, ...args) => {
      if (!isTrustedIpcSender(event, deps.allowedOrigins)) {
        return ipcErr('INVALID_ORIGIN', 'IPC request rejected due to untrusted sender frame.');
      }
      return handler(...(args as TArgs));
    });
  }

  handleGuarded(IPC_CHANNELS.PROJECT_OPEN, async () => {
    const win = deps.getWindow();
    const res = win
      ? await dialog.showOpenDialog(win, {
          title: 'Open Doodlair Project',
          filters: [{ name: 'Doodlair Project', extensions: ['doodlair'] }],
          properties: ['openFile'],
        })
      : await dialog.showOpenDialog({
          title: 'Open Doodlair Project',
          filters: [{ name: 'Doodlair Project', extensions: ['doodlair'] }],
          properties: ['openFile'],
        });

    if (res.canceled || res.filePaths.length === 0) {
      return ipcErr('CANCELLED', 'Open dialog was cancelled.');
    }

    const filePath = res.filePaths[0]!;
    const loaded = await loadProjectFromFile(filePath);
    if (!loaded.ok) {
      return loaded;
    }

    const fileToken = capabilities.issueToken(filePath);
    return ipcOk({
      document: loaded.data.document,
      fileToken,
      displayName: loaded.data.displayName,
    });
  });

  handleGuarded(IPC_CHANNELS.PROJECT_SAVE, async (rawDoc: unknown, fileToken: unknown) => {
    if (typeof fileToken !== 'string') {
      return ipcErr('INVALID_TOKEN', 'Missing or invalid file capability token.');
    }
    const resolvedPath = capabilities.resolveToken(fileToken);
    if (!resolvedPath) {
      return ipcErr('INVALID_TOKEN', 'File capability token expired or unknown.');
    }

    const saved = await saveProjectToFile(resolvedPath, rawDoc);
    if (!saved.ok) {
      return saved;
    }

    return ipcOk({
      fileToken,
      displayName: saved.data.displayName,
      savedAt: saved.data.savedAt,
    });
  });

  handleGuarded(IPC_CHANNELS.PROJECT_SAVE_AS, async (rawDoc: unknown) => {
    const win = deps.getWindow();
    const titleHint =
      typeof rawDoc === 'object' &&
      rawDoc !== null &&
      typeof (rawDoc as Record<string, unknown>)['title'] === 'string'
        ? ((rawDoc as Record<string, unknown>)['title'] as string).replace(/[^a-zA-Z0-9_-]+/g, '_')
        : 'Untitled';

    const dialogOptions = {
      title: 'Save Doodlair Project',
      defaultPath: `${titleHint || 'Untitled'}.doodlair`,
      filters: [{ name: 'Doodlair Project', extensions: ['doodlair'] }],
    };

    const res = win
      ? await dialog.showSaveDialog(win, dialogOptions)
      : await dialog.showSaveDialog(dialogOptions);

    if (res.canceled || !res.filePath) {
      return ipcErr('CANCELLED', 'Save As dialog was cancelled.');
    }

    const targetPath = res.filePath.toLowerCase().endsWith('.doodlair')
      ? res.filePath
      : `${res.filePath}.doodlair`;

    const saved = await saveProjectToFile(targetPath, rawDoc);
    if (!saved.ok) {
      return saved;
    }

    const fileToken = capabilities.issueToken(targetPath);
    return ipcOk({
      fileToken,
      displayName: saved.data.displayName,
      savedAt: saved.data.savedAt,
    });
  });

  handleGuarded(IPC_CHANNELS.EXPORT_SAVE, async (rawReq: unknown) => {
    if (typeof rawReq !== 'object' || rawReq === null) {
      return ipcErr('INVALID_PAYLOAD', 'Export request must be an object.');
    }
    const req = rawReq as Partial<ExportSaveRequest>;
    if (req.format !== 'png' || !(req.pngBytes instanceof Uint8Array)) {
      return ipcErr('INVALID_PAYLOAD', 'Export request requires PNG format and byte buffer.');
    }

    const safeName =
      typeof req.suggestedFileName === 'string' && req.suggestedFileName.trim()
        ? path.basename(req.suggestedFileName.trim())
        : 'doodlair-export.png';
    const defaultName = safeName.toLowerCase().endsWith('.png') ? safeName : `${safeName}.png`;

    const win = deps.getWindow();
    const dialogOptions = {
      title: 'Export PNG Image',
      defaultPath: defaultName,
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    };

    const res = win
      ? await dialog.showSaveDialog(win, dialogOptions)
      : await dialog.showSaveDialog(dialogOptions);

    if (res.canceled || !res.filePath) {
      return ipcErr('CANCELLED', 'Export dialog was cancelled.');
    }

    const targetPath = res.filePath.toLowerCase().endsWith('.png')
      ? res.filePath
      : `${res.filePath}.png`;

    return writePngExportFile(targetPath, req.pngBytes);
  });

  handleGuarded(IPC_CHANNELS.RECOVERY_LIST, async () => {
    const list = await recovery.listDrafts();
    return ipcOk(list);
  });

  handleGuarded(IPC_CHANNELS.RECOVERY_SAVE_DRAFT, async (rawDoc: unknown) => {
    const parsed = SaveRecoveryDraftRequestSchema.safeParse({ document: rawDoc });
    if (!parsed.success) {
      return ipcErr('INVALID_PAYLOAD', 'Invalid recovery draft document payload.');
    }
    const summary = await recovery.saveDraft(parsed.data.document);
    return ipcOk(summary);
  });

  handleGuarded(IPC_CHANNELS.RECOVERY_RESTORE, async (draftId: unknown) => {
    if (typeof draftId !== 'string' || !draftId) {
      return ipcErr('INVALID_PAYLOAD', 'Recovery draftId must be a non-empty string.');
    }
    const restored = await recovery.restoreDraft(draftId);
    if (!restored) {
      return ipcErr('NOT_FOUND', `Recovery draft "${draftId}" was not found or corrupt.`);
    }
    return ipcOk(restored);
  });

  handleGuarded(IPC_CHANNELS.RECOVERY_DISMISS, async (draftId: unknown) => {
    if (typeof draftId !== 'string' || !draftId) {
      return ipcErr('INVALID_PAYLOAD', 'Recovery draftId must be a non-empty string.');
    }
    await recovery.dismissDraft(draftId);
    return ipcOk(undefined);
  });

  handleGuarded(IPC_CHANNELS.PREFERENCES_GET, async () => {
    const { preferences: loaded } = await preferences.load();
    return ipcOk(loaded);
  });

  handleGuarded(IPC_CHANNELS.PREFERENCES_UPDATE, async (patch: Partial<UserPreferences>) => {
    const updated = await preferences.update(patch);
    return ipcOk(updated);
  });

  handleGuarded(IPC_CHANNELS.APP_VERSION, async () => {
    return ipcOk({
      name: 'Doodlair',
      version: deps.appVersion,
      platform: process.platform,
      electronVersion: process.versions.electron || app.getVersion(),
      offlineReady: deps.offlineReady,
      thirdPartyNotices: [
        { packageName: 'Electron', license: 'MIT', purpose: 'Desktop application shell' },
        { packageName: 'React', license: 'MIT', purpose: 'User interface rendering' },
        {
          packageName: '@mediapipe/tasks-vision',
          license: 'Apache-2.0',
          purpose: 'Local on-device hand landmark inference',
        },
        { packageName: 'Zod', license: 'MIT', purpose: 'Runtime schema validation' },
        { packageName: 'Zustand', license: 'MIT', purpose: 'UI state binding' },
      ],
    });
  });

  return { capabilities, preferences, recovery };
}
