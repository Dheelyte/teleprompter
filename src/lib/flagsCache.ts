/** File-backed cache for remote feature flags (ADR 0004). */
import { File, Paths } from 'expo-file-system';

import { initFlags, type FlagCache } from './flags';

const file = () => new File(Paths.document, 'flags.json');

export const fileFlagCache: FlagCache = {
  async read() {
    const f = file();
    if (!f.exists) return null;
    const parsed: unknown = JSON.parse(await f.text());
    if (typeof parsed !== 'object' || parsed === null) return null;
    const o = parsed as { fetchedAt?: unknown; values?: unknown };
    if (typeof o.fetchedAt !== 'number' || typeof o.values !== 'object' || o.values === null)
      return null;
    return { fetchedAt: o.fetchedAt, values: o.values };
  },
  async write(entry) {
    const f = file();
    if (!f.exists) f.create();
    await f.write(JSON.stringify(entry));
  },
};

/** Called once at launch. URL from EXPO_PUBLIC_FLAGS_URL (W9); without it, compiled defaults apply. */
export function initFlagsAtLaunch(): Promise<unknown> {
  return initFlags({
    cache: fileFlagCache,
    url: process.env.EXPO_PUBLIC_FLAGS_URL || undefined,
  }).catch(() => undefined);
}
