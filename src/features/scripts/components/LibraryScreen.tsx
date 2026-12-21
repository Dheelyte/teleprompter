import { Stack, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { analytics } from '@/lib/analytics';
import { logger } from '@/lib/logger';
import {
  Button,
  MIN_TOUCH,
  Snackbar,
  fontSize,
  radius,
  spacing,
  useTheme,
  type SnackbarMessage,
} from '@/ui';

import { copyTitle, formatExportAll, titleFromFileName } from '../exportFormat';
import { notifyScriptsChanged, useScriptList, useScriptsRepository } from '../hooks';
import { pickTextFile, readClipboardText, shareTextFile } from '../io';
import type { ScriptSummary } from '../repository';
import { ScriptListItem } from './ScriptListItem';

let snackId = 0;

export function LibraryScreen({ labLink }: { labLink?: React.ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const repo = useScriptsRepository();
  const [query, setQuery] = useState('');
  const { items } = useScriptList(query);
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);
  const dismissSnack = useCallback(() => setSnack(null), []);

  const open = useCallback(
    (id: string) => router.push({ pathname: '/script/[id]', params: { id } }),
    [router],
  );

  const createAndOpen = useCallback(
    async (title: string, body = '') => {
      const s = await repo.create({ title, body });
      analytics.track({ name: 'script_created' });
      notifyScriptsChanged();
      open(s.id);
    },
    [repo, open],
  );

  const onDuplicate = useCallback(
    async (item: ScriptSummary) => {
      const titles = (await repo.list()).map((s) => s.title);
      await repo.duplicate(item.id, copyTitle(item.title, titles, t('library.copyWord')));
      notifyScriptsChanged();
      setSnack({ id: ++snackId, text: t('library.duplicated') });
    },
    [repo, t],
  );

  const onDelete = useCallback(
    async (item: ScriptSummary) => {
      await repo.softDelete(item.id);
      notifyScriptsChanged();
      setSnack({
        id: ++snackId,
        text: t('library.deleted', { title: item.title }),
        actionLabel: t('common.undo'),
        onAction: () => {
          void repo.restore(item.id).then(notifyScriptsChanged);
        },
      });
    },
    [repo, t],
  );

  const onImport = useCallback(async () => {
    try {
      const picked = await pickTextFile();
      if (!picked) return;
      await createAndOpen(titleFromFileName(picked.name, t('library.untitled')), picked.text);
    } catch {
      logger.warn('import_failed');
      Alert.alert(t('library.importFailed'));
    }
  }, [createAndOpen, t]);

  const onPasteNew = useCallback(async () => {
    const text = await readClipboardText();
    if (!text.trim()) {
      setSnack({ id: ++snackId, text: t('library.clipboardEmpty') });
      return;
    }
    await createAndOpen(t('library.untitled'), text);
  }, [createAndOpen, t]);

  const onExportAll = useCallback(async () => {
    const all = await repo.all();
    const date = new Date().toISOString().slice(0, 10);
    const ok = await shareTextFile(
      `${t('library.exportFileName')} ${date}`,
      formatExportAll(all, t('library.exportHeader', { date })),
    );
    if (!ok) setSnack({ id: ++snackId, text: t('library.shareUnavailable') });
  }, [repo, t]);

  const empty = items !== null && items.length === 0;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('library.title') }} />
      <View style={styles.header}>
        <TextInput
          testID="search-input"
          accessibilityLabel={t('library.searchLabel')}
          placeholder={t('library.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          clearButtonMode="while-editing"
          autoCorrect={false}
          style={[
            styles.search,
            { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border },
          ]}
        />
        <View style={styles.buttons}>
          <Button
            testID="new-script"
            label={t('library.newScript')}
            accessibilityHint={t('library.newScriptHint')}
            onPress={() => void createAndOpen(t('library.untitled'))}
          />
          <Button
            testID="paste-new"
            label={t('library.pasteNew')}
            variant="secondary"
            onPress={() => void onPasteNew()}
          />
          <Button
            testID="import-txt"
            label={t('library.importTxt')}
            variant="secondary"
            onPress={() => void onImport()}
          />
        </View>
      </View>

      {empty && !query ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('library.emptyTitle')}</Text>
          <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
            {t('library.emptyBody')}
          </Text>
          <Button
            testID="add-sample"
            label={t('library.addSample')}
            variant="secondary"
            onPress={() => void createAndOpen(t('sample.title'), t('sample.body'))}
          />
        </View>
      ) : (
        <FlatList
          testID="script-list"
          data={items ?? []}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => (
            <ScriptListItem
              item={item}
              onOpen={open}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
            />
          )}
          ListEmptyComponent={
            query ? (
              <Text style={[styles.noResults, { color: colors.textMuted }]}>
                {t('library.noResults', { query })}
              </Text>
            ) : undefined
          }
          initialNumToRender={15}
          maxToRenderPerBatch={20}
          windowSize={11}
          removeClippedSubviews
          keyboardShouldPersistTaps="handled"
        />
      )}

      <View
        style={[
          styles.footer,
          { paddingBottom: insets.bottom + spacing.sm, borderColor: colors.border },
        ]}
      >
        <Button
          testID="recently-deleted"
          label={t('library.recentlyDeleted')}
          variant="secondary"
          onPress={() => router.push('/deleted')}
        />
        <Button
          testID="export-all"
          label={t('library.exportAll')}
          variant="secondary"
          onPress={() => void onExportAll()}
        />
        {labLink}
      </View>
      <Snackbar message={snack} onDismiss={dismissSnack} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: spacing.lg, gap: spacing.md },
  search: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.md,
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  emptyTitle: { fontSize: fontSize.lg, fontWeight: '700' },
  emptyBody: { fontSize: fontSize.md, textAlign: 'center' },
  noResults: { padding: spacing.xl, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
