import { getLocales } from 'expo-localization';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { analytics, durationBucket } from '@/lib/analytics';
import { logger } from '@/lib/logger';

import { contextualStrings } from './availability';
import { VoiceMatcher } from './matcher';
import {
  checkSpeechAvailability,
  createExpoSpeechEngine,
  requestSpeechPermission,
} from './speech/expoSpeech';
import { SpeechSessionManager, type FatalReason } from './speech/session';
import { createStatusStore } from './statusStore';

export type VoiceFallbackReason = FatalReason | 'unavailable' | 'no_on_device' | 'locale_missing';

const TICK_MS = 250;

/**
 * Voice-paced scrolling. The matcher runs here on the JS thread; only the
 * target offset goes to the UI thread (`onFollow`), where the engine moves
 * there smoothly. Any failure calls `onFallback` and the screen switches to
 * Auto; recording is never blocked.
 */
export function useVoiceFollow(opts: {
  body: string;
  /** Maps a display word index to the scroll offset that puts its line on the guide line. */
  wordToOffset: (word: number) => number;
  wordAtOffset: (offset: number) => number;
  onFollow: (offset: number) => void;
  onFallback: (reason: VoiceFallbackReason) => void;
  recording: boolean;
}) {
  const { body, recording } = opts;
  const status = useMemo(() => createStatusStore(), []);
  const matcher = useMemo(() => VoiceMatcher.fromBody(body), [body]);
  const latest = useRef(opts);
  useEffect(() => {
    latest.current = opts;
  });
  const run = useRef<{
    manager: SpeechSessionManager;
    dispose: () => void;
    timer: ReturnType<typeof setInterval>;
    startedAt: number;
  } | null>(null);
  const lastWord = useRef<number | null>(null);

  const stop = useCallback(
    (next: 'off' | 'paused' = 'off') => {
      const r = run.current;
      if (!r) {
        status.set(next);
        return;
      }
      run.current = null;
      clearInterval(r.timer);
      r.manager.stop();
      r.dispose();
      analytics.track({
        name: 'voice_session_ended',
        durationBucket: durationBucket(Date.now() - r.startedAt),
        lostTrackingCount: matcher.lostTrackingCount,
      });
      status.set(next);
    },
    [matcher, status],
  );

  const fail = useCallback(
    (reason: VoiceFallbackReason) => {
      logger.warn('voice_fallback', { reason });
      stop('off');
      latest.current.onFallback(reason);
    },
    [stop],
  );

  const start = useCallback(async () => {
    if (run.current) return;
    status.set('starting');
    const avail = await checkSpeechAvailability(getLocales().map((l) => l.languageTag));
    if (!avail.ok) return fail(avail.reason);
    if (!(await requestSpeechPermission().catch(() => false))) return fail('permission');

    const handleTranscript = (text: string, session: number) => {
      const u = matcher.update(text, Date.now(), session);
      if (u.targetWord !== null && u.targetWord !== lastWord.current) {
        lastWord.current = u.targetWord;
        latest.current.onFollow(latest.current.wordToOffset(u.targetWord));
      }
      status.set(u.status === 'lost' ? 'listening' : 'following');
    };
    let managerRef: SpeechSessionManager | null = null;
    const engine = createExpoSpeechEngine(
      { locale: avail.locale, contextualStrings: contextualStrings(body), recording },
      () => managerRef!.events,
    );
    const manager = new SpeechSessionManager(engine, {
      onTranscript: (text, session) => handleTranscript(text, session),
      onFatal: (reason) => fail(reason),
    });
    managerRef = manager;
    const timer = setInterval(() => {
      const u = matcher.tick(Date.now());
      if (u.status === 'lost') status.set('listening');
      else if (u.status === 'tracking' || u.status === 'silent') status.set('following');
    }, TICK_MS);
    run.current = { manager, dispose: engine.dispose, timer, startedAt: Date.now() };
    try {
      manager.start();
      status.set('following');
    } catch {
      fail('unavailable');
    }
  }, [body, recording, matcher, status, fail]);

  /** The user dragged the text: continue matching from there. */
  const seekToOffset = useCallback(
    (offset: number) => {
      matcher.seekToWord(latest.current.wordAtOffset(offset));
      lastWord.current = null;
    },
    [matcher],
  );

  useEffect(() => () => stop('off'), [stop]);

  return { status, start, stop, seekToOffset };
}
