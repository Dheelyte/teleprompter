import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button, fontSize, spacing, useTheme } from '@/ui';

import type { Permission } from './machine';

/**
 * Shown before the system prompt (explain), and after a refusal (what's missing
 * + Open Settings).
 */
export function PermissionGate({
  missing,
  denied,
  onContinue,
  onCancel,
}: {
  missing: Permission[];
  denied: boolean;
  onContinue: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]} testID="permission-gate">
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {denied ? t('permissions.deniedTitle') : t('permissions.cameraTitle')}
      </Text>
      {denied ? (
        <>
          <Text style={[styles.body, { color: colors.text }]}>{t('permissions.deniedBody')}</Text>
          {missing.map((m) => (
            <Text key={m} style={[styles.item, { color: colors.text }]}>
              • {t(m === 'camera' ? 'permissions.camera' : 'permissions.microphone')}
            </Text>
          ))}
          <Text style={[styles.body, { color: colors.textMuted }]}>
            {t('permissions.deniedHow')}
          </Text>
          <Button
            label={t('permissions.openSettings')}
            onPress={() => void Linking.openSettings()}
            testID="open-settings"
          />
          <Button label={t('common.retry')} variant="secondary" onPress={onContinue} />
        </>
      ) : (
        <>
          <Text style={[styles.body, { color: colors.text }]}>{t('permissions.cameraBody')}</Text>
          <Button
            label={t('permissions.continue')}
            onPress={onContinue}
            testID="permission-continue"
          />
        </>
      )}
      <Button label={t('permissions.notNow')} variant="secondary" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
  title: { fontSize: fontSize.xl, fontWeight: '700' },
  body: { fontSize: fontSize.md, lineHeight: 22 },
  item: { fontSize: fontSize.md },
});
