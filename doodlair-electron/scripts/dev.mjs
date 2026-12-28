import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const repoRoot = path.resolve(root, '..');
const frontendDir = path.join(repoRoot, 'doodlair-frontend');
const viteBin = path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const electronExe = require('electron');

// Build Electron main & preload first
await import('./build.mjs');

const viteProc = spawn(process.execPath, [viteBin, '--port', '5173', '--strictPort'], {
  cwd: frontendDir,
  stdio: 'inherit',
  shell: false,
});

async function waitForDevServer(url, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not listening yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for Vite dev server at ${url}`);
}

await waitForDevServer('http://localhost:5173');

const electronProc = spawn(electronExe, [path.join(root, 'dist-electron', 'main.cjs')], {
  cwd: root,
  stdio: 'inherit',
  shell: false,
  env: {
    ...process.env,
    DOODLAIR_DEV_URL: 'http://localhost:5173',
  },
});

const shutdown = (code = 0) => {
  if (!viteProc.killed) viteProc.kill();
  if (!electronProc.killed) electronProc.kill();
  process.exit(code);
};

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

electronProc.on('exit', (code) => {
  if (!viteProc.killed) viteProc.kill();
  process.exit(code ?? 0);
});
