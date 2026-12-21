import { Stack, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDuration } from '@/lib/text';
import {
  Button,
  MIN_TOUCH,
  Segmented,
  Snackbar,
  spacing,
  useTheme,
  type SnackbarMessage,
} from '@/ui';

import { useRecorderSettings, useRecordings, useTakeActions } from './hooks';
import type { RecordingWithScript } from './repository';
import { formatBytes } from './takeActions';

export function RecordingsScreen({ scriptId }: { scriptId?: string }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, totalBytes } = useRecordings(scriptId);
  const actions = useTakeActions();
  const recorder = useRecorderSettings();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const dateFmt = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const onBulkDelete = () => {
    const ids = [...selected];
    if (ids.length === 0) return;
    Alert.alert(t('recordings.bulkDeleteTitle', { count: ids.length }), t('review.deleteBody'), [
      { text: t('review.cancel'), style: 'cancel' },
      {
        text: t('review.delete'),
        style: 'destructive',
        onPress: () =>
          void actions.removeMany(ids).then((n) => {
            setSelected(new Set());
            setSelecting(false);
            setSnack({ id: Date.now(), text: t('recordings.deleted', { count: n }) });
          }),
      },
    ]);
  };

  const renderItem = ({ item }: { item: RecordingWithScript }) => {
    const title =
      item.scriptId === null || item.scriptTitle === null
        ? t('recordings.scriptDeleted')
        : item.scriptTitle || t('recordings.untitled');
    const date = dateFmt.format(new Date(item.createdAt));
    const duration = item.durationMs !== null ? formatDuration(item.durationMs) : '–';
    const size = item.fileUri ? formatBytes(item.sizeBytes ?? 0) : t('review.appCopyRemoved');
    const isSel = selected.has(item.id);
    return (
      <Pressable
        accessibilityRole={selecting ? 'checkbox' : 'button'}
        accessibilityState={selecting ? { checked: isSel } : undefined}
        accessibilityLabel={t('recordings.itemLabel', { title, date, duration, size })}
        onPress={() =>
          selecting
            ? toggle(item.id)
            : router.push({ pathname: '/recording/[id]', params: { id: item.id } })
        }
        onLongPress={() => {
          setSelecting(true);
          toggle(item.id);
        }}
        style={({ pressed }) => [
          styles.item,
          {
            borderColor: colors.border,
            backgroundColor: isSel ? colors.surface : pressed ? colors.surface : colors.background,
          },
        ]}
        testID={`recording-${item.id}`}
      >
        {selecting ? (
          <Text style={[styles.check, { color: colors.primary }]}>{isSel ? '☑' : '☐'}</Text>
        ) : null}
        <View style={styles.itemBody}>
          <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
            {scriptId ? date : title}
          </Text>
          <Text style={[styles.itemMeta, { color: colors.textMuted }]}>
            {scriptId ? '' : `${date} · `}
            {duration} · {size}
            {item.galleryAssetId ? ` · ${t('review.inGallery')}` : ''}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{ title: scriptId ? t('recordings.scriptTitle') : t('recordings.title') }}
      />
      <FlatList
        data={items ?? []}
        keyExtractor={(r) => r.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.total, { color: colors.text }]} testID="recordings-total">
              {t('recordings.total', { size: formatBytes(totalBytes) })}
            </Text>
            {!scriptId && recorder.settings ? (
              <>
                <Segmented
                  label={t('recordings.afterSave')}
                  value={recorder.settings.removeAppCopyAfterSave}
                  options={[
                    { label: t('recordings.afterSaveAsk'), value: 'ask' },
                    { label: t('recordings.afterSaveRemove'), value: 'remove' },
                    { label: t('recordings.afterSaveKeep'), value: 'keep' },
                  ]}
                  onChange={(v) => recorder.update({ removeAppCopyAfterSave: v })}
                />
                <View style={styles.switchRow}>
                  <Text style={[styles.flex, { color: colors.text }]}>
                    {t('recordings.autoStop')}
                  </Text>
                  <Switch
                    value={recorder.settings.autoStopAtEnd}
                    onValueChange={(v) => recorder.update({ autoStopAtEnd: v })}
                    accessibilityLabel={t('recordings.autoStop')}
                    testID="auto-stop-switch"
                  />
                </View>
              </>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          items ? (
            <Text style={[styles.empty, { color: colors.textMuted }]}>{t('recordings.empty')}</Text>
          ) : undefined
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
      />
      {items && items.length > 0 ? (
        <View
          style={[
            styles.footer,
            {
              paddingBottom: insets.bottom + spacing.sm,
              borderColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}
        >
          {selecting ? (
            <>
              <Button
                label={t('recordings.cancelSelect')}
                variant="secondary"
                onPress={() => {
                  setSelecting(false);
                  setSelected(new Set());
                }}
              />
              <Button
                label={`${t('recordings.deleteSelected')} (${selected.size})`}
                variant="danger"
                disabled={selected.size === 0}
                onPress={onBulkDelete}
                testID="bulk-delete"
              />
            </>
          ) : (
            <Button
              label={t('recordings.select')}
              variant="secondary"
              onPress={() => setSelecting(true)}
              testID="select-recordings"
            />
          )}
        </View>
      ) : null}
      <Snackbar message={snack} onDismiss={() => setSnack(null)} />
    </View>
  );
}

/** Link shown in the editor: "3 recordings". Hidden when there are none. */
export function ScriptRecordingsLink({ scriptId }: { scriptId: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const { items } = useRecordings(scriptId);
  if (!items || items.length === 0) return null;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/recordings', params: { scriptId } })}
      style={styles.link}
      testID="script-recordings"
    >
      <Text style={{ color: colors.primary, fontWeight: '600' }}>
        {t('recordings.openCount', { count: items.length })}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: spacing.lg, gap: spacing.md },
  total: { fontSize: 16, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: spacing.md },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 64,
    gap: spacing.md,
  },
  check: { fontSize: 22 },
  itemBody: { flex: 1, gap: 2 },
  itemTitle: { fontSize: 17, fontWeight: '600' },
  itemMeta: { fontSize: 14 },
  empty: { textAlign: 'center', padding: spacing.xl },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center' },
});
