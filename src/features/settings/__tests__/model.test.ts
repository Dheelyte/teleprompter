import {
  clampLayout,
  clampReading,
  clampAppPrefs,
  clampRecorder,
  cleanOverrides,
  DEFAULT_LAYOUTS,
  DEFAULT_READING,
  DEFAULT_RECORDER,
  profileFor,
  resolveSettings,
} from '../model';

describe('clampReading', () => {
  it('returns defaults for garbage', () => {
    expect(clampReading(undefined)).toEqual(DEFAULT_READING);
    expect(clampReading('nope')).toEqual(DEFAULT_READING);
    expect(clampReading([1, 2])).toEqual(DEFAULT_READING);
  });
  it('clamps speed to 60–300 and rounds it', () => {
    expect(clampReading({ speedWpm: 10 }).speedWpm).toBe(60);
    expect(clampReading({ speedWpm: 1000 }).speedWpm).toBe(300);
    expect(clampReading({ speedWpm: 150.6 }).speedWpm).toBe(151);
    expect(clampReading({ speedWpm: Number.NaN }).speedWpm).toBe(140);
    expect(clampReading({ speedWpm: '200' }).speedWpm).toBe(140);
  });
  it('rejects unknown enum values', () => {
    expect(clampReading({ scrollMode: 'turbo', countdownSec: 7 })).toEqual(DEFAULT_READING);
    expect(clampReading({ scrollMode: 'voice', countdownSec: 10 })).toMatchObject({
      scrollMode: 'voice',
      countdownSec: 10,
    });
  });
});

describe('clampLayout', () => {
  it('uses the profile defaults from the plan', () => {
    expect(clampLayout(null, 'front')).toMatchObject({
      textAreaHeightPct: 40,
      backgroundDim: 0.6,
      guidePositionPct: 20,
      fontSize: 36,
    });
    expect(clampLayout(null, 'back')).toMatchObject({
      textAreaHeightPct: 30,
      textAnchor: 'bottom',
      backgroundDim: 0.25,
      guidePositionPct: 30,
      fontSize: 28,
    });
    expect(clampLayout(null, 'promptOnly')).toMatchObject({
      textAreaHeightPct: 100,
      guidePositionPct: 50,
      fontSize: 48,
      mirror: false,
    });
  });
  it('clamps every numeric field', () => {
    const l = clampLayout(
      {
        fontSize: 500,
        lineHeight: 0.2,
        marginHorizontalPct: -5,
        textAreaHeightPct: 5,
        backgroundDim: 3,
        guidePositionPct: 120,
      },
      'back',
    );
    expect(l).toMatchObject({
      fontSize: 96,
      lineHeight: 1.1,
      marginHorizontalPct: 0,
      textAreaHeightPct: 25,
      backgroundDim: 1,
      guidePositionPct: 95,
    });
  });
  it('allows mirror only in promptOnly', () => {
    expect(clampLayout({ mirror: true }, 'front').mirror).toBe(false);
    expect(clampLayout({ mirror: true }, 'back').mirror).toBe(false);
    expect(clampLayout({ mirror: true }, 'promptOnly').mirror).toBe(true);
  });
  it('pins the front profile to the top and promptOnly to full height', () => {
    expect(clampLayout({ textAnchor: 'bottom' }, 'front').textAnchor).toBe('top');
    expect(clampLayout({ textAnchor: 'top' }, 'back').textAnchor).toBe('top');
    expect(clampLayout({ textAreaHeightPct: 50 }, 'promptOnly').textAreaHeightPct).toBe(100);
  });
  it('keeps valid values', () => {
    const v = {
      ...DEFAULT_LAYOUTS.back,
      fontSize: 40,
      lineHeight: 1.8,
      textAlign: 'center' as const,
    };
    expect(clampLayout(v, 'back')).toEqual(v);
  });
});

describe('clampRecorder', () => {
  it('defaults to 1080p30, front, not mirrored', () => {
    expect(clampRecorder({ fps: 24, videoQuality: '8k', camera: 'side' })).toEqual(
      DEFAULT_RECORDER,
    );
  });
  it('keeps auto-stop and the remembered app-copy choice, rejecting junk', () => {
    expect(clampRecorder({ autoStopAtEnd: true, removeAppCopyAfterSave: 'remove' })).toMatchObject({
      autoStopAtEnd: true,
      removeAppCopyAfterSave: 'remove',
    });
    expect(clampRecorder({ autoStopAtEnd: 'yes', removeAppCopyAfterSave: 'always' })).toMatchObject(
      {
        autoStopAtEnd: false,
        removeAppCopyAfterSave: 'ask',
      },
    );
  });
});

describe('overrides and resolution', () => {
  it('drops unknown override shapes', () => {
    expect(cleanOverrides({ reading: 5, layout: { front: { fontSize: 50 }, nope: {} } })).toEqual({
      layout: { front: { fontSize: 50 } },
    });
    expect(cleanOverrides('x')).toEqual({});
  });
  it('applies a script override for its profile only, clamped', () => {
    const global = { reading: DEFAULT_READING, layout: DEFAULT_LAYOUTS.promptOnly };
    const r = resolveSettings('promptOnly', global, {
      reading: { speedWpm: 999 },
      layout: { promptOnly: { fontSize: 60 }, front: { fontSize: 20 } },
    });
    expect(r.reading.speedWpm).toBe(300);
    expect(r.layout.fontSize).toBe(60);
  });
  it('picks the profile from mode and camera', () => {
    expect(profileFor('promptOnly', 'front')).toBe('promptOnly');
    expect(profileFor('record', 'back')).toBe('back');
    expect(profileFor('record', 'front')).toBe('front');
  });
});

describe('clampAppPrefs', () => {
  it('defaults to not onboarded and analytics off, ignoring junk', () => {
    expect(clampAppPrefs(undefined)).toEqual({ onboarded: false, analyticsOptIn: false });
    expect(clampAppPrefs({ onboarded: 'yes', analyticsOptIn: 1 })).toEqual({
      onboarded: false,
      analyticsOptIn: false,
    });
    expect(clampAppPrefs({ onboarded: true, analyticsOptIn: true })).toEqual({
      onboarded: true,
      analyticsOptIn: true,
    });
  });

  it('ignores the old opt-out field: analytics stays off until the user opts in', () => {
    expect(clampAppPrefs({ onboarded: true, analyticsOptOut: false })).toEqual({
      onboarded: true,
      analyticsOptIn: false,
    });
  });
});
