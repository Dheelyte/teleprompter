import { feedbackMailto } from '../feedback';

jest.mock('expo-device', () => ({}));

describe('feedback email', () => {
  it('contains only the version, device model and OS', () => {
    const url = feedbackMailto(
      'beta@example.com',
      'Teleprompter feedback',
      { appVersion: '0.1.0', build: '7', model: 'Samsung SM-A145F', os: 'Android 14' },
      'Tell us what happened:',
    );
    expect(url.startsWith('mailto:beta%40example.com?subject=Teleprompter%20feedback&body=')).toBe(
      true,
    );
    const body = decodeURIComponent(url.split('&body=')[1] ?? '');
    expect(body).toBe(
      'Tell us what happened:\n\n\n—\nApp: 0.1.0 (7)\nDevice: Samsung SM-A145F\nOS: Android 14',
    );
  });
  it('omits a missing build number', () => {
    const body = decodeURIComponent(
      feedbackMailto(
        'a@b.c',
        's',
        { appVersion: '1', build: null, model: 'm', os: 'o' },
        'i',
      ).split('&body=')[1] ?? '',
    );
    expect(body).toContain('App: 1\n');
  });
});
