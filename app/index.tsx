import { Link, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { LAB_ENABLED } from '@/lib/env';
import { Button, spacing, useTheme } from '@/ui';

export default function Home() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('home.title') }} />
      <Text style={{ color: colors.textMuted }}>{t('home.placeholder')}</Text>
      {LAB_ENABLED ? (
        <Link href="/lab" asChild>
          <Button label={t('home.openLab')} variant="secondary" />
        </Link>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
});
