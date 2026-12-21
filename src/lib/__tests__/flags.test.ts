import {
  __resetFlagsForTests,
  DEFAULT_FLAGS,
  FETCH_INTERVAL_MS,
  getFlag,
  getFlags,
  initFlags,
  parseRemoteFlags,
  setLocalOverride,
  type FlagCache,
  type Flags,
} from '../flags';

function memoryCache(initial: { fetchedAt: number; values: Partial<Flags> } | null = null) {
  let entry = initial;
  const cache: FlagCache & { entry: () => typeof entry } = {
    read: async () => entry,
    write: async (e) => {
      entry = e;
    },
    entry: () => entry,
  };
  return cache;
}

const okFetch = (body: unknown) =>
  jest.fn(async () => ({ ok: true, json: async () => body }) as unknown as Response);

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('flags', () => {
  beforeEach(() => __resetFlagsForTests());

  it('defaults to everything off', () => {
    expect(getFlags()).toEqual(DEFAULT_FLAGS);
    expect(getFlag('voiceRecording')).toBe(false);
  });

  it('parses only known keys with the right types', () => {
    expect(parseRemoteFlags({ voicePromptOnly: true, voiceRecording: 'yes', other: true })).toEqual(
      {
        voicePromptOnly: true,
      },
    );
    expect(parseRemoteFlags(null)).toEqual({});
    expect(parseRemoteFlags([1, 2])).toEqual({});
  });

  it('applies cached values at launch and does not refetch while fresh', async () => {
    const cache = memoryCache({ fetchedAt: 1000, values: { voicePromptOnly: true } });
    const fetchImpl = okFetch({ voicePromptOnly: false });
    await initFlags({ cache, url: 'https://x/flags.json', now: 1000 + 60_000, fetchImpl });
    expect(getFlag('voicePromptOnly')).toBe(true);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('refreshes a stale cache in the background; new values apply next launch', async () => {
    const cache = memoryCache({ fetchedAt: 0, values: {} });
    const fetchImpl = okFetch({ voiceRecording: true });
    await initFlags({ cache, url: 'https://x/flags.json', now: FETCH_INTERVAL_MS + 1, fetchImpl });
    await tick();
    expect(getFlag('voiceRecording')).toBe(false);
    expect(cache.entry()?.values).toEqual({ voiceRecording: true });
    await initFlags({ cache, url: 'https://x/flags.json', now: FETCH_INTERVAL_MS + 2, fetchImpl });
    expect(getFlag('voiceRecording')).toBe(true);
  });

  it('keeps cached values when offline or the response is bad', async () => {
    const cache = memoryCache({ fetchedAt: 0, values: { voicePromptOnly: true } });
    const failing = jest.fn(async () => {
      throw new Error('offline');
    });
    await initFlags({ cache, url: 'https://x', now: FETCH_INTERVAL_MS * 2, fetchImpl: failing });
    await tick();
    expect(cache.entry()?.values).toEqual({ voicePromptOnly: true });
    const notOk = jest.fn(async () => ({ ok: false }) as Response);
    await initFlags({ cache, url: 'https://x', now: FETCH_INTERVAL_MS * 2, fetchImpl: notOk });
    await tick();
    expect(getFlag('voicePromptOnly')).toBe(true);
  });

  it('does nothing remote without a URL', async () => {
    const fetchImpl = okFetch({});
    await initFlags({ cache: memoryCache(), url: undefined, fetchImpl });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('supports local overrides for the Lab', () => {
    setLocalOverride('voicePromptOnly', true);
    expect(getFlag('voicePromptOnly')).toBe(true);
    setLocalOverride('voicePromptOnly', undefined);
    expect(getFlag('voicePromptOnly')).toBe(false);
  });
});
