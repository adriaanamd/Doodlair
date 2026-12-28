import type { DoodlairDocumentV1 } from './document.js';
import type { ExportSaveRequest, ExportSaveResult } from './export.js';
import type {
  AppVersionInfo,
  IpcResult,
  OpenedProjectPayload,
  SavedProjectResult,
} from './ipc.js';
import type { UserPreferences } from './preferences.js';
import type { RecoveryDraftSummary, RecoveryRestoreResult } from './recovery.js';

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
  setDirtyState?(dirty: boolean): void;
}
