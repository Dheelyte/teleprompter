import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  EmptyState,
  Snackbar,
  radius,
  spacing,
  useTheme,
  type SnackbarMessage,
} from '@/ui';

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
  const name = (item: ScriptSummary) => item.title.trim() || t('library.untitled');

  const restore = async (item: ScriptSummary) => {
    await repo.restore(item.id);
    notifyScriptsChanged();
    setSnack({ id: ++snackId, text: t('deleted.restored', { title: name(item) }) });
  };

  const deleteForever = (item: ScriptSummary) => {
    Alert.alert(t('deleted.confirmTitle'), t('deleted.confirmBody', { title: name(item) }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('deleted.deleteForever'),
        style: 'destructive',
        onPress: () => void repo.deletePermanently(item.id).then(notifyScriptsChanged),
      },
    ]);
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ title: t('deleted.title') }} />
      <FlatList
        testID="deleted-list"
        data={items ?? []}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          items && items.length > 0 ? (
            <AppText variant="small" tone="muted" style={styles.explain}>
              {t('deleted.explain')}
            </AppText>
          ) : undefined
        }
        ListEmptyComponent={
          items ? <EmptyState icon="trash-outline" text={t('deleted.empty')} /> : undefined
        }
        renderItem={({ item }) => {
          const left = Math.max(0, Math.ceil(((item.deletedAt ?? 0) + PURGE_AFTER_MS - now) / DAY));
          return (
            <View
              style={[styles.card, { backgroundColor: colors.surface }]}
              testID={`deleted-${item.id}`}
            >
              {item.firstLine ? (
                <AppText variant="cardPreview" content={item.firstLine} numberOfLines={2} />
              ) : null}
              <AppText variant="bodyMedium" tone="muted" content={name(item)} numberOfLines={1} />
              <AppText variant="small" tone="muted">
                {t('deleted.daysLeft', { count: left })}
              </AppText>
              <View style={styles.buttons}>
                <Button
                  testID={`restore-${item.id}`}
                  label={t('common.restore')}
                  accessibilityLabel={`${t('common.restore')}: ${name(item)}`}
                  icon="arrow-undo-outline"
                  variant="quiet"
                  onPress={() => void restore(item)}
                />
                <Button
                  testID={`delete-forever-${item.id}`}
                  label={t('deleted.deleteForever')}
                  accessibilityLabel={`${t('deleted.deleteForever')}: ${name(item)}`}
                  variant="destructive"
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

function Separator() {
  return <View style={styles.sep} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.edge, paddingBottom: spacing.xxl },
  explain: { paddingVertical: spacing.md },
  card: { borderRadius: radius.card, padding: spacing.edge, gap: spacing.xs },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    marginHorizontal: -spacing.md,
  },
  sep: { height: spacing.md },
});
