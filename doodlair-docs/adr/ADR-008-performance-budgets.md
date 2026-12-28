# ADR-008: Performance Budgets and Hardware Baseline

- **Status:** Accepted (Baseline v0.1.0)
- **Date:** 2026-12-28
- **PRD Reference:** §9, §9.1, §13

## Context

Real-time webcam inference and 60 FPS canvas drawing compete for CPU and memory on modest Windows machines.

## Decision

1. Adopt PRD baseline targets for measurement and tuning:
   - Canvas drawing: target 60 FPS for 1080p workspace strokes
   - Hand tracking: target 30 processed FPS at 640×480 camera input, with adaptive lower-rate throttling if worker latency exceeds frame budget
   - Gesture-to-stroke p95 latency: ≤100 ms from timestamped frame to visible preview update
   - Cold startup: ≤5 s to interactive canvas
   - Process-tree memory budget: ≤500 MB aspirational target
2. Enforce structural bounds: max `4096×4096` canvas (`16,000,000` pixels), max `1,000,000` stroke points per document, max `100` undo history entries, max `50 MB` project file size, and bounded `1`-frame pending vision queue.
3. Include an opt-in Diagnostics panel reporting real measured FPS, worker inference ms, dropped frames, and tracking state without recording camera frames.

## Consequences

- Unbounded queues or unbounded document allocations cannot crash the renderer.
- Performance benchmarks are tracked empirically in `tests/performance/` rather than assumed.
