import { describe, expect, it } from 'vitest';
import { matchShortcutAction } from '../../../src/application/commands/shortcutDispatcher.js';

describe('application shortcutDispatcher', () => {
  const base = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };

  it('maps tool, edit, file, and air-pause shortcuts deterministically', () => {
    expect(matchShortcutAction({ ...base, key: 'b' })).toBe('tool:brush');
    expect(matchShortcutAction({ ...base, key: 'E' })).toBe('tool:eraser');
    expect(matchShortcutAction({ ...base, key: 'p' })).toBe('air:togglePause');
    expect(matchShortcutAction({ ...base, key: 'z', ctrlKey: true })).toBe('edit:undo');
    expect(matchShortcutAction({ ...base, key: 'z', ctrlKey: true, shiftKey: true })).toBe(
      'edit:redo',
    );
    expect(matchShortcutAction({ ...base, key: 'y', ctrlKey: true })).toBe('edit:redo');
    expect(matchShortcutAction({ ...base, key: 's', ctrlKey: true })).toBe('file:save');
    expect(matchShortcutAction({ ...base, key: 's', ctrlKey: true, shiftKey: true })).toBe(
      'file:saveAs',
    );
    expect(matchShortcutAction({ ...base, key: 'e', ctrlKey: true })).toBe('file:exportPng');
    expect(matchShortcutAction({ ...base, key: '0', ctrlKey: true })).toBe('view:fit');
  });
});
