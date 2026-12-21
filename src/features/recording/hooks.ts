import Constants from 'expo-constants';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDb } from '@/db';
import { createSettingsRepository, type RecorderSettings } from '@/features/settings';
import { analytics } from '@/lib/analytics';
import { logger } from '@/lib/logger';

import { expoFileOps } from './expoFileOps';
import { expoGallery } from './expoGallery';
import { createRecordingsRepository, type RecordingWithScript } from './repository';
import {
  deleteTake,
  deleteTakes,
  removeAppCopy,
  saveToGallery,
  type SaveResult,
} from './takeActions';

/** Tiny change bus so lists refresh after saves and deletes. */
const listeners = new Set<() => void>();
export function notifyRecordingsChanged() {
  listeners.forEach((l) => l());
}

export const ALBUM_NAME = Constants.expoConfig?.name ?? 'Teleprompter';

export function useRecordingsRepository() {
  const db = useDb();
  return useMemo(() => createRecordingsRepository(db), [db]);
}

function useChanged(fn: () => void) {
  useEffect(() => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, [fn]);
}

export function useRecordings(scriptId?: string) {
  const repo = useRecordingsRepository();
  const [data, setData] = useState<{ items: RecordingWithScript[] | null; totalBytes: number }>({
    items: null,
    totalBytes: 0,
  });
  const seq = useRef(0);
  const reload = useCallback(() => {
    const mine = ++seq.current;
    Promise.all([scriptId ? repo.listForScript(scriptId) : repo.list(), repo.totalBytes()])
      .then(([items, totalBytes]) => {
        if (mine === seq.current) setData({ items, totalBytes });
      })
      .catch(() => logger.warn('recordings_list_failed'));
  }, [repo, scriptId]);
  useEffect(reload, [reload]);
  useChanged(reload);
  return { ...data, reload };
}

/** Recordings per script id; refreshes when recordings change. */
export function useRecordingCounts(): ReadonlyMap<string, number> {
  const repo = useRecordingsRepository();
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(new Map());
  const seq = useRef(0);
  const reload = useCallback(() => {
    const mine = ++seq.current;
    repo
      .countsByScript()
      .then((m) => {
        if (mine === seq.current) setCounts(m);
      })
      .catch(() => logger.warn('recording_counts_failed'));
  }, [repo]);
  useEffect(reload, [reload]);
  useChanged(reload);
  return counts;
}

export function useRecording(id: string) {
  const repo = useRecordingsRepository();
  const [rec, setRec] = useState<RecordingWithScript | null | undefined>(undefined);
  const reload = useCallback(() => {
    repo
      .get(id)
      .then(setRec)
      .catch(() => setRec(null));
  }, [repo, id]);
  useEffect(reload, [reload]);
  useChanged(reload);
  return rec;
}

export function useRecorderSettings() {
  const db = useDb();
  const repo = useMemo(() => createSettingsRepository(db), [db]);
  const [settings, setSettings] = useState<RecorderSettings | null>(null);
  useEffect(() => {
    void repo.getRecorder().then(setSettings);
  }, [repo]);
  const update = useCallback(
    (patch: Partial<RecorderSettings>) => {
      setSettings((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch };
        void repo.setRecorder(next);
        return next;
      });
    },
    [repo],
  );
  return { settings, update };
}

export function useTakeActions() {
  const repo = useRecordingsRepository();
  return useMemo(
    () => ({
      save: async (id: string): Promise<SaveResult> => {
        const r = await saveToGallery(expoGallery, repo, id, ALBUM_NAME);
        if (r.kind === 'saved') analytics.track({ name: 'saved_to_gallery' });
        notifyRecordingsChanged();
        return r;
      },
      removeCopy: async (id: string) => {
        const ok = await removeAppCopy(expoGallery, expoFileOps, repo, id);
        if (ok) analytics.track({ name: 'app_copy_removed' });
        notifyRecordingsChanged();
        return ok;
      },
      share: async (uri: string) => {
        if (!(await Sharing.isAvailableAsync())) return false;
        await Sharing.shareAsync(uri, { mimeType: 'video/mp4', UTI: 'public.mpeg-4' });
        analytics.track({ name: 'shared' });
        return true;
      },
      remove: async (id: string) => {
        await deleteTake(expoFileOps, repo, id);
        notifyRecordingsChanged();
      },
      removeMany: async (ids: string[]) => {
        const n = await deleteTakes(expoFileOps, repo, ids);
        notifyRecordingsChanged();
        return n;
      },
    }),
    [repo],
  );
}
