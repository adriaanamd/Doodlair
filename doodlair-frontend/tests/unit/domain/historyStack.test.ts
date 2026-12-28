import { describe, expect, it } from 'vitest';
import { createNewDocument } from '../../../src/domain/documents/documentModel.js';
import {
  AddStrokeCommand,
  ClearCanvasCommand,
  HistoryStack,
} from '../../../src/domain/history/historyStack.js';

describe('domain command history stack', () => {
  it('supports execute, undo, redo, and clears redo on divergent edit', () => {
    let doc = createNewDocument({ width: 800, height: 600 });
    const history = new HistoryStack(50);

    const strokeA = new AddStrokeCommand({
      id: 'op-a',
      kind: 'stroke',
      tool: 'brush',
      style: { color: '#111111', size: 6, opacity: 1 },
      points: [{ x: 1, y: 1 }, { x: 10, y: 10 }],
    });
    const strokeB = new AddStrokeCommand({
      id: 'op-b',
      kind: 'stroke',
      tool: 'eraser',
      style: { color: '#000000', size: 20, opacity: 1 },
      points: [{ x: 5, y: 5 }, { x: 12, y: 12 }],
    });
    const strokeC = new AddStrokeCommand({
      id: 'op-c',
      kind: 'stroke',
      tool: 'brush',
      style: { color: '#22d3ee', size: 4, opacity: 1 },
      points: [{ x: 30, y: 30 }, { x: 40, y: 40 }],
    });

    doc = history.execute(doc, strokeA);
    doc = history.execute(doc, strokeB);
    expect(doc.operations.map((o) => o.id)).toEqual(['op-a', 'op-b']);
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);

    const undo1 = history.undo(doc);
    doc = undo1.document;
    expect(doc.operations.map((o) => o.id)).toEqual(['op-a']);
    expect(history.canRedo()).toBe(true);

    const redo1 = history.redo(doc);
    doc = redo1.document;
    expect(doc.operations.map((o) => o.id)).toEqual(['op-a', 'op-b']);

    // Undo once then execute divergent edit -> redo branch must clear
    doc = history.undo(doc).document;
    doc = history.execute(doc, strokeC);
    expect(history.canRedo()).toBe(false);
    expect(doc.operations.map((o) => o.id)).toEqual(['op-a', 'op-c']);
  });

  it('supports atomic clear-canvas command and restores previous operations on undo', () => {
    let doc = createNewDocument({ width: 800, height: 600 });
    const history = new HistoryStack();
    doc = history.execute(
      doc,
      new AddStrokeCommand({
        id: 'op-1',
        kind: 'stroke',
        tool: 'brush',
        style: { color: '#000000', size: 8, opacity: 1 },
        points: [{ x: 0, y: 0 }, { x: 50, y: 50 }],
      }),
    );
    doc = history.execute(doc, new ClearCanvasCommand('clear-1'));
    expect(doc.operations.map((o) => o.kind)).toEqual(['stroke', 'clear']);

    doc = history.undo(doc).document;
    expect(doc.operations.map((o) => o.kind)).toEqual(['stroke']);
  });

  it('caps history entries at configured limit', () => {
    let doc = createNewDocument({ width: 800, height: 600 });
    const history = new HistoryStack(3);
    for (let i = 0; i < 5; i++) {
      doc = history.execute(
        doc,
        new AddStrokeCommand({
          id: `op-${i}`,
          kind: 'stroke',
          tool: 'brush',
          style: { color: '#000000', size: 4, opacity: 1 },
          points: [{ x: i, y: i }, { x: i + 5, y: i + 5 }],
        }),
      );
    }
    expect(history.getCounts().undoCount).toBe(3);
  });
});
