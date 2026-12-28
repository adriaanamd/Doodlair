# Baseline Verification Report (v0.1.0 MVP)

This report records the observed automated checks run against the Doodlair workspace on Windows x64 (Node `v24.22.1`, Electron `45.8.2`, Playwright `1.66.1`, Vitest `5.1.2`).

## Automated Suites

- **Static & Architecture Checks:**
  - `npm run typecheck`: passed across `doodlair-frontend` and `doodlair-electron` (`tsc --noEmit`).
  - `npm run lint`: passed (`eslint .`, zero errors).
  - `npm run check:boundaries`: passed (`ADR-007` unidirectional layer isolation verified).
  - `npm run check:offline`: passed (`hand_landmarker.task` `7,819,105` bytes, `63` bundled assets, zero remote HTTP/HTTPS URLs in `dist/index.html`).
- **Unit & Integration Suites (`Vitest`):**
  - `doodlair-frontend`: `33` test files, `73` tests passed.
  - `doodlair-electron`: `9` test files, `15` tests passed.
- **Playwright E2E Suites:**
  - Web E2E (`doodlair-frontend`): `5` specs passed (`workspaceAndDrawing`, `airReplayDrawing`, `exportAndRecovery`, `settingsAndKeyboard`, `themeAndVisual`).
  - Electron Desktop E2E (`doodlair-electron`): `2` specs passed (`electronDesktop`, `electronRecoveryAndDirty`).

## Remaining Manual Hardware Gates

Physical-device camera testing (`AT-10`, `NFR-08`, `NFR-09`) and target-hardware soak/memory profiling (`NFR-01`–`NFR-06`) require physical webcam hardware and are documented in [manual-device-protocol.md](manual-device-protocol.md) and [benchmark-template.md](benchmark-template.md).
