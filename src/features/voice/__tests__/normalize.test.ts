import { foldNumberRun, normalizeText, normalizeWords, phoneticKey } from '../normalize';

const texts = (s: string) => normalizeText(s).map((t) => t.text);

describe('normalize', () => {
  it('lowercases and strips punctuation', () => {
    expect(texts('Hello, World! (Really?)')).toEqual(['hello', 'world', 'really']);
  });
  it('removes accents', () => {
    expect(texts('Café naïve Ọ̀ṣun')).toEqual(['cafe', 'naive', 'osun']);
  });
  it('expands contractions the same way on both sides', () => {
    expect(texts("don't")).toEqual(['do', 'not']);
    expect(texts('do not')).toEqual(['do', 'not']);
    expect(texts("I'm we're they've you'll she'd can't won't let's")).toEqual(
      'i am we are they have you will she would can not will not let us'.split(' '),
    );
  });
  it('accepts curly apostrophes', () => {
    expect(texts('don\u2019t')).toEqual(['do', 'not']);
  });
  it('drops possessive apostrophes', () => {
    expect(texts("Delight's plan")).toEqual(['delights', 'plan']);
  });
  it('maps common homophones to one spelling', () => {
    expect(texts('their')).toEqual(texts('there'));
    expect(texts("they're")).toEqual(['they', 'are']);
    expect(texts('too')).toEqual(texts('to'));
    expect(texts('its')).toEqual(texts("it's"));
  });
  it('reads digits and number words the same', () => {
    expect(texts('2026')).toEqual(['2026']);
    expect(texts('twenty twenty six')).toEqual(['2026']);
    expect(texts('twenty twenty-six'.replace('-', ' '))).toEqual(['2026']);
    expect(texts('two thousand and twenty six')).toEqual(['2026']);
    expect(texts('nineteen oh five')).toEqual(['1905']);
    expect(texts('1,000 people')).toEqual(['1000', 'people']);
    expect(texts('one thousand people')).toEqual(['1000', 'people']);
    expect(texts('a hundred days')).toEqual(['100', 'days']);
    expect(texts('five people')).toEqual(['5', 'people']);
  });
  it('folds number runs', () => {
    expect(foldNumberRun(['one', 'two', 'three'])).toBe('123');
    expect(foldNumberRun(['three', 'hundred', 'forty', 'two'])).toBe('342');
    expect(foldNumberRun(['two', 'million'])).toBe('2000000');
    expect(foldNumberRun(['nineteen', 'ninety', 'nine'])).toBe('1999');
  });
  it('handles percent, ampersand and ordinals', () => {
    expect(texts('50%')).toEqual(['50', 'percent']);
    expect(texts('fifty percent')).toEqual(['50', 'percent']);
    expect(texts('salt & pepper')).toEqual(['salt', 'and', 'pepper']);
    expect(texts('1st')).toEqual(texts('first'));
  });
  it('keeps "oh" as a word when it is not part of a number', () => {
    expect(texts('Oh, hello')).toEqual(['oh', 'hello']);
  });
  it('keeps "and" outside numbers', () => {
    expect(texts('bread and butter')).toEqual(['bread', 'and', 'butter']);
    expect(texts('five and six')).toEqual(['5', 'and', '6']);
  });
  it('remembers the source word of each token', () => {
    expect(normalizeWords(["Don't", 'stop', 'twenty', 'six'])).toEqual([
      { text: 'do', source: 0 },
      { text: 'not', source: 0 },
      { text: 'stop', source: 1 },
      { text: '26', source: 2 },
    ]);
  });
  it('gives similar-sounding spellings the same phonetic key', () => {
    expect(phoneticKey('phone')).toBe(phoneticKey('fone'));
    expect(phoneticKey('colour')).toBe(phoneticKey('color'));
    expect(phoneticKey('night')).toBe(phoneticKey('nite'));
    expect(phoneticKey('cat')).not.toBe(phoneticKey('dog'));
  });
});
