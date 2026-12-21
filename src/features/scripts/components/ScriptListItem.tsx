import { memo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { MIN_TOUCH, fontSize, spacing, useTheme } from '@/ui';

import type { ScriptSummary } from '../repository';
import { DEFAULT_WPM, formatDuration, isRtl, readTimeMs } from '@/lib/text';

type Props = {
  item: ScriptSummary;
  onOpen: (id: string) => void;
  onDuplicate: (item: ScriptSummary) => void;
  onDelete: (item: ScriptSummary) => void;
};

function ScriptListItemImpl({ item, onOpen, onDuplicate, onDelete }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const swipeRef = useRef<SwipeableMethods>(null);
  const words = t('library.words', { count: item.wordCount });
  const time = t('library.readTime', {
    time: formatDuration(readTimeMs(item.wordCount, DEFAULT_WPM)),
    wpm: DEFAULT_WPM,
  });
  const rtl = isRtl(item.firstLine);

  const renderActions = () => (
    <View style={styles.actions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('common.duplicate')}: ${item.title}`}
        testID={`duplicate-${item.id}`}
        style={[styles.action, { backgroundColor: colors.primary }]}
        onPress={() => {
          swipeRef.current?.close();
          onDuplicate(item);
        }}
      >
        <Text style={[styles.actionText, { color: colors.onPrimary }]}>
          {t('common.duplicate')}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('common.delete')}: ${item.title}`}
        testID={`delete-${item.id}`}
        style={[styles.action, { backgroundColor: colors.danger }]}
        onPress={() => {
          swipeRef.current?.close();
          onDelete(item);
        }}
      >
        <Text style={[styles.actionText, { color: colors.onPrimary }]}>{t('common.delete')}</Text>
      </Pressable>
    </View>
  );

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={renderActions}
    >
      <Pressable
        testID={`script-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={t('library.openScript', { title: item.title })}
        accessibilityHint={t('library.swipeHint')}
        accessibilityActions={[
          { name: 'duplicate', label: t('common.duplicate') },
          { name: 'delete', label: t('common.delete') },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'duplicate') onDuplicate(item);
          if (e.nativeEvent.actionName === 'delete') onDelete(item);
        }}
        onPress={() => onOpen(item.id)}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: pressed ? colors.background : colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {item.title}
        </Text>
        {item.firstLine ? (
          <Text
            style={[styles.preview, { color: colors.textMuted, textAlign: rtl ? 'right' : 'left' }]}
            numberOfLines={1}
          >
            {item.firstLine}
          </Text>
        ) : null}
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          {words} · {time}
        </Text>
      </Pressable>
    </ReanimatedSwipeable>
  );
}

export const ScriptListItem = memo(ScriptListItemImpl);

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  title: { fontSize: fontSize.md, fontWeight: '600' },
  preview: { fontSize: fontSize.sm + 1 },
  meta: { fontSize: fontSize.sm },
  actions: { flexDirection: 'row' },
  action: { width: 96, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontWeight: '700' },
});
