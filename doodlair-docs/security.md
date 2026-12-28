# Doodlair Security & Trust Boundary Architecture

This document summarizes the implemented security boundaries in `doodlair-electron` (see PRD §8 and ADR-006):

1. **Sandboxed Renderer:** `BrowserWindow` enforces `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, and `webSecurity: true`.
2. **Constrained Preload Bridge:** `src/preload/index.ts` exposes only typed functions on `window.doodlair` via `contextBridge`. Generic `ipcRenderer.send/invoke`, `fs`, and `child_process` are never exposed.
3. **IPC Sender & Payload Validation:** Every IPC channel checks `event.senderFrame.url` against the trusted app origin (`doodlair://app` in production) and validates payloads via Zod + byte bounds.
4. **Scoped File Capability Tokens:** Renderer save operations use session-scoped `fcap-<uuid>` tokens minted by main-process native dialogs, preventing arbitrary path writes or path traversal.
5. **Camera-Only Permission Policy:** `setPermissionRequestHandler` and `setPermissionCheckHandler` allow `media` (video only) exclusively from trusted origins and deny audio/microphone, geolocation, notifications, and all unrelated permissions.
6. **Offline Strict CSP & Custom Protocol:** Production builds serve static assets via `doodlair://app/` with `object-src 'none'`, `frame-ancestors 'none'`, `connect-src 'self'`, and `'wasm-unsafe-eval'` for local MediaPipe WASM. External navigations and popups are blocked.
