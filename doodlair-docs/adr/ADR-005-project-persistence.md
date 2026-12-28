# ADR-005: Native Project Format and Atomic Save Protocol

- **Status:** Accepted (Baseline v0.1.0)
- **Date:** 2026-12-28
- **PRD Reference:** §7.3, §7.5, §13

## Context

Projects must reopen losslessly, validate untrusted files safely, protect against crashes or disk failures during save, and support non-destructive autosave recovery.

## Decision

1. Use `.doodlair` JSON documents with `formatVersion: 1`, `documentId`, `title`, `canvas: { width, height, background }`, `operations`, and `metadata: { createdAt, modifiedAt }`.
2. Validate all loaded and saved payloads with Zod schemas enforcing bounded dimensions (`1..4096`, max `16_000_000` pixels), operation limits, max `1_000_000` stroke points, and `50 MB` file cap. Reject unknown future `formatVersion` values explicitly.
3. Write files atomically via a temporary sibling file (`<target>.tmp-<uuid>`), `fsync`/flush, and Windows-safe atomic replacement (`rename` with safe fallback/backup preservation if needed), ensuring an interrupted write never corrupts the previous valid `.doodlair` file.
4. Store autosave recovery drafts in Electron `userData/recovery/` with bounded retention (max 5 drafts per document/total cap of 20), separate from manual save targets.

## Consequences

- Original user files remain untouched until a complete validated write succeeds.
- Restoring an autosave draft opens an unsaved recovery workspace without silently overwriting the original file.
