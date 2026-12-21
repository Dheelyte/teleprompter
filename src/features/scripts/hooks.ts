import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useDb } from '@/db';
import { logger } from '@/lib/logger';

import { Autosaver, type AutosaveStatus } from './autosave';
import { createScriptsRepository, type Script, type ScriptSummary } from './repository';
import { countWords } from '@/lib/text';

// Tiny change bus so lists refresh after edits made on other screens.
const listeners = new Set<() => void>();
export function notifyScriptsChanged(): void {
  listeners.forEach((l) => l());
}
function useScriptsChanged(fn: () => void) {
  useEffect(() => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, [fn]);
}

export function useScriptsRepository() {
  const db = useDb();
  return useMemo(() => createScriptsRepository(db), [db]);
}

function useAsyncList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[] | null>(null);
  const seq = useRef(0);
  const refresh = useCallback(() => {
    const mine = ++seq.current;
    load()
      .then((r) => {
        if (mine === seq.current) setItems(r);
      })
      .catch(() => logger.warn('scripts_list_failed'));
  }, [load]);
  useEffect(refresh, [refresh]);
  useScriptsChanged(refresh);
  return { items, refresh };
}

export function useScriptList(query: string) {
  const repo = useScriptsRepository();
  const load = useCallback(() => repo.list(query), [repo, query]);
  return useAsyncList<ScriptSummary>(load);
}

export function useDeletedScripts() {
  const repo = useScriptsRepository();
  const load = useCallback(() => repo.listDeleted(), [repo]);
  return useAsyncList<ScriptSummary>(load);
}

export type EditorDraft = { title: string; body: string };

/**
 * Loads a script for editing and autosaves it: 800 ms after typing stops,
 * on blur (call flush), when the app goes to the background, and on unmount.
 */
export function useScriptEditor(id: string) {
  const repo = useScriptsRepository();
  const [script, setScript] = useState<Script | null | undefined>(undefined);
  const [status, setStatus] = useState<AutosaveStatus>('saved');
  const [wordCount, setWordCount] = useState(0);
  const [hasText, setHasText] = useState(false);
  const draft = useRef<EditorDraft>({ title: '', body: '' });
  const countTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const saver = useMemo(
    () =>
      new Autosaver<EditorDraft>(async (d) => {
        const ok = await repo.update(id, d);
        if (!ok) throw new Error('script missing');
        notifyScriptsChanged();
      }),
    [repo, id],
  );

  useEffect(() => saver.onStatus(setStatus), [saver]);

  useEffect(() => {
    let cancelled = false;
    void repo.get(id).then((s) => {
      if (cancelled) return;
      setScript(s);
      if (s) {
        draft.current = { title: s.title, body: s.body };
        setWordCount(s.wordCount);
        setHasText(s.body.trim().length > 0);
        void repo.markOpened(id).then(notifyScriptsChanged);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [repo, id]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void saver.flush();
    });
    const latest = draft;
    return () => {
      sub.remove();
      void saver.flush().finally(() => {
        saver.dispose();
        // A new script left with no title and no text is discarded when the
        // user leaves the editor; it doesn't go to Recently deleted.
        const { title, body } = latest.current;
        if (!title.trim() && !body.trim()) {
          void repo
            .discardIfEmpty(id)
            .then((gone) => {
              if (gone) notifyScriptsChanged();
            })
            .catch(() => logger.warn('discard_empty_failed'));
        }
      });
    };
  }, [saver, repo, id]);

  const scheduleCount = useCallback((body: string) => {
    setHasText(body.trim().length > 0);
    if (countTimer.current) clearTimeout(countTimer.current);
    // Counting 20,000 words takes a few ms; do it off the keystroke path.
    countTimer.current = setTimeout(() => setWordCount(countWords(body)), 250);
  }, []);

  useEffect(
    () => () => {
      if (countTimer.current) clearTimeout(countTimer.current);
    },
    [],
  );

  const setTitle = useCallback(
    (title: string) => {
      draft.current = { ...draft.current, title };
      saver.change(draft.current);
    },
    [saver],
  );

  const setBody = useCallback(
    (body: string) => {
      draft.current = { ...draft.current, body };
      saver.change(draft.current);
      scheduleCount(body);
    },
    [saver, scheduleCount],
  );

  /** Replace the body (e.g. paste or import into an existing script) and save now. */
  const replaceBody = useCallback(
    async (body: string) => {
      setBody(body);
      await saver.flush();
    },
    [saver, setBody],
  );

  const flush = useCallback(() => saver.flush(), [saver]);

  return {
    script,
    status,
    wordCount,
    draft,
    setTitle,
    setBody,
    replaceBody,
    flush,
    isEmpty: !hasText,
  };
}
