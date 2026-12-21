import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { crashReporting } from '@/lib/crashReporting';
import { logger } from '@/lib/logger';

import { openAppDb } from './expoDb';
import type { Db } from './types';

const DbContext = createContext<Db | null>(null);

type Props = {
  children: ReactNode;
  /** Runs once after the database is open and migrated (e.g. purge old deleted scripts). */
  onReady?: (db: Db) => Promise<void>;
  fallback: ReactNode;
  renderError: (retry: () => void) => ReactNode;
};

export function DbProvider({ children, onReady, fallback, renderError }: Props) {
  const [db, setDb] = useState<Db | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    openAppDb()
      .then(async (opened) => {
        await onReady?.(opened).catch((e: unknown) => {
          logger.warn('db_on_ready_failed');
          crashReporting.captureException(e);
        });
        if (!cancelled) setDb(opened);
      })
      .catch((e: unknown) => {
        logger.error('db_open_failed');
        crashReporting.captureException(e);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, onReady]);

  if (failed) {
    return renderError(() => {
      setFailed(false);
      setAttempt((a) => a + 1);
    });
  }
  if (!db) return fallback;
  return <DbContext.Provider value={db}>{children}</DbContext.Provider>;
}

export function useDb(): Db {
  const db = useContext(DbContext);
  if (!db) throw new Error('useDb outside DbProvider');
  return db;
}
