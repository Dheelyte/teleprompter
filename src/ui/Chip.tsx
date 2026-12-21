import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { useTheme } from './theme';
import { MIN_TOUCH, radius, spacing } from './tokens';

/** Small 10-radius chip; pressable when `onPress` is given. */
export function Chip({
  label,
  icon,
  onPress,
  accessibilityLabel,
  testID,
}: {
  label: string;
  icon?: IconName;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const content = (
    <>
      {icon ? <Icon name={icon} size={16} color={colors.text} /> : null}
      <AppText variant="small" style={styles.label}>
        {label}
      </AppText>
    </>
  );
  if (!onPress) {
    return (
      <View
        style={[styles.chip, { backgroundColor: colors.surfaceHigh }]}
        accessible
        accessibilityLabel={accessibilityLabel ?? label}
        testID={testID}
      >
        {content}
      </View>
    );
  }
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      testID={testID}
      hitSlop={{ top: 6, bottom: 6 }}
      style={[styles.chip, { backgroundColor: colors.surfaceHigh }]}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: MIN_TOUCH - 12,
    paddingHorizontal: spacing.md,
    borderRadius: radius.chip,
    alignSelf: 'flex-start',
  },
  label: { fontWeight: '600' },
});
