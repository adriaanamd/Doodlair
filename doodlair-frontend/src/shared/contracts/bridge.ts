import type { DoodlairDocumentV1 } from './document.js';
import type { ExportSaveRequest, ExportSaveResult } from './export.js';
import type {
  AppVersionInfo,
  IpcResult,
  OpenedProjectPayload,
  SavedProjectResult,
} from './ipc.js';
import type { UserPreferences } from './preferences.js';
import { DEFAULT_PREFERENCES, parsePreferencesWithFallback } from './preferences.js';
import type { RecoveryDraftSummary, RecoveryRestoreResult } from './recovery.js';
import { ipcErr, ipcOk } from './ipc.js';

export interface DesktopBridge {
  readonly isDesktop: boolean;
  openProject(): Promise<IpcResult<OpenedProjectPayload>>;
  saveProject(
    document: DoodlairDocumentV1,
    fileToken: string,
  ): Promise<IpcResult<SavedProjectResult>>;
  saveProjectAs(document: DoodlairDocumentV1): Promise<IpcResult<SavedProjectResult>>;
  exportPng(request: ExportSaveRequest): Promise<IpcResult<ExportSaveResult>>;
  listRecoveryDrafts(): Promise<IpcResult<readonly RecoveryDraftSummary[]>>;
  saveRecoveryDraft(document: DoodlairDocumentV1): Promise<IpcResult<RecoveryDraftSummary>>;
  restoreRecoveryDraft(draftId: string): Promise<IpcResult<RecoveryRestoreResult>>;
  dismissRecoveryDraft(draftId: string): Promise<IpcResult<void>>;
  getPreferences(): Promise<IpcResult<UserPreferences>>;
  updatePreferences(patch: Partial<UserPreferences>): Promise<IpcResult<UserPreferences>>;
  getAppVersion(): Promise<IpcResult<AppVersionInfo>>;
}

const WEB_PREFS_STORAGE_KEY = 'doodlair.preferences.v1';
const WEB_RECOVERY_STORAGE_KEY = 'doodlair.recovery.v1';

/**
 * Browser-safe DesktopBridge fallback used during Vite web previews and Playwright web E2E.
 * Uses localStorage/Blob downloads without touching Node or Electron APIs.
 */
