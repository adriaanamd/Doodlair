// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  ipcErr,
  ipcOk,
  PngExportOptionsSchema,
} from '../../../src/shared/index.js';
import { createWebFallbackBridge } from '../../../src/shared/contracts/webFallbackBridge.js';

describe('shared IPC contracts & web fallback bridge', () => {
  it('creates typed ok and error envelopes', () => {
    const okRes = ipcOk({ value: 42 });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.value).toBe(42);
    }

    const errRes = ipcErr('INVALID_TOKEN', 'Missing token');
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) {
      expect(errRes.error.code).toBe('INVALID_TOKEN');
    }
  });

  it('validates PNG export scale bounds', () => {
    expect(
      PngExportOptionsSchema.safeParse({
        scale: 2,
        preserveTransparency: true,
        suggestedFileName: 'sketch.png',
      }).success,
    ).toBe(true);
    expect(
      PngExportOptionsSchema.safeParse({
        scale: 8,
        preserveTransparency: false,
        suggestedFileName: 'sketch.png',
      }).success,
    ).toBe(false);
  });

  it('supports preferences and recovery round-trips in web fallback bridge', async () => {
    const bridge = createWebFallbackBridge();
    expect(bridge.isDesktop).toBe(false);

    const updated = await bridge.updatePreferences({ theme: 'light' });
    expect(updated.ok).toBe(true);
    const loaded = await bridge.getPreferences();
    expect(loaded.ok && loaded.data.theme).toBe('light');

    const draftRes = await bridge.saveRecoveryDraft({
      formatVersion: 1,
      documentId: 'doc-fallback-1',
      title: 'Draft Test',
      canvas: { width: 800, height: 600, background: '#ffffff' },
      operations: [],
      metadata: {
        createdAt: '2026-12-28T00:00:00.000Z',
        modifiedAt: '2026-12-28T00:00:00.000Z',
      },
    });
    expect(draftRes.ok).toBe(true);

    const list = await bridge.listRecoveryDrafts();
    expect(list.ok && list.data.length).toBe(1);

    if (draftRes.ok) {
      const restored = await bridge.restoreRecoveryDraft(draftRes.data.draftId);
      expect(restored.ok && restored.data.document.title).toBe('Draft Test');
      await bridge.dismissRecoveryDraft(draftRes.data.draftId);
    }
  });
});
