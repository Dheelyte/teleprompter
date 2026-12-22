import type { Db } from '@/db';

import {
  clampAppPrefs,
  clampLayout,
  clampReading,
  clampRecorder,
  cleanOverrides,
  type AppPrefs,
  type LayoutProfile,
  type LayoutSettings,
  type ReadingSettings,
  type RecorderSettings,
  type ScriptOverrides,
} from './model';

const KEY = {
  app: 'app',
  reading: 'reading',
  recorder: 'recorder',
  layout: (p: LayoutProfile) => `layout:${p}`,
  script: (id: string) => `script:${id}`,
};

function parse(json: string | undefined): unknown {
  if (json === undefined) return undefined;
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return undefined;
  }
}

export function createSettingsRepository(db: Db) {
  async function read(key: string): Promise<unknown> {
    const row = await db.first<{ json: string }>('SELECT json FROM settings WHERE key = ?', [key]);
    return parse(row?.json);
  }
  async function write(key: string, value: unknown): Promise<void> {
    await db.run(
      'INSERT INTO settings (key, json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET json = excluded.json',
      [key, JSON.stringify(value)],
    );
  }

  return {
    getReading: async (): Promise<ReadingSettings> => clampReading(await read(KEY.reading)),
    setReading: (v: ReadingSettings) => write(KEY.reading, clampReading(v)),
    getLayout: async (p: LayoutProfile): Promise<LayoutSettings> =>
      clampLayout(await read(KEY.layout(p)), p),
    setLayout: (p: LayoutProfile, v: LayoutSettings) => write(KEY.layout(p), clampLayout(v, p)),
    getAppPrefs: async (): Promise<AppPrefs> => clampAppPrefs(await read(KEY.app)),
    setAppPrefs: (v: AppPrefs) => write(KEY.app, clampAppPrefs(v)),
    getRecorder: async (): Promise<RecorderSettings> => clampRecorder(await read(KEY.recorder)),
    setRecorder: (v: RecorderSettings) => write(KEY.recorder, clampRecorder(v)),
    getScriptOverrides: async (id: string): Promise<ScriptOverrides> =>
      cleanOverrides(await read(KEY.script(id))),
    setScriptOverrides: (id: string, v: ScriptOverrides) =>
      write(KEY.script(id), cleanOverrides(v)),
    clearScriptOverrides: async (id: string) => {
      await db.run('DELETE FROM settings WHERE key = ?', [KEY.script(id)]);
    },
    /**
     * "Reset all settings": reading, layouts, recorder options and every
     * per-script override go back to their defaults, and usage statistics go
     * back to off. Scripts, recordings, onboarding state and internal caches
     * (e.g. flags) are untouched. One transaction, so it's all or nothing.
     */
    resetAll: async (): Promise<void> => {
      const app = clampAppPrefs(await read(KEY.app));
      await db.transaction(async (tx) => {
        await tx.run(
          "DELETE FROM settings WHERE key IN (?, ?) OR key LIKE 'layout:%' OR key LIKE 'script:%'",
          [KEY.reading, KEY.recorder],
        );
        await tx.run(
          'INSERT INTO settings (key, json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET json = excluded.json',
          [KEY.app, JSON.stringify(clampAppPrefs({ ...app, analyticsOptIn: false }))],
        );
      });
    },
    /** Generic JSON storage for small app state (e.g. the flags cache). */
    readRaw: read,
    writeRaw: write,
  };
}

export type SettingsRepository = ReturnType<typeof createSettingsRepository>;
