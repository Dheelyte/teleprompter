import { DEFAULT_LAYOUTS } from '@/features/settings';

import {
  formatRemaining,
  LOW_STORAGE_BYTES,
  maxFileSizeBytes,
  recorderWarnings,
  remainingRecordingMs,
  RESERVE_BYTES,
} from '../budget';
import { textAreaRect } from '../layout';

jest.mock('expo-sqlite', () => ({}));

const GB = 1024 ** 3;

describe('recording budget', () => {
  it('estimates remaining time from free space', () => {
    const ms = remainingRecordingMs(2 * GB, '1080p', 30);
    expect(ms / 60_000).toBeGreaterThan(10);
    expect(ms / 60_000).toBeLessThan(20);
    expect(remainingRecordingMs(2 * GB, '4k', 60)).toBeLessThan(ms);
    expect(remainingRecordingMs(RESERVE_BYTES - 1, '720p', 30)).toBe(0);
  });
  it('limits the file size to free space minus a reserve', () => {
    expect(maxFileSizeBytes(GB)).toBe(GB - RESERVE_BYTES);
    expect(maxFileSizeBytes(0)).toBe(0);
  });
  it('warns below 500 MB and blocks when under 10 s remain', () => {
    const base = {
      batteryLevel: 0.8,
      charging: false,
      quality: '1080p' as const,
      fps: 30 as const,
    };
    expect(recorderWarnings({ ...base, freeBytes: 2 * GB })).toEqual([]);
    expect(recorderWarnings({ ...base, freeBytes: LOW_STORAGE_BYTES - 1 })).toEqual([
      'low_storage',
    ]);
    expect(recorderWarnings({ ...base, freeBytes: RESERVE_BYTES + 1000 })).toEqual(['no_storage']);
    expect(recorderWarnings({ ...base, freeBytes: null })).toEqual([]);
  });
  it('warns below 10% battery unless charging or unknown', () => {
    const base = { freeBytes: 2 * GB, quality: '1080p' as const, fps: 30 as const };
    expect(recorderWarnings({ ...base, batteryLevel: 0.09, charging: false })).toEqual([
      'low_battery',
    ]);
    expect(recorderWarnings({ ...base, batteryLevel: 0.09, charging: true })).toEqual([]);
    expect(recorderWarnings({ ...base, batteryLevel: -1, charging: false })).toEqual([]);
    expect(recorderWarnings({ ...base, batteryLevel: 0.1, charging: false })).toEqual([]);
  });
  it('formats remaining time', () => {
    expect(formatRemaining(45_000)).toEqual({ value: 45, unit: 's' });
    expect(formatRemaining(12 * 60_000 + 5000)).toEqual({ value: 12, unit: 'min' });
    expect(formatRemaining(65 * 60_000)).toEqual({ value: 1, unit: 'h', minutes: 5 });
  });
});

describe('textAreaRect', () => {
  const screen = { width: 400, height: 800 };
  const insets = { top: 40, bottom: 20, left: 0, right: 0 };

  it('front portrait: a band at the top, below the notch', () => {
    expect(
      textAreaRect({
        profile: 'front',
        layout: DEFAULT_LAYOUTS.front,
        screen,
        insets,
        lensSide: 'top',
      }),
    ).toEqual({
      top: 40,
      left: 0,
      width: 400,
      height: Math.round(740 * 0.4),
    });
  });
  it('front landscape: a full-height column on the lens side', () => {
    const land = { width: 800, height: 400 };
    const li = { top: 0, bottom: 10, left: 44, right: 44 };
    const left = textAreaRect({
      profile: 'front',
      layout: DEFAULT_LAYOUTS.front,
      screen: land,
      insets: li,
      lensSide: 'left',
    });
    expect(left).toEqual({ top: 0, left: 44, width: Math.round(712 * 0.45), height: 390 });
    const right = textAreaRect({
      profile: 'front',
      layout: DEFAULT_LAYOUTS.front,
      screen: land,
      insets: li,
      lensSide: 'right',
    });
    expect(right.left + right.width).toBe(800 - 44);
  });
  it('back: a strip at the bottom by default, or at the top', () => {
    const bottom = textAreaRect({
      profile: 'back',
      layout: DEFAULT_LAYOUTS.back,
      screen,
      insets,
      lensSide: 'top',
    });
    expect(bottom).toEqual({
      top: 40 + 740 - Math.round(740 * 0.3),
      left: 0,
      width: 400,
      height: Math.round(740 * 0.3),
    });
    const top = textAreaRect({
      profile: 'back',
      layout: { ...DEFAULT_LAYOUTS.back, textAnchor: 'top' },
      screen,
      insets,
      lensSide: 'top',
    });
    expect(top.top).toBe(40);
  });
  it('back landscape stays a bottom strip (the reader holds the phone)', () => {
    const r = textAreaRect({
      profile: 'back',
      layout: DEFAULT_LAYOUTS.back,
      screen: { width: 800, height: 400 },
      insets,
      lensSide: 'left',
    });
    expect(r.width).toBe(800);
    expect(r.top + r.height).toBe(400 - 20);
  });
});
