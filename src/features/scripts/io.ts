import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { logger } from '@/lib/logger';

import { cleanImportedText, safeFileName } from '@/lib/text';

/** Lets the user pick a .txt file. Returns null if cancelled. */
export async function pickTextFile(): Promise<{ name: string; text: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['text/plain'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  const text = cleanImportedText(await file.text());
  // Remove the picker's cache copy; the text now lives in the database.
  try {
    if (file.exists) file.delete();
  } catch {
    logger.debug('import_cache_cleanup_failed');
  }
  return { name: asset.name, text };
}

export async function readClipboardText(): Promise<string> {
  return cleanImportedText(await Clipboard.getStringAsync());
}

/** Writes a temporary .txt file and opens the share sheet. */
export async function shareTextFile(title: string, contents: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const file = new File(Paths.cache, `${safeFileName(title)}.txt`);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(contents);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/plain', UTI: 'public.plain-text' });
  return true;
}
