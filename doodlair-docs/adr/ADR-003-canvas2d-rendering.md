# ADR-003: Canvas 2D Retained Operation Rendering Strategy

- **Status:** Accepted (Baseline v0.1.0)
- **Date:** 2026-12-28
- **PRD Reference:** §1.3, §7.1, §7.2, §7.6, §13

## Context

The MVP needs responsive 60 FPS drawing, explicit eraser compositing (erasing document artwork rather than painting background color), DPR-aware crispness, zoom/pan without mutating coordinates, and clean PNG exports free of cursors or UI overlays.

## Decision

1. Maintain a **retained operation model** in the domain (`StrokeOperation[]` in logical project coordinates).
2. Render committed operations onto a dedicated offscreen/backing artwork canvas using `CanvasRenderingContext2D`:
   - `brush` strokes draw with `globalCompositeOperation = 'source-over'` and `globalAlpha = style.opacity`.
   - `eraser` strokes draw with `globalCompositeOperation = 'destination-out'` on the artwork layer, preserving document transparency or compositing cleanly over the canvas background color.
3. Composite the artwork buffer, canvas background, transient in-progress stroke preview, and tracked cursor/bounds overlays in distinct passes on the display canvas.
4. Export PNGs using a dedicated `OffscreenExportRenderer` that renders only the background (if opaque) and committed operations at exact project or scaled dimensions—never including cursor or camera overlays.

## Consequences

- Clean separation between transient preview, committed artwork, and UI overlays.
- Undo/redo and zoom/pan remain deterministic and exact across any DPI.
- WebGL acceleration is deferred until profiled bottlenecks justify the added complexity.
