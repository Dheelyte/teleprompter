import type { Timeline, TimelineEvent } from './replay';

/**
 * Collects recogniser output during a real reading, for the replay harness
 * (Lab only; the user shares the file explicitly). Consecutive identical
 * partials are dropped to keep files small.
 */
export class TimelineRecorder {
  private t0 = 0;
  private events: TimelineEvent[] = [];

  start(now: number): void {
    this.t0 = now;
    this.events = [];
  }

  add(text: string, session: number, final: boolean, now: number): void {
    const last = this.events.at(-1);
    if (last && last.text === text && last.session === session && !final) return;
    this.events.push({
      t: Math.max(0, now - this.t0),
      text,
      session,
      ...(final ? { final: true } : {}),
    });
  }

  get count(): number {
    return this.events.length;
  }

  toTimeline(script: string, meta: { name?: string; locale?: string } = {}): Timeline {
    return { version: 1, ...meta, script, events: [...this.events] };
  }
}
