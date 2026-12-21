import type { VideoQuality } from './camera/types';

/** Rough H.264 bitrates incl. AAC audio, in bytes per second. Conservative (high) so estimates err short. */
const BYTES_PER_SEC: Record<VideoQuality, Record<30 | 60, number>> = {
  '720p': { 30: 1.3e6, 60: 1.9e6 },
  '1080p': { 30: 2.2e6, 60: 3.3e6 },
  '4k': { 30: 6.5e6, 60: 9.5e6 },
};

export const LOW_STORAGE_BYTES = 500 * 1024 * 1024;
/** Keep this much free so the OS and the database still work. */
export const RESERVE_BYTES = 150 * 1024 * 1024;
export const LOW_BATTERY = 0.1;

export function bytesPerSecond(quality: VideoQuality, fps: 30 | 60): number {
  return BYTES_PER_SEC[quality][fps];
}

export function remainingRecordingMs(
  freeBytes: number,
  quality: VideoQuality,
  fps: 30 | 60,
): number {
  const usable = Math.max(0, freeBytes - RESERVE_BYTES);
  return Math.floor((usable / bytesPerSecond(quality, fps)) * 1000);
}

/** Size limit to pass to the recorder so it finalises the file before the disk fills. */
export function maxFileSizeBytes(freeBytes: number): number {
  return Math.max(0, freeBytes - RESERVE_BYTES);
}

export type RecorderWarning = 'low_storage' | 'no_storage' | 'low_battery';

export function recorderWarnings(opts: {
  freeBytes: number | null;
  batteryLevel: number | null;
  charging: boolean;
  quality: VideoQuality;
  fps: 30 | 60;
}): RecorderWarning[] {
  const out: RecorderWarning[] = [];
  if (opts.freeBytes !== null) {
    if (remainingRecordingMs(opts.freeBytes, opts.quality, opts.fps) < 10_000)
      out.push('no_storage');
    else if (opts.freeBytes < LOW_STORAGE_BYTES) out.push('low_storage');
  }
  // getBatteryLevelAsync returns -1 when unknown.
  if (
    opts.batteryLevel !== null &&
    opts.batteryLevel >= 0 &&
    opts.batteryLevel < LOW_BATTERY &&
    !opts.charging
  ) {
    out.push('low_battery');
  }
  return out;
}

/** "12 min", "1 h 5 min", "45 s". */
export function formatRemaining(ms: number): {
  value: number;
  unit: 'h' | 'min' | 's';
  minutes?: number;
} {
  const s = Math.floor(ms / 1000);
  if (s >= 3600)
    return { value: Math.floor(s / 3600), unit: 'h', minutes: Math.floor((s % 3600) / 60) };
  if (s >= 60) return { value: Math.floor(s / 60), unit: 'min' };
  return { value: s, unit: 's' };
}
