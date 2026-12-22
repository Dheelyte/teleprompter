import { DEFAULT_LAYOUTS, DEFAULT_READING, LIMITS } from '@/features/settings';
import { fontFamilies } from '@/ui/tokens';

import { buildOverlayOptions, OVERLAY_PROFILE, speedSaveTarget } from '../options';

const labels = {
  play: 'Play',
  pause: 'Pause',
  slower: 'Slower',
  faster: 'Faster',
  close: 'Close',
  move: 'Move',
  resize: 'Resize',
  wpmUnit: 'wpm',
};
const settings = { reading: DEFAULT_READING, layout: DEFAULT_LAYOUTS[OVERLAY_PROFILE] };

describe('buildOverlayOptions', () => {
  it('passes the reading speed, front-camera layout and word count', () => {
    const o = buildOverlayOptions('Hello there, world.', settings, labels);
    expect(o).toMatchObject({
      text: 'Hello there, world.',
      wordCount: 3,
      wpm: DEFAULT_READING.speedWpm,
      minWpm: LIMITS.speedWpm.min,
      maxWpm: LIMITS.speedWpm.max,
      fontSize: DEFAULT_LAYOUTS.front.fontSize,
      lineHeight: DEFAULT_LAYOUTS.front.lineHeight,
      rtl: false,
      fontFamily: fontFamilies.reading,
      labels,
    });
  });

  it('uses the system font when the app font lacks a letter (never mixes fonts)', () => {
    expect(buildOverlayOptions('Ẹ ku àárọ̀', settings, labels).fontFamily).toBeNull();
  });

  it('marks right-to-left scripts', () => {
    expect(buildOverlayOptions('مرحبا بالعالم', settings, labels).rtl).toBe(true);
  });
});

describe('speedSaveTarget', () => {
  const reading = { ...DEFAULT_READING, speedWpm: 140 };
  it('saves nothing when the speed is unchanged', () => {
    expect(speedSaveTarget(140, reading, {})).toBeNull();
  });
  it('saves to the shared speed when the script has no speed of its own', () => {
    expect(speedSaveTarget(160, reading, {})).toBe('all');
  });
  it('saves to the script when it has its own speed', () => {
    expect(speedSaveTarget(160, reading, { reading: { speedWpm: 140 } })).toBe('script');
  });
});
