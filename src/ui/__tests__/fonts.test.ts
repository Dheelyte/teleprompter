import path from 'path';

import { familyCovers, fontFor } from '../fonts';
import coverage from '../fontCoverage.json';
import { fontFamilies } from '../tokens';

// The generator is plain Node; Jest can require it directly.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { computeCoverage } = require('../../../scripts/gen-font-coverage.js') as {
  computeCoverage: (dir: string) => unknown;
};

const READING = fontFamilies.reading;
const DISPLAY = fontFamilies.display;

it('fontCoverage.json matches the bundled font files (run scripts/gen-font-coverage.js)', () => {
  expect(computeCoverage(path.resolve(__dirname, '../../../assets/fonts'))).toEqual(coverage);
});

it('uses the brand fonts for English and accented Latin', () => {
  expect(fontFor(READING, 'Good evening, and welcome. à á è é ì í ò ó ù ú')).toBe(READING);
  expect(fontFor(DISPLAY, 'Scripts 0:35')).toBe(DISPLAY);
});

it('falls back to the system font for the whole text when a letter is missing', () => {
  // Atkinson has no dot-below letters; Barlow has Ẹ/Ọ but no Ṣ or hooked letters.
  expect(fontFor(READING, 'Ẹ ku irọlẹ')).toBeUndefined();
  expect(fontFor(DISPLAY, 'Ẹ ọ')).toBe(DISPLAY);
  expect(fontFor(DISPLAY, 'Ṣé')).toBeUndefined();
  expect(fontFor(DISPLAY, 'Ɓ ɗ Ƙ')).toBeUndefined();
  expect(fontFor(READING, 'مرحبا')).toBeUndefined();
});

it('ignores line breaks, joiners and variation selectors', () => {
  expect(familyCovers('atkinson', 'one\ntwo\u200d\ufe0f')).toBe(true);
});

it('checks long scripts without caching them', () => {
  const long = 'word '.repeat(2000);
  expect(fontFor(READING, long)).toBe(READING);
  expect(fontFor(READING, `${long}ṣ`)).toBeUndefined();
});

it('leaves unknown families alone', () => {
  expect(fontFor('System', 'ṣ')).toBe('System');
});
