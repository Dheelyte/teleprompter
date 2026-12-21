import { createInstance, type TFunction } from 'i18next';

import en from '@/lib/i18n/locales/en.json';

import { scriptDetails } from '../details';

const i18n = createInstance();
void i18n.init({ lng: 'en', resources: { en: { translation: en } }, initAsync: false });
const t = i18n.t.bind(i18n) as TFunction;

it('describes an empty script plainly', () => {
  expect(scriptDetails(t, 0)).toBe('Empty script');
});

it('gives words and an approximate time in words, not a timer', () => {
  expect(scriptDetails(t, 82)).toBe('82 words, about 35 seconds');
  expect(scriptDetails(t, 1)).toBe('1 word, about 5 seconds');
  expect(scriptDetails(t, 420)).toBe('420 words, about 3 minutes');
});
