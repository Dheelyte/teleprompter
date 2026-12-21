/**
 * Analytics adapter. Does nothing until a vendor is chosen (see docs/PROGRESS.md,
 * "Waiting on Delight"). Event properties are restricted to enums, numbers and
 * booleans so that script text, transcripts or file names cannot be sent.
 */
export type AnalyticsProps = Record<string, string | number | boolean>;

export type AnalyticsEvent =
  | { name: 'script_created' }
  | { name: 'recorder_opened' }
  | { name: 'prompt_only_opened' }
  | { name: 'recording_started'; camera: 'front' | 'back' }
  | { name: 'recording_completed'; durationBucket: DurationBucket }
  | { name: 'recording_failed'; code: string }
  | { name: 'saved_to_gallery' }
  | { name: 'app_copy_removed' }
  | { name: 'shared' }
  | { name: 'voice_session_ended'; durationBucket: DurationBucket; lostTrackingCount: number };

export type DurationBucket = '<30s' | '30s-2m' | '2-5m' | '5-15m' | '>15m';

export function durationBucket(ms: number): DurationBucket {
  const s = ms / 1000;
  if (s < 30) return '<30s';
  if (s < 120) return '30s-2m';
  if (s < 300) return '2-5m';
  if (s < 900) return '5-15m';
  return '>15m';
}

export interface AnalyticsAdapter {
  track(event: AnalyticsEvent): void;
  setEnabled(enabled: boolean): void;
}

const noopAdapter: AnalyticsAdapter = {
  track: () => undefined,
  setEnabled: () => undefined,
};

let adapter: AnalyticsAdapter = noopAdapter;
// Off until the stored opt-in is read at launch (PLAN §7: no tracking without consent).
let enabled = false;

export const analytics = {
  setAdapter(next: AnalyticsAdapter): void {
    adapter = next;
    adapter.setEnabled(enabled);
  },
  setEnabled(value: boolean): void {
    enabled = value;
    adapter.setEnabled(value);
  },
  track(event: AnalyticsEvent): void {
    if (enabled) adapter.track(event);
  },
};
