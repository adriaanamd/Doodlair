# ADR-002: Offline MediaPipe Execution and Local Asset Strategy

- **Status:** Accepted (Baseline v0.1.0)
- **Date:** 2026-12-28
- **PRD Reference:** §1.3, §5.1, §8.2, §13

## Context

Doodlair must run hand-landmark detection completely offline without fetching models or WASM binaries from remote CDNs at runtime. Inference must also avoid blocking the UI/drawing thread.

## Decision

1. Bundle `@mediapipe/tasks-vision` WASM runtime files (`vision_wasm_internal.js`, `vision_wasm_internal.wasm`, and SIMD/nosimd variants) and the `hand_landmarker.task` float16 model directly under `doodlair-frontend/public/mediapipe/`.
2. Load packaged renderer assets in Electron over a custom privileged scheme (`doodlair://app/`) registered with `standard: true, secure: true, supportFetchAPI: true, corsEnabled: true` so WebAssembly streaming/fetch and module workers work offline without loosening CSP to `file://` wildcards.
3. Isolate inference behind a `VisionTrackerAdapter` interface and a bounded **latest-frame queue (capacity 1)** so stale webcam frames are dropped rather than accumulating latency.
4. Provide `DeterministicReplayVisionAdapter` implementing the exact same interface for headless CI, unit/integration testing, and Playwright E2E verification.

## Consequences

- Zero runtime network requests; air-gapped execution works identically to connected execution.
- Inference timing is decoupled from canvas presentation; session-generation tokens discard stale worker outputs after camera disable/restart.
