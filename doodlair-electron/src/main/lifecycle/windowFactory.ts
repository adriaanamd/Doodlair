import { BrowserWindow, dialog } from 'electron';
import { isAllowedAppOrigin } from '../permissions/permissionPolicy.js';

export interface MainWindowOptions {
  readonly preloadPath: string;
  readonly startUrl: string;
  readonly allowedOrigins: readonly string[];
}

export function createMainWindow(options: MainWindowOptions): BrowserWindow {
  let isDirtyFlag = false;
  let forceClose = false;

  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'Doodlair',
    backgroundColor: '#121417',
    show: false,
    webPreferences: {
      preload: options.preloadPath,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  // Deny popup windows and untrusted cross-origin navigations
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedAppOrigin(targetUrl, options.allowedOrigins)) {
      event.preventDefault();
    }
  });

  // Allow renderer to inform main of dirty state for native window close protection
  win.webContents.on('ipc-message', (_event, channel, dirty) => {
    if (channel === 'app:setDirty' && typeof dirty === 'boolean') {
      isDirtyFlag = dirty;
    }
  });

  win.on('close', (event) => {
    if (!isDirtyFlag || forceClose) return;
    event.preventDefault();
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning',
      buttons: ['Discard Changes', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      title: 'Unsaved Changes',
      message: 'You have unsaved changes in your Doodlair project.',
      detail: 'Close anyway and discard unsaved changes? Autosave drafts remain recoverable.',
    });
    if (choice === 0) {
      forceClose = true;
      win.close();
    }
  });

  void win.loadURL(options.startUrl);
  return win;
}