export function createWebFallbackBridge(): DesktopBridge {
  const memoryProjects = new Map<string, { displayName: string; document: DoodlairDocumentV1 }>();

  function readStoredPrefs(): UserPreferences {
    if (typeof window === 'undefined' || !window.localStorage) {
      return structuredClone(DEFAULT_PREFERENCES);
    }
    try {
      const raw = window.localStorage.getItem(WEB_PREFS_STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_PREFERENCES);
      return parsePreferencesWithFallback(JSON.parse(raw)).preferences;
    } catch {
      return structuredClone(DEFAULT_PREFERENCES);
    }
  }

  function writeStoredPrefs(prefs: UserPreferences): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEB_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    }
  }

  function readStoredDrafts(): Array<{
    draftId: string;
    savedAt: string;
    document: DoodlairDocumentV1;
  }> {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    try {
      const raw = window.localStorage.getItem(WEB_RECOVERY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeStoredDrafts(
    drafts: Array<{ draftId: string; savedAt: string; document: DoodlairDocumentV1 }>,
  ): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEB_RECOVERY_STORAGE_KEY, JSON.stringify(drafts.slice(0, 10)));
    }
  }

  return {
    isDesktop: false,
    async openProject() {
      if (typeof document === 'undefined') {
        return ipcErr('IO_ERROR', 'File picker unavailable in headless environment.');
      }
      return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.doodlair,application/json';
        let settled = false;

        const onCancel = () => {
          setTimeout(() => {
            if (!settled) {
              settled = true;
              resolve(ipcErr('CANCELLED', 'Open cancelled by user.'));
            }
          }, 300);
        };

        window.addEventListener('focus', onCancel, { once: true });

        input.onchange = async () => {
          settled = true;
          const file = input.files?.[0];
          if (!file) {
            resolve(ipcErr('CANCELLED', 'No file selected.'));
            return;
          }
          try {
            const text = await file.text();
            const json = JSON.parse(text) as DoodlairDocumentV1;
            const token = `web-token-${crypto.randomUUID()}`;
            memoryProjects.set(token, { displayName: file.name, document: json });
            resolve(ipcOk({ document: json, fileToken: token, displayName: file.name }));
          } catch (error) {
            resolve(
              ipcErr(
                'INVALID_PAYLOAD',
                error instanceof Error ? error.message : 'Unable to parse .doodlair file.',
              ),
            );
          }
        };
        input.click();
      });
    },
    async saveProject(doc, fileToken) {
      const existing = memoryProjects.get(fileToken);
      if (!existing) {
        return ipcErr('INVALID_TOKEN', 'File token is not registered in this session.');
      }
      const savedAt = new Date().toISOString();
      memoryProjects.set(fileToken, { displayName: existing.displayName, document: doc });
      return ipcOk({ fileToken, displayName: existing.displayName, savedAt });
    },
    async saveProjectAs(doc) {
      const fileToken = `web-token-${crypto.randomUUID()}`;
      const displayName = `${doc.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Untitled'}.doodlair`;
      const savedAt = new Date().toISOString();
      memoryProjects.set(fileToken, { displayName, document: doc });
      if (typeof document !== 'undefined') {
        const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = displayName;
        link.click();
        URL.revokeObjectURL(url);
      }
      return ipcOk({ fileToken, displayName, savedAt });
    },
    async exportPng(request) {
      const displayName = request.suggestedFileName.endsWith('.png')
        ? request.suggestedFileName
        : `${request.suggestedFileName}.png`;
      if (typeof document !== 'undefined') {
        const copy = new Uint8Array(request.pngBytes);
        const blob = new Blob([copy], { type: 'image/png' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = displayName;
        link.click();
        URL.revokeObjectURL(url);
      }
      return ipcOk({ displayName, bytesWritten: request.pngBytes.byteLength });
    },
    async listRecoveryDrafts() {
      const drafts = readStoredDrafts();
      return ipcOk(
        drafts.map((d) => ({
          draftId: d.draftId,
          documentId: d.document.documentId,
          title: d.document.title,
          savedAt: d.savedAt,
          width: d.document.canvas.width,
          height: d.document.canvas.height,
          operationCount: d.document.operations.length,
        })),
      );
    },
    async saveRecoveryDraft(doc) {
      const drafts = readStoredDrafts().filter((d) => d.document.documentId !== doc.documentId);
      const savedAt = new Date().toISOString();
      const draftId = `draft-${doc.documentId}`;
      drafts.unshift({ draftId, savedAt, document: doc });
      writeStoredDrafts(drafts);
      return ipcOk({
        draftId,
        documentId: doc.documentId,
        title: doc.title,
        savedAt,
        width: doc.canvas.width,
        height: doc.canvas.height,
        operationCount: doc.operations.length,
      });
    },
    async restoreRecoveryDraft(draftId) {
      const found = readStoredDrafts().find((d) => d.draftId === draftId);
      if (!found) {
        return ipcErr('NOT_FOUND', `Recovery draft "${draftId}" was not found.`);
      }
      return ipcOk(found);
    },
    async dismissRecoveryDraft(draftId) {
      const filtered = readStoredDrafts().filter((d) => d.draftId !== draftId);
      writeStoredDrafts(filtered);
      return ipcOk(undefined);
    },
    async getPreferences() {
      return ipcOk(readStoredPrefs());
    },
    async updatePreferences(patch) {
      const current = readStoredPrefs();
      const merged = parsePreferencesWithFallback({ ...current, ...patch }).preferences;
      writeStoredPrefs(merged);
      return ipcOk(merged);
    },
    async getAppVersion() {
      return ipcOk({
        name: 'Doodlair',
        version: '0.1.0',
        platform: typeof navigator !== 'undefined' ? navigator.platform : 'web',
        electronVersion: 'web-preview',
        offlineReady: true,
        thirdPartyNotices: [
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
    },
  };
}
