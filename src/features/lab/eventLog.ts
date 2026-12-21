/** In-memory event log for the Lab. Lab only: may include file names. */
export type LabEvent = { t: number; msg: string };

const MAX = 300;
let events: LabEvent[] = [];
const listeners = new Set<(e: LabEvent[]) => void>();

export function labLog(msg: string): void {
  events = [...events.slice(-(MAX - 1)), { t: Date.now(), msg }];
  listeners.forEach((l) => l(events));
}

export function subscribeLabLog(l: (e: LabEvent[]) => void): () => void {
  listeners.add(l);
  l(events);
  return () => listeners.delete(l);
}

export function clearLabLog(): void {
  events = [];
  listeners.forEach((l) => l(events));
}

export function formatLabLog(list: LabEvent[] = events): string {
  return list.map((e) => `${new Date(e.t).toISOString()}  ${e.msg}`).join('\n');
}
