import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { useTheme } from './theme';
import { BUTTON_HEIGHT, MIN_TOUCH, radius, spacing } from './tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'destructive';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  /** Small coloured dot before the label (the Record button). */
  dot?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** Fill the row (equal-width bottom bars). */
  grow?: boolean;
};

/**
 * Pill buttons. Primary (tungsten fill) marks the next thing to do: at most one
 * per screen. Secondary is a surface fill; quiet and destructive are text only.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  dot,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
  grow,
}: Props) {
  const { colors } = useTheme();
  const filled = variant === 'primary' || variant === 'secondary';
  const bg =
    variant === 'primary'
      ? colors.accent
      : variant === 'secondary'
        ? colors.surface
        : 'transparent';
  const fg =
    variant === 'primary'
      ? colors.onAccent
      : variant === 'quiet'
        ? colors.accentText
        : variant === 'destructive'
          ? colors.destructiveText
          : colors.text;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      haptic={variant === 'primary'}
      testID={testID}
      style={[
        styles.base,
        filled ? styles.filled : styles.text,
        { backgroundColor: bg },
        grow ? styles.grow : null,
        style,
      ]}
    >
      <View style={styles.inner}>
        {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
        {icon ? <Icon name={icon} size={20} color={fg} /> : null}
        <AppText variant="button" style={{ color: fg }} numberOfLines={2}>
          {label}
        </AppText>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { minHeight: BUTTON_HEIGHT, paddingHorizontal: spacing.xl },
  text: { paddingHorizontal: spacing.md },
  grow: { flex: 1 },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
