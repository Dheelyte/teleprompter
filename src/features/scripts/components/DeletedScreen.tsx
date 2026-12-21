import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { Button, Snackbar, fontSize, spacing, useTheme, type SnackbarMessage } from '@/ui';

import { notifyScriptsChanged, useDeletedScripts, useScriptsRepository } from '../hooks';
import { PURGE_AFTER_MS, type ScriptSummary } from '../repository';

const DAY = 24 * 60 * 60 * 1000;
let snackId = 0;

export function DeletedScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const repo = useScriptsRepository();
  const { items } = useDeletedScripts();
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);
  const [now] = useState(() => Date.now());
  const dismiss = useCallback(() => setSnack(null), []);

  const restore = async (item: ScriptSummary) => {
    await repo.restore(item.id);
    notifyScriptsChanged();
    setSnack({ id: ++snackId, text: t('deleted.restored', { title: item.title }) });
  };

  const deleteForever = (item: ScriptSummary) => {
    Alert.alert(t('deleted.confirmTitle'), t('deleted.confirmBody', { title: item.title }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('deleted.deleteForever'),
        style: 'destructive',
        onPress: () => void repo.deletePermanently(item.id).then(notifyScriptsChanged),
      },
    ]);
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('deleted.title') }} />
      <FlatList
        testID="deleted-list"
        data={items ?? []}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={
          <Text style={[styles.explain, { color: colors.textMuted }]}>{t('deleted.explain')}</Text>
        }
        ListEmptyComponent={
          items ? (
            <Text style={[styles.explain, { color: colors.textMuted }]}>{t('deleted.empty')}</Text>
          ) : undefined
        }
        renderItem={({ item }) => {
          const left = Math.max(0, Math.ceil(((item.deletedAt ?? 0) + PURGE_AFTER_MS - now) / DAY));
          return (
            <View
              style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
              testID={`deleted-${item.id}`}
            >
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={{ color: colors.textMuted }}>
                {t('deleted.daysLeft', { count: left })}
              </Text>
              <View style={styles.buttons}>
                <Button
                  testID={`restore-${item.id}`}
                  label={t('common.restore')}
                  accessibilityLabel={`${t('common.restore')}: ${item.title}`}
                  onPress={() => void restore(item)}
                />
                <Button
                  testID={`delete-forever-${item.id}`}
                  label={t('deleted.deleteForever')}
                  accessibilityLabel={`${t('deleted.deleteForever')}: ${item.title}`}
                  variant="danger"
                  onPress={() => deleteForever(item)}
                />
              </View>
            </View>
          );
        }}
      />
      <Snackbar message={snack} onDismiss={dismiss} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  explain: { padding: spacing.lg, fontSize: fontSize.sm },
  row: { padding: spacing.lg, gap: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontSize: fontSize.md, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
