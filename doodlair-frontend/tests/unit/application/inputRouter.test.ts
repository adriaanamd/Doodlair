import { describe, expect, it } from 'vitest';
import { InputRouter } from '../../../src/application/input/inputRouter.js';

describe('application InputRouter single-writer arbitration', () => {
  it('blocks concurrent input sources from mutating the same active stroke', () => {
    const router = new InputRouter();
    expect(router.beginStroke('air')).toBe(true);
    expect(router.getActiveWriter()).toBe('air');

    // Mouse cannot hijack an active air stroke
    expect(router.beginStroke('mouse')).toBe(false);
    expect(router.canUpdateStroke('mouse')).toBe(false);
    expect(router.canUpdateStroke('air')).toBe(true);

    expect(router.endStroke('mouse')).toBe(false);
    expect(router.endStroke('air')).toBe(true);
    expect(router.getActiveWriter()).toBeNull();

    // Now mouse can acquire ownership
    expect(router.beginStroke('mouse')).toBe(true);
    expect(router.beginStroke('air')).toBe(false);
  });

  it('suspends active strokes cleanly when a modal or menu opens', () => {
    const router = new InputRouter();
    expect(router.beginStroke('pen')).toBe(true);
    const interrupted = router.setModalSuspended(true);
    expect(interrupted).toBe('pen');
    expect(router.getActiveWriter()).toBeNull();
    expect(router.beginStroke('mouse')).toBe(false);

    router.setModalSuspended(false);
    expect(router.beginStroke('mouse')).toBe(true);
  });
});
