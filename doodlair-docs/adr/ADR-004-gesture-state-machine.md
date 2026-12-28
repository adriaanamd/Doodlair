# ADR-004: Deterministic Temporal Gesture State Machine

- **Status:** Accepted (Baseline v0.1.0)
- **Date:** 2026-12-28
- **PRD Reference:** §5.2–5.6, §13

## Context

Raw webcam landmarks contain jitter, transient false positives, and tracking gaps. Direct threshold checks on raw pinch distance cause accidental strokes and broken lines.

## Decision

1. Normalize thumb-tip (`4`) to index-tip (`8`) Euclidean distance by palm scale (`wrist (0)` to `middle_mcp (9)` distance, bounded with a safe floor).
2. Implement a deterministic finite-state machine (`Disabled` → `Initializing` → `Searching` → `Hover` → `Arming` → `Drawing` → `Lost` / `Error`) driven by explicit monotonic timestamps.
3. Enforce dual-threshold **hysteresis** (`engageThreshold < releaseThreshold`) plus a configurable confirmation window (`armingDurationMs`) before entering `Drawing`.
4. Require a neutral/released baseline after `Searching` or `Lost` reacquisition before `Arming` can begin, preventing connecting strokes across tracking gaps.
5. Smooth pointer motion using a **time-aware exponential moving average** filter reset on reacquisition.

## Consequences

- Explainable, fully unit-testable gesture transitions using synthetic and recorded landmark fixtures.
- Zero reliance on physical webcams for regression coverage, while remaining calibrated for real-device tuning.
