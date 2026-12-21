import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Icon, radius, spacing, useTheme } from '@/ui';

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
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.flex,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
      testID="permission-gate"
    >
      <ScrollView contentContainerStyle={styles.body}>
        <AppText variant="screenTitle" accessibilityRole="header">
          {denied ? t('permissions.deniedTitle') : t('permissions.cameraTitle')}
        </AppText>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {denied ? (
            <>
              <AppText variant="body">{t('permissions.deniedBody')}</AppText>
              {missing.map((m) => (
                <View key={m} style={styles.item}>
                  <Icon
                    name={m === 'camera' ? 'videocam-outline' : 'mic-outline'}
                    color={colors.accentText}
                  />
                  <AppText variant="bodyMedium">
                    {t(m === 'camera' ? 'permissions.camera' : 'permissions.microphone')}
                  </AppText>
                </View>
              ))}
              <AppText variant="small" tone="muted">
                {t('permissions.deniedHow')}
              </AppText>
            </>
          ) : (
            <>
              <View style={styles.icons}>
                <Icon name="videocam-outline" color={colors.accentText} size={28} />
                <Icon name="mic-outline" color={colors.accentText} size={28} />
              </View>
              <AppText variant="body">{t('permissions.cameraBody')}</AppText>
            </>
          )}
        </View>
      </ScrollView>
      <View style={styles.buttons}>
        {denied ? (
          <>
            <Button
              label={t('permissions.openSettings')}
              onPress={() => void Linking.openSettings()}
              testID="open-settings"
            />
            <Button
              label={t('common.retry')}
              variant="secondary"
              onPress={onContinue}
              testID="permission-retry"
            />
          </>
        ) : (
          <Button
            label={t('permissions.continue')}
            onPress={onContinue}
            testID="permission-continue"
          />
        )}
        <Button
          label={t('permissions.notNow')}
          variant="quiet"
          onPress={onCancel}
          testID="permission-cancel"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { flexGrow: 1, justifyContent: 'center', padding: spacing.edge, gap: spacing.lg },
  card: { borderRadius: radius.card, padding: spacing.xl, gap: spacing.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 32 },
  icons: { flexDirection: 'row', gap: spacing.md },
  buttons: { paddingHorizontal: spacing.edge, gap: spacing.sm },
});
