/**
 * The auto-scroll engine. Runs on the UI thread inside a Reanimated frame
 * callback: position += velocity × dt, with velocity ramped toward the target
 * over about RAMP_MS so starts, pauses and speed changes are smooth.
 */
export const RAMP_MS = 250;
/** Time constant for an exponential ramp that reaches ~95% in RAMP_MS. */
const TAU_MS = RAMP_MS / 3;

/** (contentHeight / totalWords) × (wpm / 60). Zero when nothing can scroll. */
export function pxPerSecond(contentHeight: number, totalWords: number, wpm: number): number {
  'worklet';
  if (contentHeight <= 0 || totalWords <= 0 || wpm <= 0) return 0;
  return (contentHeight / totalWords) * (wpm / 60);
}

export type ScrollState = {
  offset: number;
  velocity: number;
  /** px/s while playing. */
  speed: number;
  playing: boolean;
  /** Being dragged by the user: the engine leaves the offset alone. */
  dragging: boolean;
  maxOffset: number;
  ended: boolean;
};

export function createScrollState(maxOffset = 0): ScrollState {
  'worklet';
  return {
    offset: 0,
    velocity: 0,
    speed: 0,
    playing: false,
    dragging: false,
    maxOffset,
    ended: false,
  };
}

export function stepScroll(s: ScrollState, dtMs: number): ScrollState {
  'worklet';
  if (dtMs <= 0) return s;
  // Clamp long gaps (app resumed, debugger) so we never jump.
  const dt = Math.min(dtMs, 100);
  const target = s.playing && !s.dragging ? s.speed : 0;
  const alpha = 1 - Math.exp(-dt / TAU_MS);
  let v = s.velocity + (target - s.velocity) * alpha;
  // Snap when within half a pixel per second, so a ramp ends cleanly.
  if (Math.abs(v - target) < 0.5) v = target;
  s.velocity = v;
  if (s.dragging) return s;
  const next = s.offset + (v * dt) / 1000;
  if (next >= s.maxOffset) {
    s.offset = s.maxOffset;
    if (s.playing && s.maxOffset > 0) s.ended = true;
    s.velocity = 0;
  } else {
    s.offset = Math.max(0, next);
    s.ended = false;
  }
  return s;
}
