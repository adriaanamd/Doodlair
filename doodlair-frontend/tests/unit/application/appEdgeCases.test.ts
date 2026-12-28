import { describe, expect, it } from 'vitest';
import { ApplicationController } from '../../../src/application/commands/applicationController.js';
import { matchShortcutAction } from '../../../src/application/commands/shortcutDispatcher.js';
import { createNewDocument } from '../../../src/domain/index.js';

describe('application controller & shortcuts edge cases', () => {
  it('covers newDocument, openDocument, pan, zoom, fit, air pause/error/disable, and render FPS', () => {
    const ctrl = new ApplicationController();
    ctrl.newDocument({ title: 'Fresh', width: 1000, height: 800, background: 'transparent' });
    expect(ctrl.getSnapshot().session.document.canvas.width).toBe(1000);

    const existing = createNewDocument({ title: 'Opened', width: 640, height: 480 });
    ctrl.openDocument(existing, { fileToken: 'fcap-1', displayName: 'opened.doodlair' });
    expect(ctrl.getSnapshot().session.fileToken).toBe('fcap-1');

    ctrl.setTool('hand');
    ctrl.setTool('hand'); // no-op when unchanged
    expect(
      ctrl.handlePointerDown({ source: 'mouse', canvasPoint: { x: 10, y: 10 }, timestampMs: 1 }),
    ).toBe(false);

    ctrl.fitToViewport(1200, 900);
    ctrl.panBy(25, -15);
    ctrl.zoomAt(2);
    ctrl.updateRenderFps(59.6);
    expect(ctrl.getSnapshot().diagnostics.renderFps).toBe(60);

    ctrl.enableGestureTracking();
    ctrl.markGestureReady();
    expect(ctrl.toggleAirPaused()).toBe(true);
    ctrl.markGestureError();
    expect(ctrl.getSnapshot().gestureState).toBe('error');
    ctrl.disableGestureTracking();
    expect(ctrl.getSnapshot().gestureState).toBe('disabled');
  });

  it('covers remaining keyboard shortcuts and ignores alt-modified keys', () => {
    const base = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
    expect(matchShortcutAction({ ...base, key: 'h' })).toBe('tool:hand');
    expect(matchShortcutAction({ ...base, key: 'z' })).toBe('tool:zoom');
    expect(matchShortcutAction({ ...base, key: '[' })).toBe('brush:decrease');
    expect(matchShortcutAction({ ...base, key: ']' })).toBe('brush:increase');
    expect(matchShortcutAction({ ...base, key: 'n', ctrlKey: true })).toBe('file:new');
    expect(matchShortcutAction({ ...base, key: 'o', ctrlKey: true })).toBe('file:open');
    expect(matchShortcutAction({ ...base, key: '=', ctrlKey: true })).toBe('view:zoomIn');
    expect(matchShortcutAction({ ...base, key: '-', ctrlKey: true })).toBe('view:zoomOut');
    expect(matchShortcutAction({ ...base, key: 'b', altKey: true })).toBeNull();
    expect(matchShortcutAction({ ...base, key: 'q', ctrlKey: true })).toBeNull();
  });
});
