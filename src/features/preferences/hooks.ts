import { useCallback, useEffect, useMemo, useState } from 'react';

import { useDb } from '@/db';
import {
  createSettingsRepository,
  type AppPrefs,
  type LayoutProfile,
  type LayoutSettings,
  type ReadingSettings,
  type RecorderSettings,
} from '@/features/settings';
import { analytics } from '@/lib/analytics';

export function useSettingsRepository() {
  const db = useDb();
  return useMemo(() => createSettingsRepository(db), [db]);
}

export function useAppPrefs() {
  const repo = useSettingsRepository();
  const [prefs, setPrefs] = useState<AppPrefs | null>(null);
  useEffect(() => {
    repo
      .getAppPrefs()
      .then(setPrefs)
      .catch(() => setPrefs({ onboarded: true, analyticsOptOut: false }));
  }, [repo]);
  const update = useCallback(
    async (patch: Partial<AppPrefs>) => {
      const next = { ...(prefs ?? (await repo.getAppPrefs())), ...patch };
      setPrefs(next);
      if (patch.analyticsOptOut !== undefined) analytics.setEnabled(!next.analyticsOptOut);
      await repo.setAppPrefs(next);
    },
    [prefs, repo],
  );
  return { prefs, update };
}

/** Global defaults for the Settings screen: reading, one layout profile, recorder. */
export function useDefaults(profile: LayoutProfile) {
  const repo = useSettingsRepository();
  const [reading, setReading] = useState<ReadingSettings | null>(null);
  const [layout, setLayout] = useState<LayoutSettings | null>(null);
  const [recorder, setRecorder] = useState<RecorderSettings | null>(null);
  useEffect(() => {
    void Promise.all([repo.getReading(), repo.getLayout(profile), repo.getRecorder()]).then(
      ([r, l, rec]) => {
        setReading(r);
        setLayout(l);
        setRecorder(rec);
      },
    );
  }, [repo, profile]);
  return {
    reading,
    layout,
    recorder,
    updateReading: (p: Partial<ReadingSettings>) => {
      if (!reading) return;
      const next = { ...reading, ...p };
      setReading(next);
      void repo.setReading(next);
    },
    updateLayout: (p: Partial<LayoutSettings>) => {
      if (!layout) return;
      const next = { ...layout, ...p };
      setLayout(next);
      void repo.setLayout(profile, next);
    },
    updateRecorder: (p: Partial<RecorderSettings>) => {
      if (!recorder) return;
      const next = { ...recorder, ...p };
      setRecorder(next);
      void repo.setRecorder(next);
    },
  };
}
