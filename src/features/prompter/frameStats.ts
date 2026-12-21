/**
 * Frame statistics, run on the UI thread inside a Reanimated frame callback.
 * A frame counts as dropped when its gap exceeds 1.5x the expected gap.
 * The expected gap is the display's refresh interval, estimated from the
 * shortest gaps seen and snapped to common refresh rates (60/90/120/144 Hz).
 */
export type FrameStats = {
  frames: number;
  dropped: number;
  /** Estimated refresh interval in ms. 0 until estimated. */
  expectedMs: number;
  /** Shortest gap seen while estimating. */
  minGapMs: number;
  /** Timestamp of the start of the current fps window. */
  windowStart: number;
  windowFrames: number;
  fps: number;
};

export const DROP_FACTOR = 1.5;
const COMMON_INTERVALS_MS = [1000 / 144, 1000 / 120, 1000 / 90, 1000 / 60, 1000 / 30];
const ESTIMATE_AFTER_FRAMES = 30;

export function createFrameStats(): FrameStats {
  'worklet';
  return {
    frames: 0,
    dropped: 0,
    expectedMs: 0,
    minGapMs: Number.POSITIVE_INFINITY,
    windowStart: -1,
    windowFrames: 0,
    fps: 0,
  };
}

export function snapInterval(gapMs: number): number {
  'worklet';
  let best = COMMON_INTERVALS_MS[0] ?? 1000 / 60;
  for (const candidate of COMMON_INTERVALS_MS) {
    if (Math.abs(candidate - gapMs) < Math.abs(best - gapMs)) best = candidate;
  }
  return best;
}

/** Mutates and returns `s`. `gapMs` is null for the first frame. */
export function recordFrame(s: FrameStats, timestamp: number, gapMs: number | null): FrameStats {
  'worklet';
  if (s.windowStart < 0) s.windowStart = timestamp;
  s.windowFrames += 1;
  const windowMs = timestamp - s.windowStart;
  if (windowMs >= 1000) {
    s.fps = Math.round((s.windowFrames * 1000) / windowMs);
    s.windowStart = timestamp;
    s.windowFrames = 0;
  }
  if (gapMs === null || gapMs <= 0) return s;
  s.frames += 1;
  if (s.expectedMs === 0) {
    if (gapMs < s.minGapMs) s.minGapMs = gapMs;
    if (s.frames >= ESTIMATE_AFTER_FRAMES) s.expectedMs = snapInterval(s.minGapMs);
    return s;
  }
  if (gapMs > s.expectedMs * DROP_FACTOR) {
    // A long gap may hide several missed frames.
    s.dropped += Math.max(1, Math.round(gapMs / s.expectedMs) - 1);
  }
  return s;
}

export function droppedPercent(s: Pick<FrameStats, 'frames' | 'dropped'>): number {
  'worklet';
  const total = s.frames + s.dropped;
  return total === 0 ? 0 : Math.round((s.dropped / total) * 1000) / 10;
}
