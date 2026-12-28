import { describe, expect, it } from 'vitest';
import {
  appendOperation,
  createDocumentSession,
  createNewDocument,
  deserializeDocument,
  removeOperationById,
  renameDocument,
  serializeDocument,
} from '../../../src/domain/documents/documentModel.js';

describe('domain document model', () => {
  it('creates valid documents and rejects invalid dimensions', () => {
    const doc = createNewDocument({
      documentId: 'doc-1',
      title: '  My Air Sketch  ',
      width: 1920,
      height: 1080,
      background: '#ffffff',
      nowIso: '2026-12-28T01:00:00.000Z',
    });
    expect(doc.formatVersion).toBe(1);
    expect(doc.title).toBe('My Air Sketch');
    expect(doc.operations).toEqual([]);

    expect(() =>
      createNewDocument({ width: 10, height: 100 }),
    ).toThrow();
    expect(() =>
      createNewDocument({ width: 4096, height: 4096 }),
    ).toThrow();
  });

  it('appends, removes, renames, and serializes documents cleanly', () => {
    const doc = createNewDocument({ width: 800, height: 600 });
    const session = createDocumentSession(doc);
    expect(session.dirty).toBe(false);

    const updated = appendOperation(doc, {
      id: 'stroke-1',
      kind: 'stroke',
      tool: 'brush',
      style: { color: '#002fa7', size: 10, opacity: 1 },
      points: [{ x: 10, y: 10 }, { x: 20, y: 20 }],
    });
    expect(updated.operations).toHaveLength(1);

    const renamed = renameDocument(updated, 'Renamed Canvas');
    expect(renamed.title).toBe('Renamed Canvas');
    expect(() => renameDocument(renamed, '   ')).toThrow();

    const json = serializeDocument(renamed);
    const roundTripped = deserializeDocument(json);
    expect(roundTripped).toEqual(renamed);

    const removed = removeOperationById(roundTripped, 'stroke-1');
    expect(removed.operations).toHaveLength(0);
  });

  it('rejects malformed JSON and unsupported future formatVersion', () => {
    expect(() => deserializeDocument('{not-json')).toThrow(/not valid JSON/i);
    const doc = createNewDocument({ width: 800, height: 600 });
    const futureJson = JSON.stringify({ ...doc, formatVersion: 42 });
    expect(() => deserializeDocument(futureJson)).toThrow(/Unsupported project formatVersion/i);
  });
});
