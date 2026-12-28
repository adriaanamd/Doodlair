import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const repoRoot = path.resolve(root, '..');

// Build Electron main & preload first
await import('./build.mjs');

const viteProc = spawn('npm', ['--workspace=doodlair-frontend', 'run', 'dev'], {
  cwd: repoRoot,
  stdio: 'inherit',
  shell: true,
});

// Give Vite a moment to bind localhost:5173
await new Promise((r) => setTimeout(r, 2500));

const electronProc = spawn('npx', ['electron', path.join(root, 'dist-electron', 'main.cjs')], {
  cwd: root,
  stdio: 'inherit',
  shell: true,
  env: {
    ...process.env,
    DOODLAIR_DEV_URL: 'http://localhost:5173',
  },
});

electronProc.on('exit', (code) => {
  viteProc.kill();
  process.exit(code ?? 0);
});
