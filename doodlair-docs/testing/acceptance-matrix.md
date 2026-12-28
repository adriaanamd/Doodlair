# Acceptance Traceability Matrix (PRD §10.3)

| Test ID | PRD Requirements | Verification Implementation |
|---|---|---|
| AT-01 | FR-001 – FR-004 | `doodlair-frontend/tests/unit/domain/documentModel.test.ts`, `doodlair-electron/tests/unit/projectStorage.test.ts`, `doodlair-frontend/tests/e2e/workspaceAndDrawing.spec.ts`, `themeAndVisual.spec.ts` |
| AT-02 | FR-005 – FR-007, FR-022 | `doodlair-frontend/tests/unit/vision/cameraService.test.ts`, `tests/unit/ui/cameraAndCalibration.test.tsx` |
| AT-03 | FR-008 – FR-011 | `tests/unit/domain/gestureStateMachine.test.ts`, `tests/integration/airDrawingIntegration.test.ts`, `tests/e2e/airReplayDrawing.spec.ts` |
| AT-04 | FR-012 – FR-017 | `tests/unit/domain/historyStack.test.ts`, `tests/unit/application/applicationController.test.ts`, `tests/e2e/workspaceAndDrawing.spec.ts` |
| AT-05 | FR-018 | `tests/integration/renderingExport.test.ts`, `doodlair-electron/tests/unit/pngExportService.test.ts`, `tests/e2e/exportAndRecovery.spec.ts` |
| AT-06 | FR-019 – FR-020 | `doodlair-electron/tests/unit/recoveryStorage.test.ts`, `tests/e2e/exportAndRecovery.spec.ts`, `doodlair-electron/tests/e2e/electronRecoveryAndDirty.spec.ts` |
| AT-07 | FR-021 | `scripts/verify-offline.mjs`, `doodlair-electron/tests/e2e/electronDesktop.spec.ts` |
| AT-08 | FR-023 | `tests/unit/shared/preferences.test.ts`, `doodlair-electron/tests/unit/preferencesStorage.test.ts`, `tests/e2e/settingsAndKeyboard.spec.ts` |
| AT-09 | NFR-01 – NFR-06 | `tests/unit/domain/pipelineBenchmark.test.ts`, `doodlair-docs/testing/benchmark-template.md` |
| AT-10 | NFR-08 – NFR-09 | `doodlair-docs/testing/manual-device-protocol.md` |
| AT-11 | NFR-11, NFR-13 | `tests/unit/ui/appAccessibility.test.tsx`, `tests/e2e/settingsAndKeyboard.spec.ts` |
| AT-12 | Security / Threat Model | `doodlair-electron/tests/unit/securityPolicy.test.ts`, `capabilityTokens.test.ts`, `ipcHandlers.test.ts`, `errorMappingAndPermissions.test.ts`, `electronDesktop.spec.ts` |
