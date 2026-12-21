import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { useTheme } from './theme';
import { CAMERA_BUTTON_BG, MIN_TOUCH, palette } from './tokens';

type Props = {
  icon: IconName;
  /** Required: icon-only buttons always need a spoken label. */
  label: string;
  onPress?: () => void;
  variant?: 'plain' | 'camera';
  disabled?: boolean;
  /** Overrides the icon colour (e.g. accentText for an active state). */
  color?: string;
  testID?: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
};

/** 48 dp round icon button. `camera` sits on a translucent indigo disc over the preview. */
export function IconButton({
  icon,
  label,
  onPress,
  variant = 'plain',
  disabled,
  color,
  testID,
  hint,
  style,
}: Props) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      hitSlop={4}
      style={[
        styles.base,
        variant === 'camera' ? { backgroundColor: CAMERA_BUTTON_BG } : null,
        style,
      ]}
    >
      <Icon
        name={icon}
        color={color ?? (variant === 'camera' ? palette.scriptWhite : colors.text)}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
