import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { registerIpcHandlers } from './ipc/registerHandlers.js';
import {
  DOODLAIR_ORIGIN,
  registerDoodlairProtocol,
  registerPrivilegedSchemes,
} from './lifecycle/protocol.js';
import { createMainWindow } from './lifecycle/windowFactory.js';
import { configureSessionSecurity } from './permissions/permissionPolicy.js';

registerPrivilegedSchemes();

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

const isDev = Boolean(process.env['DOODLAIR_DEV_URL']);
const devUrl = process.env['DOODLAIR_DEV_URL'] || 'http://localhost:5173';

function resolveFrontendDistDir(): string {
  const candidates = [
    path.resolve(__dirname, '../../doodlair-frontend/dist'),
    path.resolve(__dirname, '../renderer'),
    path.resolve(process.resourcesPath, 'renderer'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) {
      return candidate;
    }
  }
  return candidates[0]!;
}

let mainWindow: BrowserWindow | null = null;

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  const distDir = resolveFrontendDistDir();
  const allowedOrigins = isDev ? [new URL(devUrl).origin, DOODLAIR_ORIGIN] : [DOODLAIR_ORIGIN];
  const startUrl = isDev ? devUrl : `${DOODLAIR_ORIGIN}/index.html`;

  if (!isDev) {
    registerDoodlairProtocol(distDir);
  }

  const preloadPath = path.resolve(__dirname, 'preload.cjs');
  configureSessionSecurity(
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('electron').session.defaultSession,
    { isDev, allowedOrigins },
  );

  const hasOfflineModel = fs.existsSync(
    path.join(distDir, 'mediapipe', 'models', 'hand_landmarker.task'),
  );

  registerIpcHandlers({
    getWindow: () => mainWindow,
    allowedOrigins,
    userDataDir: app.getPath('userData'),
    appVersion: app.getVersion(),
    offlineReady: isDev || hasOfflineModel,
  });

  mainWindow = createMainWindow({
    preloadPath,
    startUrl,
    allowedOrigins,
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow({ preloadPath, startUrl, allowedOrigins });
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
