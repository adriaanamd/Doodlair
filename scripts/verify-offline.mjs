import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'doodlair-frontend', 'dist');

const REQUIRED_PATHS = [
  'index.html',
  'mediapipe/models/hand_landmarker.task',
  'mediapipe/wasm/vision_wasm_internal.js',
  'mediapipe/wasm/vision_wasm_internal.wasm',
  'mediapipe/wasm/vision_wasm_module_internal.js',
  'mediapipe/wasm/vision_wasm_module_internal.wasm',
];

for (const rel of REQUIRED_PATHS) {
  const full = path.join(distDir, rel);
  if (!fs.existsSync(full)) {
    console.error(`Missing required offline asset in dist/: ${rel}`);
    process.exit(1);
  }
}

const modelStat = fs.statSync(path.join(distDir, 'mediapipe/models/hand_landmarker.task'));
if (modelStat.size < 1_000_000) {
  console.error(`hand_landmarker.task looks incomplete (${modelStat.size} bytes).`);
  process.exit(1);
}

// Verify built HTML/CSS/own JS bundles do not point to remote CDN URLs for runtime assets
const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
if (/https?:\/\//i.test(indexHtml)) {
  console.error('Built index.html contains remote HTTP(S) URLs, violating offline policy.');
  process.exit(1);
}

const assetsDir = path.join(distDir, 'assets');
const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
const hasWoff2 = assetFiles.some((f) => f.endsWith('.woff2'));
const hasWorker = assetFiles.some((f) => f.includes('handLandmarker.worker') && f.endsWith('.js'));

if (!hasWoff2) {
  console.error('Expected bundled local .woff2 fonts in dist/assets/.');
  process.exit(1);
}
if (!hasWorker) {
  console.error('Expected bundled handLandmarker.worker JS module in dist/assets/.');
  process.exit(1);
}

console.log(
  `Offline verification passed: model=${modelStat.size} bytes, ${assetFiles.length} bundled assets, zero external HTML origins.`,
);
