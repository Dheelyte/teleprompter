import { analytics, durationBucket, type AnalyticsAdapter } from '../analytics';

describe('analytics', () => {
  it('buckets durations', () => {
    expect(durationBucket(10_000)).toBe('<30s');
    expect(durationBucket(60_000)).toBe('30s-2m');
    expect(durationBucket(200_000)).toBe('2-5m');
    expect(durationBucket(600_000)).toBe('5-15m');
    expect(durationBucket(2_000_000)).toBe('>15m');
  });

  it('is off until enabled, and forwards events only while enabled', () => {
    const track = jest.fn();
    const adapter: AnalyticsAdapter = { track, setEnabled: jest.fn() };
    analytics.setAdapter(adapter);
    expect(adapter.setEnabled).toHaveBeenLastCalledWith(false);
    analytics.track({ name: 'script_created' });
    expect(track).not.toHaveBeenCalled();
    analytics.setEnabled(true);
    analytics.track({ name: 'script_created' });
    analytics.setEnabled(false);
    analytics.track({ name: 'shared' });
    expect(track).toHaveBeenCalledTimes(1);
    expect(adapter.setEnabled).toHaveBeenLastCalledWith(false);
  });
});
