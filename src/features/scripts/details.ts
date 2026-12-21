import type { TFunction } from 'i18next';

import { DEFAULT_WPM, approxReadTime, readTimeMs } from '@/lib/text';

/** "82 words, about 35 seconds", or "Empty script". */
export function scriptDetails(t: TFunction, wordCount: number): string {
  if (wordCount <= 0) return t('library.emptyScript');
  const time = approxReadTime(readTimeMs(wordCount, DEFAULT_WPM));
  return t('library.details', {
    words: t('library.words', { count: wordCount }),
    time:
      time.unit === 'seconds'
        ? t('library.aboutSeconds', { count: time.count })
        : t('library.aboutMinutes', { count: time.count }),
  });
}
