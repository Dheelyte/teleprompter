/**
 * Prompter settings: one shared ReadingSettings, one LayoutSettings per profile,
 * RecorderSettings, and optional per-script overrides. Everything loaded from
 * storage goes through the clamp functions, so old or corrupted values never crash.
 */
export type ScrollMode = 'manual' | 'auto' | 'voice';
export type LayoutProfile = 'front' | 'back' | 'promptOnly';
export const LAYOUT_PROFILES: readonly LayoutProfile[] = ['front', 'back', 'promptOnly'];

export type ReadingSettings = {
  speedWpm: number;
  scrollMode: ScrollMode;
  countdownSec: 0 | 3 | 5 | 10;
};

export type LayoutSettings = {
  fontSize: number;
  lineHeight: number;
  marginHorizontalPct: number;
  textAlign: 'auto' | 'center';
  textAreaHeightPct: number;
  textAnchor: 'top' | 'bottom';
  backgroundDim: number;
  guideLine: boolean;
  guidePositionPct: number;
  mirror: boolean;
};

export type RecorderSettings = {
  camera: 'front' | 'back';
  videoQuality: '720p' | '1080p' | '4k';
  fps: 30 | 60;
  mirrorSavedVideo: boolean;
  /** Stop automatically 2 s after the script ends. */
  autoStopAtEnd: boolean;
  /** After a confirmed gallery save: 'ask', or the remembered answer. */
  removeAppCopyAfterSave: 'ask' | 'remove' | 'keep';
};

export type ScriptOverrides = {
  reading?: Partial<ReadingSettings>;
  layout?: Partial<Record<LayoutProfile, Partial<LayoutSettings>>>;
};

export const LIMITS = {
  speedWpm: { min: 60, max: 300 },
  fontSize: { min: 18, max: 96 },
  lineHeight: { min: 1.1, max: 2.0 },
  marginHorizontalPct: { min: 0, max: 30 },
  textAreaHeightPct: { min: 25, max: 100 },
  backgroundDim: { min: 0, max: 1 },
  guidePositionPct: { min: 5, max: 95 },
} as const;

export const DEFAULT_READING: ReadingSettings = {
  speedWpm: 140,
  scrollMode: 'auto',
  countdownSec: 3,
};

export const DEFAULT_RECORDER: RecorderSettings = {
  camera: 'front',
  videoQuality: '1080p',
  fps: 30,
  mirrorSavedVideo: false,
  autoStopAtEnd: false,
  removeAppCopyAfterSave: 'ask',
};

const BASE_LAYOUT: LayoutSettings = {
  fontSize: 36,
  lineHeight: 1.4,
  marginHorizontalPct: 6,
  textAlign: 'auto',
  textAreaHeightPct: 40,
  textAnchor: 'top',
  backgroundDim: 0.6,
  guideLine: true,
  guidePositionPct: 20,
  mirror: false,
};

export const DEFAULT_LAYOUTS: Record<LayoutProfile, LayoutSettings> = {
  front: { ...BASE_LAYOUT },
  back: {
    ...BASE_LAYOUT,
    fontSize: 28,
    textAreaHeightPct: 30,
    textAnchor: 'bottom',
    backgroundDim: 0.25,
    guidePositionPct: 30,
  },
  promptOnly: {
    ...BASE_LAYOUT,
    fontSize: 48,
    textAreaHeightPct: 100,
    backgroundDim: 1,
    guidePositionPct: 50,
    marginHorizontalPct: 8,
  },
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.min(max, Math.max(min, n));
}
function oneOf<T extends string | number>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

export function clampReading(
  input: unknown,
  base: ReadingSettings = DEFAULT_READING,
): ReadingSettings {
  const o = isObj(input) ? input : {};
  return {
    speedWpm: Math.round(num(o.speedWpm, base.speedWpm, LIMITS.speedWpm.min, LIMITS.speedWpm.max)),
    scrollMode: oneOf(o.scrollMode, ['manual', 'auto', 'voice'] as const, base.scrollMode),
    countdownSec: oneOf(o.countdownSec, [0, 3, 5, 10] as const, base.countdownSec),
  };
}

