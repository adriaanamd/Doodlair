import { describe, expect, it } from 'vitest';
import { ApplicationController } from '../../../src/application/commands/applicationController.js';

describe('application ApplicationController', () => {
  it('handles mouse/pen stroke lifecycle, brush styles, undo/redo, and clear', () => {
    const controller = new ApplicationController();
    expect(controller.getSnapshot().session.dirty).toBe(false);

    controller.setColor('#22d3ee');
    controller.setBrushSize(14);
    controller.setOpacity(0.75);

    expect(
      controller.handlePointerDown({
        source: 'pen',
        canvasPoint: { x: 100, y: 100 },
        pressure: 0.6,
        timestampMs: 10,
      }),
    ).toBe(true);
    expect(
      controller.handlePointerMove({
        source: 'pen',
        canvasPoint: { x: 140, y: 120 },
        pressure: 0.8,
        timestampMs: 26,
      }),
    ).toBe(true);
    expect(controller.handlePointerUp('pen')).toBe(true);

    let snap = controller.getSnapshot();
    expect(snap.session.dirty).toBe(true);
    expect(snap.session.document.operations).toHaveLength(1);
    const op = snap.session.document.operations[0];
    expect(op?.kind).toBe('stroke');
    if (op?.kind === 'stroke') {
      expect(op.style).toEqual({ color: '#22d3ee', size: 14, opacity: 0.75 });
      expect(op.points[0]?.pressure).toBe(0.6);
    }

    expect(controller.undo()).toBe(true);
    expect(controller.getSnapshot().session.document.operations).toHaveLength(0);
    expect(controller.redo()).toBe(true);
    expect(controller.getSnapshot().session.document.operations).toHaveLength(1);

    controller.clearCanvas();
    expect(controller.getSnapshot().session.document.operations).toHaveLength(2);
    controller.undo();
    expect(controller.getSnapshot().session.document.operations).toHaveLength(1);

    controller.markSaved('tok-1', 'sketch.doodlair', '2026-12-28T03:00:00.000Z');
    snap = controller.getSnapshot();
    expect(snap.session.dirty).toBe(false);
    expect(snap.session.fileToken).toBe('tok-1');
  });

  it('commits active stroke cleanly when modal suspension interrupts drawing', () => {
    const controller = new ApplicationController();
    controller.handlePointerDown({
      source: 'mouse',
      canvasPoint: { x: 10, y: 10 },
      timestampMs: 1,
    });
    controller.handlePointerMove({
      source: 'mouse',
      canvasPoint: { x: 50, y: 50 },
      timestampMs: 20,
    });
    controller.setModalSuspended(true);
    expect(controller.getSnapshot().activeStroke).toBeNull();
    expect(controller.getSnapshot().session.document.operations).toHaveLength(1);
  });
});
