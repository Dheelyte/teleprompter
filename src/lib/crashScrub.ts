/**
 * Keeps script text, transcripts, file names and media out of crash reports
 * (standing rule 7). Allowlist-based: anything not known to be safe is dropped.
 * Pure, with structural types, so it is tested without Sentry.
 */
import type { LogValue } from './logger';

type Crumb = {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
  type?: string;
  level?: string;
  timestamp?: number;
};

/** Our own log events, plus navigation (route names only). Touch/UI crumbs carry labels → dropped. */
const ALLOWED_CATEGORIES = new Set(['app', 'navigation', 'app.lifecycle', 'device.orientation']);

// File names can contain spaces, so a match runs to the closing quote or the end of the line
// (over-scrubbing the rest of a message is the safe failure).
const FILE_URI = /(?:file|content|ph|assets-library):\/\/[^'"\n]*/gi;
const ABS_PATH = /\/(?:var|private|data|storage|Users|sdcard|mnt)\/[^'"\n]*/g;
const QUERY = /\?[^\s'")]*/g;

/** Removes file URIs and absolute paths from free text (error messages). */
export function scrubText(s: string): string {
  return s.replace(FILE_URI, '<file>').replace(ABS_PATH, '<path>');
}

function safeData(data: Record<string, unknown> | undefined): Record<string, LogValue> | undefined {
  if (!data) return undefined;
  const out: Record<string, LogValue> = {};
  for (const [k, v] of Object.entries(data)) {
    // Our logger only sends short codes, numbers and booleans; drop anything long or structured.
    if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[k] = v;
    else if (typeof v === 'string' && v.length <= 40 && !FILE_URI.test(v)) out[k] = v;
    FILE_URI.lastIndex = 0;
  }
  return out;
}

export function scrubBreadcrumb<T extends Crumb>(crumb: T): T | null {
  if (!crumb.category || !ALLOWED_CATEGORIES.has(crumb.category)) return null;
  if (crumb.category === 'navigation') {
    // Keep route patterns only: drop params and query strings.
    const from = crumb.data?.from;
    const to = crumb.data?.to;
    const strip = (v: unknown) => (typeof v === 'string' ? v.replace(QUERY, '') : undefined);
    return { ...crumb, message: undefined, data: { from: strip(from), to: strip(to) } };
  }
  return {
    ...crumb,
    message: crumb.message ? scrubText(crumb.message) : crumb.message,
    data: safeData(crumb.data),
  };
}

type ExceptionValue = { type?: string; value?: string; stacktrace?: unknown; mechanism?: unknown };
type ScrubbableEvent = {
  message?: string;
  exception?: { values?: ExceptionValue[] };
  breadcrumbs?: Crumb[];
  extra?: Record<string, unknown>;
  user?: unknown;
  request?: unknown;
  contexts?: Record<string, unknown>;
  server_name?: string;
};

export function scrubEvent<T extends ScrubbableEvent>(event: T): T {
  const contexts = { ...event.contexts };
  const device = contexts.device;
  if (device && typeof device === 'object') {
    // The device's user-chosen name ("Delight's iPhone") is personal.
    const { name: _name, ...rest } = device as Record<string, unknown>;
    contexts.device = rest;
  }
  return {
    ...event,
    message: event.message ? scrubText(event.message) : event.message,
    exception: event.exception
      ? {
          ...event.exception,
          values: event.exception.values?.map((v) => ({
            ...v,
            value: v.value ? scrubText(v.value) : v.value,
          })),
        }
      : event.exception,
    breadcrumbs: event.breadcrumbs
      ?.map((b) => scrubBreadcrumb(b))
      .filter((b): b is NonNullable<typeof b> => b !== null),
    extra: safeData(event.extra),
    user: undefined,
    request: undefined,
    server_name: undefined,
    contexts,
  };
}
