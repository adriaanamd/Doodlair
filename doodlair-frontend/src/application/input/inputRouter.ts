import type { InputSource } from './inputTypes.js';

/**
 * Single-writer input arbitration per PRD §4.1:
 * Ensures concurrent mouse/pen and air-gesture sources cannot mutate the same active stroke,
 * and suspends stroke initiation cleanly when menus or modal dialogs are active.
 */
export class InputRouter {
  private activeWriter: InputSource | null = null;
  private modalSuspended = false;

  getActiveWriter(): InputSource | null {
    return this.activeWriter;
  }

  isModalSuspended(): boolean {
    return this.modalSuspended;
  }

  setModalSuspended(suspended: boolean): InputSource | null {
    this.modalSuspended = suspended;
    if (suspended && this.activeWriter !== null) {
      const interrupted = this.activeWriter;
      this.activeWriter = null;
      return interrupted;
    }
    return null;
  }

  beginStroke(source: InputSource): boolean {
    if (this.modalSuspended) {
      return false;
    }
    if (this.activeWriter !== null && this.activeWriter !== source) {
      return false;
    }
    this.activeWriter = source;
    return true;
  }

  canUpdateStroke(source: InputSource): boolean {
    return !this.modalSuspended && this.activeWriter === source;
  }

  endStroke(source: InputSource): boolean {
    if (this.activeWriter !== source) {
      return false;
    }
    this.activeWriter = null;
    return true;
  }

  forceReleaseAll(): InputSource | null {
    const prev = this.activeWriter;
    this.activeWriter = null;
    return prev;
  }
}
