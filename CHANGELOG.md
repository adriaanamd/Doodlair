# Changelog

All notable changes to Doodlair are documented in this file.

## [0.1.0] - 2026-12-28 (MVP Baseline)

### Added

- **Desktop Shell & Security (`doodlair-electron`)**
  - Sandboxed Electron renderer (`contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`) with typed `contextBridge` API (`window.doodlair`).
  - Privileged offline `doodlair://app/` protocol serving bundled frontend, fonts, WASM runtime, and `hand_landmarker.task` with zero runtime network requests.
  - Strict Content-Security-Policy, camera-only permission policy, origin-guarded IPC channels, and session-scoped `fcap-*` file capability tokens.
  - Atomic temporary-file writes with Windows-safe rename retry, `.doodlair` v1 schema validation, corrupt-tolerant preferences recovery, and bounded autosave recovery snapshots.
  - Windows x64 NSIS packaging configuration (`electron-builder.yml`).

- **Core Domain & Gesture Engine (`doodlair-frontend/src/domain`)**
  - Pure TypeScript document model (`formatVersion: 1`), `StrokeBuilder`, bounded `HistoryStack` (`AddStrokeCommand`, `ClearCanvasCommand`), and recent-projects metadata.
  - Scale-normalized thumb-index pinch detection, time-aware EMA pointer filter, calibration sample solver, and deterministic `GestureStateMachine` with hysteresis, confirmation arming, neutral reacquisition guard, and multi-hand ambiguity pause.

- **Vision, Application & Canvas 2D Rendering**
  - Bounded `LatestFrameScheduler` (capacity 1), `CameraService` with explicit opt-in and clean track teardown, `MediaPipeWorkerAdapter` + `handLandmarker.worker.ts`, and `DeterministicReplayVisionAdapter`.
  - Single-writer `InputRouter`, `ViewportTransform`, `ApplicationController`, `ShortcutDispatcher`, `Canvas2DRenderer` (with `destination-out` eraser compositing), and `OffscreenExportRenderer` for exact PNG exports.

- **Studio UI, QA & CI**
  - Graphite and Light theme workspace (`TopMenuBar`, `LeftToolShelf`, `CanvasViewport`, `ToolPropertiesPanel`, `GestureControlsPanel`, `BottomStatusBar`) plus Welcome, New Canvas, Dirty Prompt, Camera Setup, Calibration Wizard, Export PNG, Recovery, Settings, Opt-in Diagnostics, and About dialogs.
  - Unit, integration, React component, Playwright Web E2E, Playwright Electron Desktop E2E suites, and GitHub Actions CI/CD workflows.
