import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { LIMITS } from '@/features/settings';
import {
  CAMERA_BUTTON_BG,
  Icon,
  MIN_TOUCH,
  PressableScale,
  palette,
  spacing,
  typeScale,
} from '@/ui';

export const SPEED_STEP = 10;

/**
 * Compact speed control over the camera or prompt-only text: − value +.
 * Tapping the value opens the Display sheet (which starts with Speed).
 */
export function SpeedPill({
  wpm,
  onChange,
  onOpen,
  disabled,
}: {
  wpm: number;
  onChange: (wpm: number) => void;
  onOpen?: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const set = (delta: number) =>
    onChange(Math.max(LIMITS.speedWpm.min, Math.min(LIMITS.speedWpm.max, wpm + delta)));
  const value = t('prompter.wpmValue', { wpm });
  return (
    <View style={[styles.pill, disabled ? styles.dim : null]} testID="speed-pill">
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t('prompter.slower')}
        disabled={disabled || wpm <= LIMITS.speedWpm.min}
        onPress={() => set(-SPEED_STEP)}
        style={styles.btn}
        testID="speed-down"
        hitSlop={4}
      >
        <Icon name="remove" color={palette.scriptWhite} size={20} />
      </PressableScale>
      <PressableScale
        accessibilityRole={onOpen ? 'button' : 'text'}
        accessibilityLabel={t('recorder.speedPill', { value: t('prompter.wpmSpoken', { wpm }) })}
        disabled={!onOpen || disabled}
        onPress={onOpen}
        style={styles.value}
        testID="speed-value"
      >
        <Text allowFontScaling={false} style={styles.valueText}>
          {value}
        </Text>
      </PressableScale>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t('prompter.faster')}
        disabled={disabled || wpm >= LIMITS.speedWpm.max}
        onPress={() => set(SPEED_STEP)}
        style={styles.btn}
        testID="speed-up"
        hitSlop={4}
      >
        <Icon name="add" color={palette.scriptWhite} size={20} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: 999,
    backgroundColor: CAMERA_BUTTON_BG,
    paddingHorizontal: spacing.xxs,
  },
  btn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 88, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  // Fixed size: it sits on the camera with the prompter text, which ignores system font size.
  valueText: { ...typeScale.number, fontSize: 22, lineHeight: 26, color: palette.scriptWhite },
  dim: { opacity: 0.4 },
});
