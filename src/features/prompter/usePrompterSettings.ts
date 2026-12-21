import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDb } from '@/db';
import {
  createSettingsRepository,
  DEFAULT_LAYOUTS,
  DEFAULT_READING,
  resolveSettings,
  type LayoutProfile,
  type LayoutSettings,
  type ReadingSettings,
  type ScriptOverrides,
} from '@/features/settings';
import { logger } from '@/lib/logger';

export type SettingsScope = 'all' | 'script';
const SAVE_DEBOUNCE_MS = 300;

type Stored = { reading: ReadingSettings; layout: LayoutSettings; overrides: ScriptOverrides };
type SaveKey = 'reading' | 'layout' | 'script';

/**
 * Loads the reading settings, the profile's layout and the script's overrides,
 * and saves changes: layout to the current profile, reading everywhere, or both
 * to this script only. Saves are debounced, with one pending write per target,
 * so quick successive changes never drop each other.
 */
export function usePrompterSettings(scriptId: string, profile: LayoutProfile) {
  const db = useDb();
  const repo = useMemo(() => createSettingsRepository(db), [db]);
  const [stored, setStored] = useState<Stored>({
    reading: DEFAULT_READING,
    layout: DEFAULT_LAYOUTS[profile],
    overrides: {},
  });
  const latest = useRef(stored);
  const [loaded, setLoaded] = useState(false);
  const pending = useRef(new Map<SaveKey, () => Promise<void>>());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const apply = useCallback((next: Stored) => {
    latest.current = next;
    setStored(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      repo.getReading(),
      repo.getLayout(profile),
      repo.getScriptOverrides(scriptId),
    ]).then(([reading, layout, overrides]) => {
      if (cancelled) return;
      apply({ reading, layout, overrides });
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [repo, profile, scriptId, apply]);

  const flush = useCallback(async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const jobs = [...pending.current.values()];
    pending.current.clear();
    for (const job of jobs) await job().catch(() => logger.warn('settings_save_failed'));
  }, []);

  useEffect(
    () => () => {
      void flush();
    },
    [flush],
  );

  const queueSave = useCallback(
    (key: SaveKey, job: () => Promise<void>) => {
      pending.current.set(key, job);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void flush(), SAVE_DEBOUNCE_MS);
    },
    [flush],
  );

  const hasOverride = (o: ScriptOverrides) => !!(o.reading || o.layout?.[profile]);
  const scope: SettingsScope = hasOverride(stored.overrides) ? 'script' : 'all';

  const resolved = useMemo(
    () =>
      resolveSettings(
        profile,
        { reading: stored.reading, layout: stored.layout },
        stored.overrides,
      ),
    [profile, stored],
  );

  const saveOverrides = useCallback(
    (overrides: ScriptOverrides) =>
      queueSave('script', () => repo.setScriptOverrides(scriptId, overrides)),
    [queueSave, repo, scriptId],
  );

  const updateReading = useCallback(
    (patch: Partial<ReadingSettings>) => {
      const cur = latest.current;
      if (hasOverride(cur.overrides)) {
        const overrides = { ...cur.overrides, reading: { ...cur.overrides.reading, ...patch } };
        apply({ ...cur, overrides });
        saveOverrides(overrides);
      } else {
        const reading = { ...cur.reading, ...patch };
        apply({ ...cur, reading });
        queueSave('reading', () => repo.setReading(reading));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hasOverride depends only on `profile`
    [apply, saveOverrides, queueSave, repo, profile],
  );

  const updateLayout = useCallback(
    (patch: Partial<LayoutSettings>) => {
      const cur = latest.current;
      if (hasOverride(cur.overrides)) {
        const overrides = {
          ...cur.overrides,
          layout: {
            ...cur.overrides.layout,
            [profile]: { ...cur.overrides.layout?.[profile], ...patch },
          },
        };
        apply({ ...cur, overrides });
        saveOverrides(overrides);
      } else {
        const layout = { ...cur.layout, ...patch };
        apply({ ...cur, layout });
        queueSave('layout', () => repo.setLayout(profile, layout));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hasOverride depends only on `profile`
    [apply, saveOverrides, queueSave, repo, profile],
  );

  /** Switch between "all scripts" and "this script only". */
  const setScope = useCallback(
    (target: SettingsScope) => {
      const cur = latest.current;
      const now = resolveSettings(
        profile,
        { reading: cur.reading, layout: cur.layout },
        cur.overrides,
      );
      if (target === 'script' && !hasOverride(cur.overrides)) {
        // Start this script's override from what is on screen now.
        const overrides: ScriptOverrides = {
          ...cur.overrides,
          reading: { ...now.reading },
          layout: { ...cur.overrides.layout, [profile]: { ...now.layout } },
        };
        apply({ ...cur, overrides });
        saveOverrides(overrides);
      } else if (target === 'all' && hasOverride(cur.overrides)) {
        apply({ ...cur, overrides: {} });
        pending.current.delete('script');
        queueSave('script', () => repo.clearScriptOverrides(scriptId));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hasOverride depends only on `profile`
    [apply, saveOverrides, queueSave, repo, scriptId, profile],
  );

  return {
    loaded,
    reading: resolved.reading,
    layout: resolved.layout,
    scope,
    setScope,
    updateReading,
    updateLayout,
    flush,
  };
}
