import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC_CHANNELS,
  type DesktopBridge,
  type DoodlairDocumentV1,
  type ExportSaveRequest,
  type UserPreferences,
} from '@doodlair/shared/index.js';

const bridge: DesktopBridge & { setDirtyState: (dirty: boolean) => void } = {
  isDesktop: true,
  openProject: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_OPEN),
  saveProject: (document: DoodlairDocumentV1, fileToken: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE, document, fileToken),
  saveProjectAs: (document: DoodlairDocumentV1) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE_AS, document),
  exportPng: (request: ExportSaveRequest) => ipcRenderer.invoke(IPC_CHANNELS.EXPORT_SAVE, request),
  listRecoveryDrafts: () => ipcRenderer.invoke(IPC_CHANNELS.RECOVERY_LIST),
  saveRecoveryDraft: (document: DoodlairDocumentV1) =>
    ipcRenderer.invoke(IPC_CHANNELS.RECOVERY_SAVE_DRAFT, document),
  restoreRecoveryDraft: (draftId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.RECOVERY_RESTORE, draftId),
  dismissRecoveryDraft: (draftId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.RECOVERY_DISMISS, draftId),
  getPreferences: () => ipcRenderer.invoke(IPC_CHANNELS.PREFERENCES_GET),
  updatePreferences: (patch: Partial<UserPreferences>) =>
    ipcRenderer.invoke(IPC_CHANNELS.PREFERENCES_UPDATE, patch),
  getAppVersion: () => ipcRenderer.invoke(IPC_CHANNELS.APP_VERSION),
  setDirtyState: (dirty: boolean) => ipcRenderer.send('app:setDirty', Boolean(dirty)),
};

contextBridge.exposeInMainWorld('doodlair', bridge);
