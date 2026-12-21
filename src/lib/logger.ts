/**
 * Minimal logger. Never pass script text, transcripts or file names to it:
 * breadcrumbs are forwarded to crash reporting.
 */
type Level = 'debug' | 'info' | 'warn' | 'error';
export type LogSink = (level: Level, event: string, data?: Record<string, LogValue>) => void;
export type LogValue = string | number | boolean | null | undefined;

const sinks = new Set<LogSink>();

export function addLogSink(sink: LogSink): () => void {
  sinks.add(sink);
  return () => sinks.delete(sink);
}

function emit(level: Level, event: string, data?: Record<string, LogValue>): void {
  if (__DEV__) {
    (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(
      `[${level}] ${event}`,
      data ?? '',
    );
  }
  sinks.forEach((s) => s(level, event, data));
}

export const logger = {
  debug: (event: string, data?: Record<string, LogValue>) => emit('debug', event, data),
  info: (event: string, data?: Record<string, LogValue>) => emit('info', event, data),
  warn: (event: string, data?: Record<string, LogValue>) => emit('warn', event, data),
  error: (event: string, data?: Record<string, LogValue>) => emit('error', event, data),
};
