import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';

const rootDir = process.cwd();
const wasmSrcDir = path.join(rootDir, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const publicMediapipeDir = path.join(rootDir, 'doodlair-frontend', 'public', 'mediapipe');
const wasmDestDir = path.join(publicMediapipeDir, 'wasm');
const modelsDestDir = path.join(publicMediapipeDir, 'models');
const modelPath = path.join(modelsDestDir, 'hand_landmarker.task');

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

function copyWasmFiles() {
  if (!fs.existsSync(wasmSrcDir)) {
    throw new Error(`MediaPipe WASM source directory not found: ${wasmSrcDir}`);
  }
  fs.mkdirSync(wasmDestDir, { recursive: true });
  const files = fs.readdirSync(wasmSrcDir);
  for (const file of files) {
    if (file.startsWith('vision_wasm_')) {
      fs.copyFileSync(path.join(wasmSrcDir, file), path.join(wasmDestDir, file));
    }
  }
  console.log(`Synced MediaPipe WASM files to ${wasmDestDir}`);
}

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const tmpPath = `${destPath}.tmp`;
    const file = fs.createWriteStream(tmpPath);
    https
      .get(url, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          file.close();
          fs.rmSync(tmpPath, { force: true });
          downloadFile(res.headers.location, destPath).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          file.close();
          fs.rmSync(tmpPath, { force: true });
          reject(new Error(`Failed to download model (${res.statusCode}) from ${url}`));
          return;
        }
        res.pipe(file);
        file.on('finish', () => {
          file.close(() => {
            fs.renameSync(tmpPath, destPath);
            resolve();
          });
        });
      })
      .on('error', (err) => {
        file.close();
        fs.rmSync(tmpPath, { force: true });
        reject(err);
      });
  });
}

async function ensureHandLandmarkerModel() {
  fs.mkdirSync(modelsDestDir, { recursive: true });
  if (fs.existsSync(modelPath)) {
    const stat = fs.statSync(modelPath);
    if (stat.size > 1_000_000) {
      console.log(`MediaPipe hand_landmarker.task already present (${stat.size} bytes).`);
      return;
    }
  }
  console.log(`Downloading MediaPipe hand_landmarker.task from ${MODEL_URL}...`);
  await downloadFile(MODEL_URL, modelPath);
  const stat = fs.statSync(modelPath);
  if (stat.size < 1_000_000) {
    throw new Error(`Downloaded model seems unexpectedly small (${stat.size} bytes).`);
  }
  console.log(`Saved hand_landmarker.task (${stat.size} bytes) to ${modelPath}`);
}

copyWasmFiles();
await ensureHandLandmarkerModel();
