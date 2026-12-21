import { useSyncExternalStore } from 'react';

/**
 * How the text area ends over the camera (ADR 0006):
 * - 'mask': the text itself fades out over the last 15% (MaskedView, hardware layer).
 * - 'band': a gradient from the dimmer to a solid band covers the last 15%.
 * 'mask' is the design; 'band' is the fallback if the mask costs frames on the
 * low-end Android. Switchable in the Lab to measure both with the frame counter.
 */
export type FadeMode = 'mask' | 'band';

let mode: FadeMode = 'mask';
const listeners = new Set<() => void>();

export function setFadeMode(next: FadeMode): void {
  mode = next;
  listeners.forEach((l) => l());
}

export function getFadeMode(): FadeMode {
  return mode;
}

export function useFadeMode(): FadeMode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getFadeMode,
    getFadeMode,
  );
}
