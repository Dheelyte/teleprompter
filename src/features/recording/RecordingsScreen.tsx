import { Stack, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDuration } from '@/lib/text';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  Icon,
  LargeTitle,
  PressableScale,
  Snackbar,
  TabHeader,
  radius,
  spacing,
  useLargeTitle,
  useTheme,
  type SnackbarMessage,
} from '@/ui';

import { useRecordings, useTakeActions } from './hooks';
import type { RecordingWithScript } from './repository';
import { formatBytes } from './takeActions';

/**
 * All recordings (the Recordings tab), or one script's recordings when
 * `scriptId` is given (stacked above the editor).
 */
export function RecordingsScreen({ scriptId }: { scriptId?: string }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, totalBytes } = useRecordings(scriptId);
  const actions = useTakeActions();
  const { y, onScroll } = useLargeTitle();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);
  const dismissSnack = useCallback(() => setSnack(null), []);
  const isTab = !scriptId;

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }),
    [i18n.language],
  );
  const withFiles = (items ?? []).filter((r) => r.fileUri !== null).length;

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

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
            stopSelecting();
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
    const size = item.fileUri ? formatBytes(item.sizeBytes ?? 0) : t('recordings.onlyInGallery');
    const details = t('recordings.itemDetails', { duration, size, date });
    const isSel = selected.has(item.id);
    const where = item.galleryAssetId
      ? item.fileUri
        ? t('recordings.inGallery')
        : t('recordings.onlyInGallery')
      : t('recordings.notInGallery');
    return (
      <PressableScale
        accessibilityRole={selecting ? 'checkbox' : 'button'}
        accessibilityState={selecting ? { checked: isSel } : undefined}
        accessibilityLabel={`${t('recordings.itemLabel', { title, date, duration, size })}. ${where}`}
        onPress={() =>
          selecting
            ? toggle(item.id)
            : router.push({ pathname: '/recording/[id]', params: { id: item.id } })
        }
        onLongPress={() => {
          setSelecting(true);
          toggle(item.id);
        }}
        style={[styles.item, { backgroundColor: isSel ? colors.surfaceHigh : colors.surface }]}
        testID={`recording-${item.id}`}
      >
        <View style={[styles.tile, { backgroundColor: colors.surfaceHigh }]}>
          <Icon
            name={selecting ? (isSel ? 'checkmark-circle' : 'ellipse-outline') : 'videocam-outline'}
            color={selecting && isSel ? colors.accentText : colors.textMuted}
          />
        </View>
        <View style={styles.itemBody}>
          <AppText variant="bodyMedium" content={scriptId ? date : title} numberOfLines={1} />
          <AppText variant="small" tone="muted">
            {scriptId ? t('recordings.itemDetailsShort', { duration, size }) : details}
          </AppText>
          <View style={styles.where}>
            <Icon
              name={item.galleryAssetId ? 'images-outline' : 'phone-portrait-outline'}
              size={14}
              color={colors.textMuted}
            />
            <AppText variant="small" tone="muted">
              {where}
            </AppText>
          </View>
        </View>
      </PressableScale>
    );
  };

  const summary =
    items && items.length > 0 ? (
      <View style={[styles.summary, { backgroundColor: colors.surface }]}>
        <AppText variant="bodyMedium" style={styles.flex} testID="recordings-total">
          {t('recordings.summary', { count: withFiles, size: formatBytes(totalBytes) })}
        </AppText>
        {selecting ? null : (
          <Button
            label={t('recordings.freeUp')}
            variant="quiet"
            onPress={() => setSelecting(true)}
            testID="select-recordings"
          />
        )}
      </View>
    ) : null;

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      {isTab ? (
        <TabHeader title={t('recordings.title')} y={y} />
      ) : (
        <Stack.Screen options={{ title: t('recordings.scriptTitle') }} />
      )}
      <Animated.FlatList
        data={items ?? []}
        keyExtractor={(r) => r.id}
        renderItem={renderItem}
        onScroll={onScroll}
        scrollEventThrottle={16}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View>
            {isTab ? <LargeTitle title={t('recordings.title')} /> : null}
            {summary}
          </View>
        }
        ListEmptyComponent={
          items ? (
            <EmptyState
              icon="videocam-outline"
              text={t('recordings.empty')}
              testID="recordings-empty"
            />
          ) : undefined
        }
        contentContainerStyle={[
          styles.content,
          { paddingBottom: (isTab ? 0 : insets.bottom) + (selecting ? 96 : spacing.xl) },
        ]}
      />
      {selecting ? (
        <View
          style={[
            styles.footer,
            {
              paddingBottom: (isTab ? 0 : insets.bottom) + spacing.sm,
              backgroundColor: colors.bg,
              borderTopColor: colors.hairline,
            },
          ]}
        >
          <Button label={t('recordings.cancelSelect')} variant="quiet" onPress={stopSelecting} />
          <Button
            label={`${t('recordings.deleteSelected')} (${selected.size})`}
            variant="destructive"
            disabled={selected.size === 0}
            onPress={onBulkDelete}
            testID="bulk-delete"
          />
        </View>
      ) : null}
      <Snackbar message={snack} onDismiss={dismissSnack} />
    </View>
  );
}

function Separator() {
  return <View style={styles.sep} />;
}

/** Chip in the editor: "3 recordings". Hidden when there are none. */
export function ScriptRecordingsChip({ scriptId }: { scriptId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { items } = useRecordings(scriptId);
  if (!items || items.length === 0) return null;
  return (
    <Chip
      icon="videocam-outline"
      label={t('recordings.openCount', { count: items.length })}
      onPress={() => router.push({ pathname: '/script-recordings/[id]', params: { id: scriptId } })}
      testID="script-recordings"
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.edge },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.group,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    marginBottom: spacing.group,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.group,
    padding: spacing.md,
    gap: spacing.md,
    minHeight: 72,
  },
  tile: {
    width: 56,
    height: 56,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: { flex: 1, gap: 2 },
  where: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sep: { height: spacing.sm },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.edge,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    justifyContent: 'space-between',
  },
});
