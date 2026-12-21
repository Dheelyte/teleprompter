import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type Native = { exclude(uri: string): boolean };
const native =
  Platform.OS === 'ios' ? requireOptionalNativeModule<Native>('ExcludeFromBackup') : null;

/**
 * iOS: excludes the file/folder from iCloud backup. Android: no-op (handled by
 * backup rules in plugins/withBackupRules.js). Returns false if unavailable.
 */
export function excludeFromBackup(uri: string): boolean {
  return native?.exclude(uri) ?? false;
}
