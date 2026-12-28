# Doodlair

> Draw in the air. Create without limits.

Doodlair is a standalone, offline-first Windows desktop digital painting studio built with **Electron**, **React**, **TypeScript**, **Vite**, and **MediaPipe Hand Landmarker**. It converts webcam hand gestures into intentional drawing commands while maintaining complete mouse, touch, and pen parity.

## Key Principles

- **Offline-first & private:** Webcam frames, hand-landmark inference, documents, recovery drafts, and PNG exports stay entirely on the local device. Zero telemetry, zero accounts, zero runtime network fetches.
- **Intentional air drawing:** Normalized palm-scale pinch detection with dual-threshold hysteresis, confirmation arming, neutral reacquisition guards, and tracking-loss stroke termination prevent accidental marks.
- **Full conventional fallback:** Every MVP workflow is accessible with mouse, pen, or keyboard—even with the webcam disabled or absent.
- **Atomic persistence & recovery:** `.doodlair` projects use validated JSON (`formatVersion: 1`), atomic sibling-file replacement, and bounded autosave drafts.

## Repository Layout

```text
Doodlair/
├── doodlair-docs/          # PRD, ADRs (ADR-001..008), QA protocols, release checklists
├── doodlair-frontend/      # React + TypeScript + Vite UI, domain, rendering, vision worker
├── doodlair-electron/      # Electron main process, preload contextBridge, IPC, storage, packaging
├── scripts/                # Dependency boundary checker, MediaPipe asset bundler, offline verifier
└── .github/workflows/      # PR validation, nightly quality, and Windows release packaging
```

## Development Quick Start

```bash
npm install
npm run assets:sync
npm run typecheck
npm run lint
npm run check:boundaries
npm run test:unit
npm run build
```

Run the desktop app in development:

```bash
npm run dev:electron
```

Run Playwright E2E and Electron desktop suites:

```bash
npm run test:e2e
npm run test:e2e:electron
```

Build Windows x64 NSIS installer:

```bash
npm run package:win
```

## Documentation

- [Product Requirements Document](doodlair-docs/Doodlair_PRD.md)
- [Architecture Decision Records](doodlair-docs/adr/)
