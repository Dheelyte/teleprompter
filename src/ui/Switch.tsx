import { Platform, Switch as RNSwitch } from 'react-native';

import { useTheme } from './theme';
import { palette } from './tokens';

/** System switch with an accent track when on. */
export function Switch({
  value,
  onValueChange,
  accessibilityLabel,
  disabled,
  testID,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <RNSwitch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      trackColor={{ false: colors.surfaceHigh, true: colors.accent }}
      thumbColor={
        Platform.OS === 'android' ? (value ? palette.paperWhite : colors.textMuted) : undefined
      }
      ios_backgroundColor={colors.surfaceHigh}
    />
  );
}
