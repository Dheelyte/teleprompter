import { memo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { isRtl } from '@/lib/text';
import { AppText, Icon, PressableScale, ScriptCard, radius, spacing, useTheme } from '@/ui';

import { scriptDetails } from '../details';
import type { ScriptSummary } from '../repository';

type Props = {
  item: ScriptSummary;
  recordingCount: number;
  onOpen: (id: string) => void;
  onDuplicate: (item: ScriptSummary) => void;
  onDelete: (item: ScriptSummary) => void;
};

function SwipeAction({
  label,
  icon,
  destructive,
  onPress,
  testID,
}: {
  label: string;
  icon: 'copy-outline' | 'trash-outline';
  destructive?: boolean;
  onPress: () => void;
  testID: string;
}) {
  const { colors } = useTheme();
  const fg = destructive ? colors.destructiveText : colors.text;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={[
        styles.action,
        { backgroundColor: destructive ? colors.surface : colors.surfaceHigh },
      ]}
    >
      <Icon name={icon} color={fg} />
      <AppText variant="small" style={[styles.actionText, { color: fg }]}>
        {label}
      </AppText>
    </PressableScale>
  );
}

function ScriptListItemImpl({ item, recordingCount, onOpen, onDuplicate, onDelete }: Props) {
  const { t } = useTranslation();
  const swipeRef = useRef<SwipeableMethods>(null);
  const title = item.title.trim() || t('library.untitled');
  const details = scriptDetails(t, item.wordCount);
  const empty = item.wordCount === 0 && !item.firstLine;

  const renderActions = () => (
    <View style={styles.actions}>
      <SwipeAction
        label={t('common.duplicate')}
        icon="copy-outline"
        testID={`duplicate-${item.id}`}
        onPress={() => {
          swipeRef.current?.close();
          onDuplicate(item);
        }}
      />
      <SwipeAction
        label={t('common.delete')}
        icon="trash-outline"
        destructive
        testID={`delete-${item.id}`}
        onPress={() => {
          swipeRef.current?.close();
          onDelete(item);
        }}
      />
    </View>
  );

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={renderActions}
      containerStyle={styles.swipe}
    >
      <ScriptCard
        accessibilityActions={[
          { name: 'duplicate', label: t('common.duplicate') },
          { name: 'delete', label: t('common.delete') },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'duplicate') onDuplicate(item);
          if (e.nativeEvent.actionName === 'delete') onDelete(item);
        }}
        preview={empty ? '' : item.firstLine}
        title={empty && !item.title.trim() ? '' : title}
        details={empty ? '' : details}
        emptyLabel={t('library.emptyScript')}
        recordingCount={recordingCount}
        rtl={isRtl(item.firstLine)}
        onPress={() => onOpen(item.id)}
        accessibilityLabel={t('library.openScriptLabel', {
          title,
          details: recordingCount
            ? `${details}, ${t('recordings.openCount', { count: recordingCount })}`
            : details,
        })}
        accessibilityHint={t('library.swipeHint')}
        testID={`script-${item.id}`}
      />
    </ReanimatedSwipeable>
  );
}

export const ScriptListItem = memo(ScriptListItemImpl);

const styles = StyleSheet.create({
  swipe: { borderRadius: radius.card },
  actions: { flexDirection: 'row', gap: spacing.xs, paddingLeft: spacing.sm },
  action: {
    width: 88,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  actionText: { fontWeight: '600' },
});
