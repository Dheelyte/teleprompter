/**
 * Keeps a recogniser running for a whole reading. System recognisers stop on
 * silence or after a time limit, so the manager restarts them, numbering each
 * session (the matcher treats a new session as a new transcript). Errors that
 * can't be fixed by restarting end voice mode, and the UI falls back to Auto.
 *
 * Pure logic over a small engine interface, so it is unit-tested with a fake.
 */

export type SpeechErrorCode =
  | 'aborted'
  | 'audio-capture'
  | 'interrupted'
  | 'bad-grammar'
  | 'language-not-supported'
  | 'network'
  | 'no-speech'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'busy'
  | 'client'
  | 'speech-timeout'
  | 'too-many-requests'
  | 'unknown';

export interface SpeechEngine {
  start(): void;
  stop(): void;
  abort(): void;
}

export type EngineEvents = {
  onResult(text: string, isFinal: boolean): void;
  onError(code: SpeechErrorCode): void;
  onEnd(): void;
};

/** Why voice mode stopped for good (shown to the user, then Auto takes over). */
export type FatalReason = 'permission' | 'unsupported' | 'mic_busy' | 'repeated_errors';

/** Restarting fixes these: silence, time limits, a brief interruption. */
const RESTARTABLE: ReadonlySet<SpeechErrorCode> = new Set([
  'no-speech',
  'speech-timeout',
  'aborted',
  'interrupted',
  'client',
  'unknown',
  'network',
  'too-many-requests',
]);

export function fatalReasonFor(code: SpeechErrorCode): FatalReason | null {
  if (RESTARTABLE.has(code)) return null;
  if (code === 'not-allowed' || code === 'service-not-allowed') return 'permission';
  if (code === 'language-not-supported' || code === 'bad-grammar') return 'unsupported';
  // 'audio-capture' and 'busy': another user of the microphone (e.g. the camera on some Android phones).
  return 'mic_busy';
}

export const RESTART_DELAY_MS = 150;
/** More than this many errors inside ERROR_WINDOW_MS ends voice mode. */
export const MAX_ERRORS_IN_WINDOW = 5;
export const ERROR_WINDOW_MS = 15_000;

export type SessionCallbacks = {
  /** Latest transcript of the current session (partial or final). */
  onTranscript(text: string, session: number, isFinal: boolean): void;
  onFatal(reason: FatalReason): void;
};

type Timers = {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
};

const defaultTimers: Timers = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export class SpeechSessionManager {
  private active = false;
  private session = 0;
  private errors: number[] = [];
  private restartTimer: unknown = null;
  private stoppingByUs = false;

  constructor(
    private readonly engine: SpeechEngine,
    private readonly cb: SessionCallbacks,
    private readonly timers: Timers = defaultTimers,
  ) {}

  get isActive(): boolean {
    return this.active;
  }

  get sessionNumber(): number {
    return this.session;
  }

  start(): void {
    if (this.active) return;
    this.active = true;
    this.stoppingByUs = false;
    this.errors = [];
    this.engine.start();
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.stoppingByUs = true;
    if (this.restartTimer !== null) this.timers.clearTimeout(this.restartTimer);
    this.restartTimer = null;
    this.engine.abort();
  }

  /** Wire these to the engine's events. */
  readonly events: EngineEvents = {
    onResult: (text, isFinal) => {
      if (!this.active) return;
      this.cb.onTranscript(text, this.session, isFinal);
    },
    onError: (code) => {
      if (!this.active || (code === 'aborted' && this.stoppingByUs)) return;
      const fatal = fatalReasonFor(code);
      if (fatal) return this.fail(fatal);
      const now = this.timers.now();
      this.errors = this.errors.filter((t) => now - t < ERROR_WINDOW_MS);
      this.errors.push(now);
      // Silence is normal while reading pauses; only count real errors.
      if (
        code !== 'no-speech' &&
        code !== 'speech-timeout' &&
        this.errors.length > MAX_ERRORS_IN_WINDOW
      ) {
        return this.fail('repeated_errors');
      }
      // The engine sends 'end' after an error; the restart happens there.
    },
    onEnd: () => {
      if (!this.active) return;
      this.scheduleRestart();
    },
  };

  private scheduleRestart(): void {
    if (this.restartTimer !== null) return;
    this.restartTimer = this.timers.setTimeout(() => {
      this.restartTimer = null;
      if (!this.active) return;
      this.session += 1;
      this.engine.start();
    }, RESTART_DELAY_MS);
  }

  private fail(reason: FatalReason): void {
    this.stop();
    this.cb.onFatal(reason);
  }
}
