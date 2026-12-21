/**
 * Debounced autosave. Saves `delayMs` after the last change, immediately on
 * flush() (blur, app background, leaving the screen), and never runs two saves
 * at once. A failed save keeps the value pending and retries on the next
 * change or flush.
 */
export type AutosaveStatus = 'saved' | 'pending' | 'saving' | 'error';

export type Timers = {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

const realTimers: Timers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export const AUTOSAVE_DELAY_MS = 800;

export class Autosaver<T> {
  private pending: { value: T } | null = null;
  private timer: unknown = null;
  private inFlight: Promise<void> | null = null;
  private statusValue: AutosaveStatus = 'saved';
  private listeners = new Set<(s: AutosaveStatus) => void>();

  constructor(
    private readonly save: (value: T) => Promise<void>,
    private readonly delayMs = AUTOSAVE_DELAY_MS,
    private readonly timers: Timers = realTimers,
  ) {}

  get status(): AutosaveStatus {
    return this.statusValue;
  }

  onStatus(fn: (s: AutosaveStatus) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  change(value: T): void {
    this.pending = { value };
    this.setStatus('pending');
    this.clearTimer();
    this.timer = this.timers.setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.delayMs);
  }

  /** Saves any pending value now. Resolves when everything is written. */
  async flush(): Promise<void> {
    this.clearTimer();
    // Wait for a save already running, then save the newest value.
    while (this.inFlight) await this.inFlight;
    const next = this.pending;
    if (!next) return;
    this.pending = null;
    this.setStatus('saving');
    this.inFlight = this.save(next.value)
      .then(() => {
        if (!this.pending) this.setStatus('saved');
      })
      .catch(() => {
        // Keep the unsaved value unless a newer one arrived meanwhile.
        if (!this.pending) this.pending = next;
        this.setStatus('error');
      })
      .finally(() => {
        this.inFlight = null;
      });
    await this.inFlight;
    if (this.pending && this.statusValue !== 'error') await this.flush();
  }

  dispose(): void {
    this.clearTimer();
    this.listeners.clear();
  }

  private clearTimer() {
    if (this.timer !== null) {
      this.timers.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private setStatus(s: AutosaveStatus) {
    if (s === this.statusValue) return;
    this.statusValue = s;
    this.listeners.forEach((l) => l(s));
  }
}
