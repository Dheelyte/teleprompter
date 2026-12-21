import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { useTheme } from './theme';
import { BUTTON_HEIGHT, radius, spacing } from './tokens';

/** Floating primary action (tungsten pill). Soft shadow in the light theme only. */
export function Fab({
  label,
  icon = 'add',
  onPress,
  testID,
  style,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, scheme } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      haptic
      testID={testID}
      style={[
        styles.fab,
        { backgroundColor: colors.accent },
        scheme === 'light' ? styles.shadow : null,
        style,
      ]}
    >
      <Icon name={icon} color={colors.onAccent} />
      <AppText variant="button" tone="onAccent">
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: BUTTON_HEIGHT + 4,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xl,
    borderRadius: radius.pill,
  },
  shadow: {
    elevation: 6,
    shadowColor: '#141933',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
});
