/**
 * Crash-reporting adapter. Inert until EXPO_PUBLIC_SENTRY_DSN is set.
 * Sentry is loaded lazily so that it costs nothing when there is no DSN.
 * Session replay and screenshot attachments stay off (standing rule 7).
 */
import { scrubBreadcrumb, scrubEvent } from './crashScrub';
import { addLogSink, type LogValue } from './logger';

export interface CrashReporter {
  captureException(error: unknown, context?: Record<string, LogValue>): void;
  breadcrumb(category: string, message: string, data?: Record<string, LogValue>): void;
}

let sendTestEvent: (() => string) | null = null;

const noop: CrashReporter = { captureException: () => undefined, breadcrumb: () => undefined };
let reporter: CrashReporter = noop;

export function initCrashReporting(
  dsn: string | undefined = process.env.EXPO_PUBLIC_SENTRY_DSN,
): boolean {
  if (!dsn) return false;
  // Loaded only when a DSN exists, so the module is never initialised otherwise.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Sentry = require('@sentry/react-native') as typeof import('@sentry/react-native');
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    enableAutoPerformanceTracing: false,
    enableUserInteractionTracing: false,
    // iOS native SDK would otherwise include accessibility identifiers.
    reportAccessibilityIdentifier: false,
    // Allowlist: our own state-name breadcrumbs and route patterns only (src/lib/crashScrub.ts).
    beforeBreadcrumb: (crumb) => scrubBreadcrumb(crumb),
    beforeSend: (event) => scrubEvent(event),
  });
  sendTestEvent = () =>
    Sentry.captureException(new Error('Teleprompter test event'), { extra: { kind: 'test' } });
  reporter = {
    captureException: (error, context) => Sentry.captureException(error, { extra: context }),
    breadcrumb: (category, message, data) => Sentry.addBreadcrumb({ category, message, data }),
  };
  addLogSink((level, event, data) => {
    if (level !== 'debug') reporter.breadcrumb('app', event, data);
  });
  return true;
}

export const crashReporting = {
  /** Lab: sends one test event so its fields can be inspected (Stage 4). Returns the event id, or null with no DSN. */
  sendTestEvent: (): string | null => sendTestEvent?.() ?? null,
  captureException: (error: unknown, context?: Record<string, LogValue>) =>
    reporter.captureException(error, context),
  breadcrumb: (category: string, message: string, data?: Record<string, LogValue>) =>
    reporter.breadcrumb(category, message, data),
};
