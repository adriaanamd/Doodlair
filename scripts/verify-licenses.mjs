import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const lockPath = path.join(rootDir, 'package-lock.json');

if (!fs.existsSync(lockPath)) {
  console.error('package-lock.json is required for reproducible dependency audit.');
  process.exit(1);
}

const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
const packages = lock.packages ?? {};
const summary = new Map();

for (const [pkgPath, meta] of Object.entries(packages)) {
  if (!pkgPath) continue;
  const license = typeof meta.license === 'string' ? meta.license : 'UNKNOWN';
  summary.set(license, (summary.get(license) ?? 0) + 1);
}

console.log('Dependency license distribution:', Object.fromEntries(summary.entries()));
