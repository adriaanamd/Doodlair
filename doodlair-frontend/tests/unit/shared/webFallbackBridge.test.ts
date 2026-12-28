// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWebFallbackBridge } from '../../../src/shared/contracts/webFallbackBridge.js';

describe('shared webFallbackBridge full flows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  const sampleDoc = {
    formatVersion: 1 as const,
    documentId: 'doc-wb-1',
    title: 'Web Fallback Sketch',
    canvas: { width: 800, height: 600, background: '#ffffff' as const },
    operations: [],
    metadata: {
      createdAt: '2026-12-28T00:00:00.000Z',
      modifiedAt: '2026-12-28T00:00:00.000Z',
    },
  };

  it('handles saveProjectAs, saveProject token reuse, exportPng, and getAppVersion', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const bridge = createWebFallbackBridge();
    const unknownSave = await bridge.saveProject(sampleDoc, 'invalid-tok');
    expect(unknownSave.ok).toBe(false);

    const savedAs = await bridge.saveProjectAs(sampleDoc);
    expect(savedAs.ok).toBe(true);
    expect(clickSpy).toHaveBeenCalled();

    if (savedAs.ok) {
      const resaved = await bridge.saveProject(sampleDoc, savedAs.data.fileToken);
      expect(resaved.ok).toBe(true);
    }

    const exp = await bridge.exportPng({
      format: 'png',
      suggestedFileName: 'export-test',
      pngBytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]),
    });
    expect(exp.ok && exp.data.displayName).toBe('export-test.png');

    const ver = await bridge.getAppVersion();
    expect(ver.ok && ver.data.offlineReady).toBe(true);
  });
});
