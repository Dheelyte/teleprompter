import { getFlags } from '@/lib/flags';

/** Voice is offered per context (ADR 0004): prompt-only and recording have separate flags. */
export function voiceAllowed(context: 'promptOnly' | 'record'): boolean {
  const f = getFlags();
  return context === 'record' ? f.voiceRecording : f.voicePromptOnly;
}

/** Up to `max` distinctive words from the script, to bias the recogniser. */
export function contextualStrings(body: string, max = 100): string[] {
  const counts = new Map<string, number>();
  for (const raw of body.split(/\s+/)) {
    const w = raw.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    if (w.length < 6) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[0].length - a[0].length || b[1] - a[1])
    .slice(0, max)
    .map(([w]) => w);
}
