/**
 * Bounded latest-frame queue (capacity = 1 pending frame) per PRD §5.1.
 * Drops stale frames when inference is busy rather than building input lag.
 */
export class LatestFrameScheduler<TFrame> {
  private processing = false;
  private pending: TFrame | null = null;
  private droppedCount = 0;
  private disposed = false;
  private readonly onDrop?: (frame: TFrame) => void;
  private readonly processor: (frame: TFrame) => Promise<void>;

  constructor(params: {
    processor: (frame: TFrame) => Promise<void>;
    onDrop?: (frame: TFrame) => void;
  }) {
    this.processor = params.processor;
    this.onDrop = params.onDrop;
  }

  enqueue(frame: TFrame): void {
    if (this.disposed) {
      this.onDrop?.(frame);
      return;
    }

    if (this.processing) {
      if (this.pending !== null) {
        this.droppedCount += 1;
        this.onDrop?.(this.pending);
      }
      this.pending = frame;
      return;
    }

    void this.runLoop(frame);
  }

  private async runLoop(initial: TFrame): Promise<void> {
    this.processing = true;
    let current: TFrame | null = initial;
    try {
      while (current !== null && !this.disposed) {
        await this.processor(current);
        current = this.pending;
        this.pending = null;
      }
    } finally {
      this.processing = false;
      if (this.disposed && this.pending !== null) {
        this.onDrop?.(this.pending);
        this.pending = null;
      }
    }
  }

  /** Re-arm after dispose(); adapters are reused across React StrictMode remounts. */
  reset(): void {
    this.disposed = false;
    this.pending = null;
  }

  isBusy(): boolean {
    return this.processing;
  }

  getDroppedCount(): number {
    return this.droppedCount;
  }

  clear(): void {
    if (this.pending !== null) {
      this.onDrop?.(this.pending);
      this.pending = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.clear();
  }
}
