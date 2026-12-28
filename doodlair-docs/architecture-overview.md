# Doodlair Architecture Overview

## Layering & Boundaries (ADR-007)

```text
app (App composition root)
 ├── features (Workspace, Camera, Calibration, Recovery, Settings dialogs)
 ├── ui (Design tokens, layout CSS, SVG icons, ModalDialog, DesktopBridge client)
 ├── rendering (Canvas2DRenderer, strokeRasterizer, offscreenExportRenderer)
 ├── vision (CameraService, LatestFrameScheduler, MediaPipeWorkerAdapter, ReplayAdapter)
 ├── application (ApplicationController, InputRouter, ViewportTransform, ShortcutDispatcher)
 ├── domain (Documents, Strokes, HistoryStack, GestureStateMachine, Calibration)
 └── shared (Zod schemas, limits, IPC envelopes, DesktopBridge interface)
```

## Process Isolation (`doodlair-electron`)

- **Main process** owns native open/save/export dialogs, atomic filesystem operations, recovery draft rotation, preferences fallback, permission checks, and `doodlair://app` asset serving.
- **Preload** exposes only explicit typed `window.doodlair` methods via `contextBridge`.
- **Renderer** runs inside a sandboxed Chromium process with strict CSP and communicates with main solely through origin-verified IPC channels.
