# ADR-007: State Management and Domain Isolation

- **Status:** Accepted (Baseline v0.1.0)
- **Date:** 2026-12-28
- **PRD Reference:** §6.2–6.4, §13

## Context

Core document, history, and gesture logic must remain independent of Electron, React, and MediaPipe so it can be verified quickly in pure Node unit tests and refactored cleanly for v1 layers/tools.

## Decision

1. Enforce strict unidirectional layer boundaries:
   - `shared` → zero internal dependencies
   - `domain` → depends only on `shared`
   - `application` → depends on `domain` and `shared`
   - `rendering` → depends on `domain`, `application`, `shared`
   - `vision` → depends on `domain/gestures`, `shared`
   - `ui` / `features` → depends on `application`, `rendering`, `vision`, `shared`
2. Use a headless `ApplicationController` class managing document/history/tool/input-routing state, bridged to React via a lightweight Zustand store / subscription adapter.
3. Enforce boundaries automatically via an automated dependency-check script in `scripts/check-boundaries.mjs` run during CI.

## Consequences

- Pure domain and gesture suites execute in milliseconds without DOM, Electron, or GPU dependencies.
- Prevents architectural drift as UI features grow.