export function clampLayout(
  input: unknown,
  profile: LayoutProfile,
  base?: LayoutSettings,
): LayoutSettings {
  const d = base ?? DEFAULT_LAYOUTS[profile];
  const o = isObj(input) ? input : {};
  const L = LIMITS;
  return {
    fontSize: Math.round(num(o.fontSize, d.fontSize, L.fontSize.min, L.fontSize.max)),
    lineHeight: num(o.lineHeight, d.lineHeight, L.lineHeight.min, L.lineHeight.max),
    marginHorizontalPct: num(
      o.marginHorizontalPct,
      d.marginHorizontalPct,
      L.marginHorizontalPct.min,
      L.marginHorizontalPct.max,
    ),
    textAlign: oneOf(o.textAlign, ['auto', 'center'] as const, d.textAlign),
    // promptOnly always fills the screen.
    textAreaHeightPct:
      profile === 'promptOnly'
        ? 100
        : num(
            o.textAreaHeightPct,
            d.textAreaHeightPct,
            L.textAreaHeightPct.min,
            L.textAreaHeightPct.max,
          ),
    // The front profile always sits at the lens edge (top in portrait).
    textAnchor:
      profile === 'back' ? oneOf(o.textAnchor, ['top', 'bottom'] as const, d.textAnchor) : 'top',
    backgroundDim: num(o.backgroundDim, d.backgroundDim, L.backgroundDim.min, L.backgroundDim.max),
    guideLine: bool(o.guideLine, d.guideLine),
    guidePositionPct: num(
      o.guidePositionPct,
      d.guidePositionPct,
      L.guidePositionPct.min,
      L.guidePositionPct.max,
    ),
    // Mirroring is offered in promptOnly only.
    mirror: profile === 'promptOnly' ? bool(o.mirror, d.mirror) : false,
  };
}

export function clampRecorder(input: unknown): RecorderSettings {
  const o = isObj(input) ? input : {};
  const d = DEFAULT_RECORDER;
  return {
    camera: oneOf(o.camera, ['front', 'back'] as const, d.camera),
    videoQuality: oneOf(o.videoQuality, ['720p', '1080p', '4k'] as const, d.videoQuality),
    fps: oneOf(o.fps, [30, 60] as const, d.fps),
    mirrorSavedVideo: bool(o.mirrorSavedVideo, d.mirrorSavedVideo),
    autoStopAtEnd: bool(o.autoStopAtEnd, d.autoStopAtEnd),
    removeAppCopyAfterSave: oneOf(
      o.removeAppCopyAfterSave,
      ['ask', 'remove', 'keep'] as const,
      d.removeAppCopyAfterSave,
    ),
  };
}

/** Keeps only recognisable override keys; values are clamped when resolved. */
export function cleanOverrides(input: unknown): ScriptOverrides {
  if (!isObj(input)) return {};
  const out: ScriptOverrides = {};
  if (isObj(input.reading)) out.reading = input.reading as Partial<ReadingSettings>;
  if (isObj(input.layout)) {
    const layout: ScriptOverrides['layout'] = {};
    for (const p of LAYOUT_PROFILES) {
      const v = input.layout[p];
      if (isObj(v)) layout[p] = v as Partial<LayoutSettings>;
    }
    out.layout = layout;
  }
  return out;
}

/** Global settings with a script's overrides applied, all clamped. */
export function resolveSettings(
  profile: LayoutProfile,
  global: { reading: ReadingSettings; layout: LayoutSettings },
  overrides: ScriptOverrides = {},
): { reading: ReadingSettings; layout: LayoutSettings } {
  return {
    reading: clampReading({ ...global.reading, ...overrides.reading }, global.reading),
    layout: clampLayout(
      { ...global.layout, ...overrides.layout?.[profile] },
      profile,
      global.layout,
    ),
  };
}

export function profileFor(mode: 'record' | 'promptOnly', camera: 'front' | 'back'): LayoutProfile {
  return mode === 'promptOnly' ? 'promptOnly' : camera;
}

/** App-wide preferences that aren't about reading or recording. */
export type AppPrefs = {
  /** Set once the onboarding has been finished or skipped. */
  onboarded: boolean;
  /**
   * Explicit opt-in to anonymous usage statistics. Off by default: no tracking
   * until Delight has chosen a vendor and a consent flow (PLAN §7). The earlier
   * `analyticsOptOut` field is ignored on purpose, so everyone starts opted out.
   */
  analyticsOptIn: boolean;
};

export const DEFAULT_APP_PREFS: AppPrefs = { onboarded: false, analyticsOptIn: false };

export function clampAppPrefs(input: unknown): AppPrefs {
  const o = isObj(input) ? input : {};
  return {
    onboarded: bool(o.onboarded, DEFAULT_APP_PREFS.onboarded),
    analyticsOptIn: bool(o.analyticsOptIn, DEFAULT_APP_PREFS.analyticsOptIn),
  };
}
