/**
 * Feature flags. Compiled defaults, overridable by a small remote JSON file so
 * that voice mode can be switched without a store release (ADR 0004).
 *
 * - Remote values are fetched at most once per FETCH_INTERVAL_MS and cached.
 * - The cached value is applied on the *next* launch, so a flag never flips
 *   mid-session (e.g. while recording).
 * - Unknown keys and wrong types are ignored.
 */
export type Flags = {
  voicePromptOnly: boolean;
  voiceRecording: boolean;
};

export const DEFAULT_FLAGS: Flags = {
  voicePromptOnly: false,
  voiceRecording: false,
};

export const FETCH_INTERVAL_MS = 12 * 60 * 60 * 1000;

export interface FlagCache {
  read(): Promise<{ fetchedAt: number; values: Partial<Flags> } | null>;
  write(entry: { fetchedAt: number; values: Partial<Flags> }): Promise<void>;
}

export function parseRemoteFlags(input: unknown): Partial<Flags> {
  if (typeof input !== 'object' || input === null) return {};
  const out: Partial<Flags> = {};
  const record = input as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_FLAGS) as (keyof Flags)[]) {
    const v = record[key];
    if (typeof v === typeof DEFAULT_FLAGS[key]) {
      out[key] = v as Flags[typeof key];
    }
  }
  return out;
}

let current: Flags = { ...DEFAULT_FLAGS };
let localOverrides: Partial<Flags> = {};

export function getFlags(): Readonly<Flags> {
  return { ...current, ...localOverrides };
}

export function getFlag<K extends keyof Flags>(key: K): Flags[K] {
  return getFlags()[key];
}

/** Development/Lab only: force a flag on this device. */
export function setLocalOverride<K extends keyof Flags>(key: K, value: Flags[K] | undefined): void {
  if (value === undefined) {
    const { [key]: _removed, ...rest } = localOverrides;
    localOverrides = rest;
  } else {
    localOverrides = { ...localOverrides, [key]: value };
  }
}

/** Applies the cached remote values, then refreshes the cache in the background. */
export async function initFlags(opts: {
  cache: FlagCache;
  url: string | undefined;
  now?: number;
  fetchImpl?: typeof fetch;
}): Promise<Flags> {
  const now = opts.now ?? Date.now();
  const cached = await opts.cache.read().catch(() => null);
  current = { ...DEFAULT_FLAGS, ...(cached ? parseRemoteFlags(cached.values) : {}) };
  if (opts.url && (!cached || now - cached.fetchedAt > FETCH_INTERVAL_MS)) {
    void refresh(opts.url, opts.cache, now, opts.fetchImpl ?? fetch);
  }
  return current;
}

async function refresh(url: string, cache: FlagCache, now: number, fetchImpl: typeof fetch) {
  try {
    const res = await fetchImpl(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return;
    const values = parseRemoteFlags(await res.json());
    await cache.write({ fetchedAt: now, values });
  } catch {
    // Offline or bad JSON: keep the cached values.
  }
}

/** Test helper. */
export function __resetFlagsForTests(): void {
  current = { ...DEFAULT_FLAGS };
  localOverrides = {};
}
