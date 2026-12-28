import type { DoodlairDocumentV1 } from './document.js';

export const IPC_CHANNELS = {
  PROJECT_OPEN: 'project:open',
  PROJECT_OPEN_RECENT: 'project:openRecent',
  PROJECT_SAVE: 'project:save',
  PROJECT_SAVE_AS: 'project:saveAs',
  EXPORT_SAVE: 'export:save',
  RECOVERY_LIST: 'recovery:list',
  RECOVERY_SAVE_DRAFT: 'recovery:saveDraft',
  RECOVERY_RESTORE: 'recovery:restore',
  RECOVERY_DISMISS: 'recovery:dismiss',
  PREFERENCES_GET: 'preferences:get',
  PREFERENCES_UPDATE: 'preferences:update',
  APP_VERSION: 'app:version',
} as const;

export type IpcErrorCode =
  | 'CANCELLED'
  | 'INVALID_PAYLOAD'
  | 'INVALID_ORIGIN'
  | 'INVALID_TOKEN'
  | 'UNSUPPORTED_VERSION'
  | 'FILE_TOO_LARGE'
  | 'NOT_FOUND'
  | 'PERMISSION_DENIED'
  | 'DISK_FULL'
  | 'IO_ERROR';

export interface IpcError {
  readonly code: IpcErrorCode;
  readonly message: string;
}

export type IpcResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: IpcError };

export function ipcOk<T>(data: T): IpcResult<T> {
  return { ok: true, data };
}

export function ipcErr<T = never>(code: IpcErrorCode, message: string): IpcResult<T> {
  return { ok: false, error: { code, message } };
}

export interface OpenedProjectPayload {
  readonly document: DoodlairDocumentV1;
  readonly fileToken: string;
  readonly displayName: string;
}

export interface SavedProjectResult {
  readonly fileToken: string;
  readonly displayName: string;
  readonly savedAt: string;
}

export interface AppVersionInfo {
  readonly name: string;
  readonly version: string;
  readonly platform: string;
  readonly electronVersion: string;
  readonly offlineReady: boolean;
  readonly thirdPartyNotices: readonly ThirdPartyNotice[];
}

export interface ThirdPartyNotice {
  readonly packageName: string;
  readonly license: string;
  readonly purpose: string;
}
