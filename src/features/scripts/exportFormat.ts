import type { Script } from './repository';

/** Plain-text backup of all scripts. Human readable; one block per script. */
export function formatExportAll(scripts: Pick<Script, 'title' | 'body'>[], header: string): string {
  const blocks = scripts.map((s) => `===== ${s.title} =====\n\n${s.body.trimEnd()}\n`);
  return `${header}\n\n${blocks.join('\n')}`;
}

/** Title for an imported file: its name without the extension. */
export function titleFromFileName(name: string | null | undefined, fallback: string): string {
  const base = (name ?? '').replace(/\.[^./\\]+$/, '').trim();
  return base || fallback;
}

/** "Title (copy)", "Title (copy 2)", … based on existing titles. */
export function copyTitle(title: string, existing: readonly string[], word: string): string {
  const taken = new Set(existing);
  const first = `${title} (${word})`;
  if (!taken.has(first)) return first;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${title} (${word} ${i})`;
    if (!taken.has(candidate)) return candidate;
  }
  return first;
}
