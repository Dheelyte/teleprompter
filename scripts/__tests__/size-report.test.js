/* global describe, it, expect */
const { compare, parse, LIMIT_BYTES } = require('../size-report');

const csv =
  'date,platform,version,bytes\n2027-01-01,android,0.1.0,30000000\n2027-01-01,ios,0.1.0,40000000\n';

describe('size report', () => {
  it('parses rows', () => {
    expect(parse(csv)).toHaveLength(2);
  });
  it('compares with the previous build of the same platform', () => {
    expect(compare(parse(csv), 'android', 31_000_000)).toMatchObject({
      delta: 1_000_000,
      flagged: false,
    });
    expect(compare(parse(csv), 'ios', 40_000_000 + LIMIT_BYTES + 1)).toMatchObject({
      flagged: true,
    });
  });
  it('does not flag the first build', () => {
    expect(compare([], 'ios', 1)).toEqual({ delta: 0, flagged: false, previous: null });
  });
});
