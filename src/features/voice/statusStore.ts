/**
 * Voice status lives in a tiny external store so that only the badge
 * re-renders when it changes, never the prompter text (standing rule 5).
 */
export type VoiceUiStatus = 'off' | 'starting' | 'following' | 'listening' | 'paused';

export type StatusStore = {
  get(): VoiceUiStatus;
  set(s: VoiceUiStatus): void;
  subscribe(fn: () => void): () => void;
};

export function createStatusStore(initial: VoiceUiStatus = 'off'): StatusStore {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (s) => {
      if (s === value) return;
      value = s;
      subs.forEach((f) => f());
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
  };
}
