import { pickLocale } from '../speech/expoSpeech';
import {
  fatalReasonFor,
  MAX_ERRORS_IN_WINDOW,
  RESTART_DELAY_MS,
  SpeechSessionManager,
} from '../speech/session';

jest.mock('expo-speech-recognition', () => ({ ExpoSpeechRecognitionModule: {} }));

function setup() {
  let now = 0;
  const timers: { fn: () => void; at: number }[] = [];
  const engine = { start: jest.fn(), stop: jest.fn(), abort: jest.fn() };
  const transcripts: [string, number, boolean][] = [];
  const fatal: string[] = [];
  const m = new SpeechSessionManager(
    engine,
    { onTranscript: (t, s, f) => transcripts.push([t, s, f]), onFatal: (r) => fatal.push(r) },
    {
      now: () => now,
      setTimeout: (fn, ms) => {
        const h = { fn, at: now + ms };
        timers.push(h);
        return h;
      },
      clearTimeout: (h) => {
        const i = timers.indexOf(h as (typeof timers)[number]);
        if (i >= 0) timers.splice(i, 1);
      },
    },
  );
  const advance = (ms: number) => {
    now += ms;
    for (const t of [...timers]) {
      if (t.at <= now) {
        timers.splice(timers.indexOf(t), 1);
        t.fn();
      }
    }
  };
  return { m, engine, transcripts, fatal, advance };
}

describe('SpeechSessionManager', () => {
  it('passes transcripts with the session number', () => {
    const { m, transcripts } = setup();
    m.start();
    m.events.onResult('hello', false);
    expect(transcripts).toEqual([['hello', 0, false]]);
  });
  it('restarts after the recogniser ends, as a new session', () => {
    const { m, engine, transcripts, advance } = setup();
    m.start();
    m.events.onEnd();
    advance(RESTART_DELAY_MS);
    expect(engine.start).toHaveBeenCalledTimes(2);
    m.events.onResult('again', false);
    expect(transcripts.at(-1)).toEqual(['again', 1, false]);
  });
  it('restarts after silence errors without giving up', () => {
    const { m, engine, fatal, advance } = setup();
    m.start();
    for (let i = 0; i < 20; i++) {
      m.events.onError('no-speech');
      m.events.onEnd();
      advance(RESTART_DELAY_MS);
    }
    expect(fatal).toEqual([]);
    expect(engine.start).toHaveBeenCalledTimes(21);
  });
  it('gives up after repeated real errors', () => {
    const { m, fatal, advance } = setup();
    m.start();
    for (let i = 0; i <= MAX_ERRORS_IN_WINDOW; i++) {
      m.events.onError('client');
      m.events.onEnd();
      advance(RESTART_DELAY_MS);
    }
    expect(fatal).toEqual(['repeated_errors']);
    expect(m.isActive).toBe(false);
  });
  it('ends at once on permission, language and busy-microphone errors', () => {
    for (const [code, reason] of [
      ['not-allowed', 'permission'],
      ['language-not-supported', 'unsupported'],
      ['audio-capture', 'mic_busy'],
      ['busy', 'mic_busy'],
    ] as const) {
      const { m, fatal, engine } = setup();
      m.start();
      m.events.onError(code);
      expect(fatal).toEqual([reason]);
      expect(engine.abort).toHaveBeenCalled();
    }
  });
  it('ignores its own abort and anything after stop', () => {
    const { m, engine, fatal, transcripts, advance } = setup();
    m.start();
    m.stop();
    m.events.onError('aborted');
    m.events.onEnd();
    m.events.onResult('late', true);
    advance(1000);
    expect(fatal).toEqual([]);
    expect(transcripts).toEqual([]);
    expect(engine.start).toHaveBeenCalledTimes(1);
  });
  it('cancels a pending restart on stop', () => {
    const { m, engine, advance } = setup();
    m.start();
    m.events.onEnd();
    m.stop();
    advance(1000);
    expect(engine.start).toHaveBeenCalledTimes(1);
  });
  it('classifies errors', () => {
    expect(fatalReasonFor('speech-timeout')).toBeNull();
    expect(fatalReasonFor('interrupted')).toBeNull();
    expect(fatalReasonFor('service-not-allowed')).toBe('permission');
  });
});

describe('pickLocale', () => {
  it('prefers the device region when installed', () => {
    expect(pickLocale(['en-US', 'en-NG', 'fr-FR'], ['en-NG'])).toBe('en-NG');
  });
  it('falls back to US then UK English, then any English', () => {
    expect(pickLocale(['en_GB', 'en_US'], ['en-NG'])).toBe('en_US');
    expect(pickLocale(['en-GB'], ['en-NG'])).toBe('en-GB');
    expect(pickLocale(['en-AU', 'de-DE'], ['de-DE'])).toBe('en-AU');
  });
  it('returns null without English', () => {
    expect(pickLocale(['fr-FR'], ['fr-FR'])).toBeNull();
  });
});
