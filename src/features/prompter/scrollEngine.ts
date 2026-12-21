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
  /** Voice mode: move toward `followTarget` (critically damped) instead of at a constant speed. */
  following: boolean;
  followTarget: number;
};

/**
 * Voice follow: a critically damped spring settles on a new line in about
 * FOLLOW_SETTLE_MS without overshoot, and holds still when the target holds.
 */
export const FOLLOW_SETTLE_MS = 600;
// Critically damped error decays as (1 + ωt)e^(-ωt): ωt = 7 leaves <1% (also with discrete frames).
const FOLLOW_OMEGA = 7 / (FOLLOW_SETTLE_MS / 1000);
const FOLLOW_SUBSTEP_MS = 8;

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
    following: false,
    followTarget: 0,
  };
}

function stepFollow(s: ScrollState, dt: number): ScrollState {
  'worklet';
  const target = Math.max(0, Math.min(s.maxOffset, s.followTarget));
  let x = s.offset;
  let v = s.velocity;
  // Semi-implicit Euler in small sub-steps stays stable at any frame rate.
  for (let left = dt; left > 0; left -= FOLLOW_SUBSTEP_MS) {
    const h = Math.min(left, FOLLOW_SUBSTEP_MS) / 1000;
    const a = FOLLOW_OMEGA * FOLLOW_OMEGA * (target - x) - 2 * FOLLOW_OMEGA * v;
    v += a * h;
    x += v * h;
  }
  if (Math.abs(target - x) < 0.5 && Math.abs(v) < 5) {
    x = target;
    v = 0;
  }
  s.offset = Math.max(0, Math.min(s.maxOffset, x));
  s.velocity = v;
  s.ended = false;
  return s;
}

export function stepScroll(s: ScrollState, dtMs: number): ScrollState {
  'worklet';
  if (dtMs <= 0) return s;
  // Clamp long gaps (app resumed, debugger) so we never jump.
  const dt = Math.min(dtMs, 100);
  if (s.following) {
    if (s.dragging) {
      s.velocity = 0;
      return s;
    }
    return stepFollow(s, dt);
  }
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
