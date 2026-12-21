import {
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
} from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { useTheme } from './theme';
import { radius, spacing } from './tokens';

type Props = {
  /** Opening line(s) of the script; empty for an empty script. */
  preview: string;
  title: string;
  details: string;
  /** Shown instead of the preview when the script has no text. */
  emptyLabel: string;
  recordingCount?: number;
  onPress: () => void;
  onLongPress?: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  testID?: string;
  rtl?: boolean;
  /** Screen-reader actions (duplicate, delete) for what swiping does. */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (e: AccessibilityActionEvent) => void;
};

/**
 * Script card: the opening line first, in script type, because that's how
 * people recognise what they'll read; then the title and details.
 */
export function ScriptCard({
  preview,
  title,
  details,
  emptyLabel,
  recordingCount = 0,
  onPress,
  onLongPress,
  accessibilityLabel,
  accessibilityHint,
  testID,
  rtl,
  accessibilityActions,
  onAccessibilityAction,
}: Props) {
  const { colors } = useTheme();
  const align = rtl ? ({ textAlign: 'right', writingDirection: 'rtl' } as const) : null;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      testID={testID}
      style={[styles.card, { backgroundColor: colors.surface }]}
    >
      {preview ? (
        <AppText variant="cardPreview" content={preview} numberOfLines={2} style={align} />
      ) : (
        <AppText variant="cardPreview" tone="muted">
          {emptyLabel}
        </AppText>
      )}
      {title ? (
        <AppText
          variant="bodyMedium"
          tone="muted"
          content={title}
          numberOfLines={1}
          style={align}
        />
      ) : null}
      {details || recordingCount > 0 ? (
        <View style={styles.meta}>
          <AppText variant="small" tone="muted" style={styles.flex}>
            {details}
          </AppText>
          {recordingCount > 0 ? (
            <View style={styles.count}>
              <Icon name="videocam-outline" size={16} color={colors.textMuted} />
              <AppText variant="small" tone="muted" style={styles.tabular}>
                {recordingCount}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: spacing.edge, gap: spacing.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1 },
  count: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
});
