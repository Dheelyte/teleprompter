import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { analytics } from '@/lib/analytics';
import { logger } from '@/lib/logger';
import {
  ActionList,
  AppText,
  BottomSheet,
  EmptyState,
  Fab,
  IconButton,
  LargeTitle,
  SearchField,
  Snackbar,
  TabHeader,
  spacing,
  useLargeTitle,
  useTheme,
  type SnackbarMessage,
} from '@/ui';

import { copyTitle, formatExportAll, titleFromFileName } from '../exportFormat';
import { notifyScriptsChanged, useScriptList, useScriptsRepository } from '../hooks';
import { pickTextFile, readClipboardText, shareTextFile } from '../io';
import type { ScriptSummary } from '../repository';
import { ScriptListItem } from './ScriptListItem';

let snackId = 0;
const NO_COUNTS: ReadonlyMap<string, number> = new Map();
/** Space kept below the list and snackbar for the floating New script button. */
const FAB_CLEARANCE = 84;

export function LibraryScreen({
  recordingCounts = NO_COUNTS,
}: {
  recordingCounts?: ReadonlyMap<string, number>;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const repo = useScriptsRepository();
  const { y, onScroll } = useLargeTitle();
  const [query, setQuery] = useState('');
  const { items } = useScriptList(query);
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);
  const [sheet, setSheet] = useState<'new' | 'menu' | null>(null);
  const dismissSnack = useCallback(() => setSnack(null), []);
  const closeSheet = useCallback(() => setSheet(null), []);

  const open = useCallback(
    (id: string) => router.push({ pathname: '/script/[id]', params: { id } }),
    [router],
  );

  // New scripts start with an empty title (the editor shows "Untitled script"),
  // so one left empty is discarded when the editor closes.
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
      const base = item.title.trim() || t('library.untitled');
      await repo.duplicate(item.id, copyTitle(base, titles, t('library.copyWord')));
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
        text: t('library.deleted', { title: item.title.trim() || t('library.untitled') }),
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
      await createAndOpen(titleFromFileName(picked.name, ''), picked.text);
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
    await createAndOpen('', text);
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

  const noScripts = items !== null && items.length === 0 && !query;

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TabHeader
        title={t('library.title')}
        y={y}
        right={
          <IconButton
            icon="ellipsis-horizontal"
            label={t('common.more')}
            onPress={() => setSheet('menu')}
            testID="library-menu"
          />
        }
      />
      <Animated.FlatList
        testID="script-list"
        data={items ?? []}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => (
          <ScriptListItem
            item={item}
            recordingCount={recordingCounts.get(item.id) ?? 0}
            onOpen={open}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        )}
        itemLayoutAnimation={LinearTransition.duration(200)}
        onScroll={onScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={
          <View style={styles.header}>
            <LargeTitle title={t('library.title')} />
            {noScripts ? null : (
              <SearchField
                testID="search-input"
                value={query}
                onChangeText={setQuery}
                placeholder={t('library.searchPlaceholder')}
                accessibilityLabel={t('library.searchLabel')}
                clearLabel={t('library.clearSearch')}
              />
            )}
          </View>
        }
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          items === null ? undefined : query ? (
            <AppText variant="body" tone="muted" style={styles.noResults}>
              {t('library.noResults', { query })}
            </AppText>
          ) : (
            <EmptyState
              icon="document-text-outline"
              text={t('library.emptyLine')}
              testID="library-empty"
            />
          )
        }
        contentContainerStyle={styles.content}
        initialNumToRender={10}
        maxToRenderPerBatch={12}
        windowSize={11}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />

      <Fab
        label={t('library.newScript')}
        onPress={() => setSheet('new')}
        testID="new-script"
        style={styles.fab}
      />
      <Snackbar
        message={snack}
        onDismiss={dismissSnack}
        bottomOffset={FAB_CLEARANCE - spacing.lg}
      />

      {sheet === 'new' ? (
        <BottomSheet
          title={t('library.newSheetTitle')}
          onClose={closeSheet}
          closeLabel={t('common.close')}
          testID="new-script-sheet"
        >
          {(close) => (
            <ActionList
              items={[
                {
                  key: 'blank',
                  icon: 'create-outline',
                  label: t('library.blank'),
                  description: t('library.blankDesc'),
                  testID: 'new-blank',
                  onPress: () => {
                    close();
                    void createAndOpen('');
                  },
                },
                {
                  key: 'paste',
                  icon: 'clipboard-outline',
                  label: t('library.paste'),
                  description: t('library.pasteDesc'),
                  testID: 'new-paste',
                  onPress: () => {
                    close();
                    void onPasteNew();
                  },
                },
                {
                  key: 'import',
                  icon: 'document-attach-outline',
                  label: t('library.import'),
                  description: t('library.importDesc'),
                  testID: 'new-import',
                  onPress: () => {
                    close();
                    void onImport();
                  },
                },
              ]}
            />
          )}
        </BottomSheet>
      ) : null}

      {sheet === 'menu' ? (
        <BottomSheet
          onClose={closeSheet}
          closeLabel={t('common.close')}
          testID="library-menu-sheet"
        >
          {(close) => (
            <ActionList
              items={[
                {
                  key: 'deleted',
                  icon: 'trash-outline',
                  label: t('library.recentlyDeleted'),
                  testID: 'recently-deleted',
                  onPress: () => {
                    close();
                    router.push('/deleted');
                  },
                },
                {
                  key: 'export',
                  icon: 'share-outline',
                  label: t('library.exportAll'),
                  testID: 'export-all',
                  onPress: () => {
                    close();
                    void onExportAll();
                  },
                },
              ]}
            />
          )}
        </BottomSheet>
      ) : null}
    </View>
  );
}

function Separator() {
  return <View style={styles.sep} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: spacing.md, marginBottom: spacing.lg },
  content: { paddingHorizontal: spacing.edge, paddingBottom: FAB_CLEARANCE + spacing.lg },
  sep: { height: spacing.md },
  noResults: { paddingVertical: spacing.xl, textAlign: 'center' },
  fab: { position: 'absolute', right: spacing.edge, bottom: spacing.lg },
});
