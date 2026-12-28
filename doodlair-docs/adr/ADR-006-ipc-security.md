# ADR-006: IPC Security Contract and Capability Tokens

- **Status:** Accepted (Baseline v0.1.0)
- **Date:** 2026-12-28
- **PRD Reference:** §8.1–8.3, §13

## Context

A compromised renderer must never gain arbitrary filesystem access, path traversal, or unrestricted IPC capabilities.

## Decision

1. Expose a narrow typed `window.doodlair` API via `contextBridge` covering only: `project:open`, `project:save`, `project:saveAs`, `export:save`, `recovery:list`, `recovery:saveDraft`, `recovery:restore`, `recovery:dismiss`, `preferences:get`, `preferences:update`, `app:version`.
2. Validate `event.senderFrame` origin on every IPC handler (`doodlair://` in production, exact Vite dev origin in dev).
3. Replace raw filesystem paths in renderer save flows with **session-scoped opaque capability tokens** (`fileToken`) minted by the main process when the user selects a file via native open/save dialogs. The renderer only receives display filenames and tokens, never arbitrary path write capability.
4. Enforce payload byte limits and Zod schema validation on every IPC channel before touching disk.

## Consequences

- Even if renderer code were compromised, it cannot overwrite arbitrary paths on the user's filesystem.
- All file operations are auditable and strictly typed end-to-end.
