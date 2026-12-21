import { scrubBreadcrumb, scrubEvent, scrubText } from '../crashScrub';

describe('crash report scrubbing', () => {
  it('removes file URIs and absolute paths from messages', () => {
    expect(
      scrubText("File 'file:///var/mobile/Containers/Data/recordings/abc.mp4' not found"),
    ).toBe("File '<file>' not found");
    expect(scrubText('ENOENT /data/user/0/com.x/files/My Speech.txt')).toBe('ENOENT <path>');
    expect(scrubText('content://media/external/video/42 failed')).toBe('<file>');
    expect(scrubText('open "/var/mobile/My Speech.txt" failed')).toBe('open "<path>" failed');
  });

  it('drops touch and UI breadcrumbs (they carry accessibility labels, e.g. script titles)', () => {
    expect(
      scrubBreadcrumb({
        category: 'touch',
        message: 'Touch event within element: My wedding speech',
      }),
    ).toBeNull();
    expect(scrubBreadcrumb({ category: 'ui.click', message: 'x' })).toBeNull();
    expect(scrubBreadcrumb({ category: 'console', message: 'body text' })).toBeNull();
    expect(scrubBreadcrumb({ message: 'no category' })).toBeNull();
  });

  it('keeps our state-name breadcrumbs, dropping long or structured values', () => {
    expect(
      scrubBreadcrumb({
        category: 'app',
        message: 'rec_transition',
        data: {
          from: 'ready',
          to: 'countdown',
          n: 3,
          body: 'x'.repeat(200),
          nested: { a: 1 },
          uri: 'file:///a.mp4',
        },
      }),
    ).toEqual({
      category: 'app',
      message: 'rec_transition',
      data: { from: 'ready', to: 'countdown', n: 3 },
    });
  });

  it('keeps navigation as route patterns without params', () => {
    expect(
      scrubBreadcrumb({
        category: 'navigation',
        message: 'Navigated',
        data: { from: '/script/[id]?id=abc', to: '/recordings?scriptId=1' },
      }),
    ).toEqual({
      category: 'navigation',
      message: undefined,
      data: { from: '/script/[id]', to: '/recordings' },
    });
  });

  it('scrubs a whole event', () => {
    const out = scrubEvent({
      message: 'failed at file:///x/y.mp4',
      exception: {
        values: [{ type: 'Error', value: 'cannot open /storage/emulated/0/Movies/a.mp4' }],
      },
      breadcrumbs: [
        { category: 'touch', message: 'Script: Secret plan' },
        { category: 'app', message: 'take_saved', data: { camera: 'front' } },
      ],
      extra: { code: 'camera_in_use', text: 'x'.repeat(100) },
      user: { ip_address: '1.2.3.4' },
      request: { url: 'x' },
      server_name: "Delight's iPhone",
      contexts: { device: { name: "Delight's iPhone", model: 'iPhone15,2' }, os: { name: 'iOS' } },
    });
    expect(out).toEqual({
      message: 'failed at <file>',
      exception: { values: [{ type: 'Error', value: 'cannot open <path>' }] },
      breadcrumbs: [{ category: 'app', message: 'take_saved', data: { camera: 'front' } }],
      extra: { code: 'camera_in_use' },
      user: undefined,
      request: undefined,
      server_name: undefined,
      contexts: { device: { model: 'iPhone15,2' }, os: { name: 'iOS' } },
    });
  });
});
