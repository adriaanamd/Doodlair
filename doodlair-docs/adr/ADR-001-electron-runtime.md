# ADR-001: Electron Runtime and Windows x64 Baseline

- **Status:** Accepted (Baseline v0.1.0)
- **Date:** 2026-12-28
- **PRD Reference:** §1.3, §6.4, §9.1, §13

## Context

Doodlair requires a consistent Chromium runtime supporting `getUserMedia`, WebAssembly + Web Workers for local hand-landmark inference, hardware-accelerated Canvas 2D, native file dialogs, and atomic local-disk persistence with zero cloud dependency.

## Decision

1. Use **Electron** (Chromium + Node.js) as the desktop shell in `doodlair-electron/`, paired with a React + TypeScript + Vite renderer in `doodlair-frontend/`.
2. Target **Windows x64** (`Windows 10 / 11 x64`) as the initial distribution platform via NSIS (`electron-builder`).
3. Enforce process isolation: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, and an explicit `contextBridge` preload API.

## Consequences

- Consistent webcam, WASM, and Canvas 2D behavior across Windows systems without browser-tab permission quirks.
- Packaging must bundle all renderer assets, MediaPipe WASM files, and the hand-landmarker `.task` model locally so the app works completely offline.
- Requires dedicated IPC validation, CSP enforcement, and camera-permission gating in the main process.
