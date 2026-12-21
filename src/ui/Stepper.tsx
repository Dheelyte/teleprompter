import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from './theme';
import { MIN_TOUCH, fontSize, radius, spacing } from './tokens';

type Props = {
  label: string;
  value: number;
  display: string;
  step: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
  testID?: string;
};

/** − value + control. Accessible as an adjustable element. */
export function Stepper({
  label,
  value,
  display,
  step,
  min,
  max,
  onChange,
  decreaseLabel,
  increaseLabel,
  testID,
}: Props) {
  const { colors } = useTheme();
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const dec = () => onChange(clamp(value - step));
  const inc = () => onChange(clamp(value + step));
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: display }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? inc() : dec())}
      testID={testID}
    >
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={styles.controls}>
        <Pressable
          accessibilityLabel={decreaseLabel}
          onPress={dec}
          disabled={value <= min}
          style={[styles.btn, { borderColor: colors.border, opacity: value <= min ? 0.4 : 1 }]}
          testID={testID ? `${testID}-dec` : undefined}
        >
          <Text style={[styles.sign, { color: colors.text }]}>−</Text>
        </Pressable>
        <Text style={[styles.value, { color: colors.text }]}>{display}</Text>
        <Pressable
          accessibilityLabel={increaseLabel}
          onPress={inc}
          disabled={value >= max}
          style={[styles.btn, { borderColor: colors.border, opacity: value >= max ? 0.4 : 1 }]}
          testID={testID ? `${testID}-inc` : undefined}
        >
          <Text style={[styles.sign, { color: colors.text }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  label: { flex: 1, fontSize: fontSize.md },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  btn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sign: { fontSize: 22, fontWeight: '600' },
  value: {
    minWidth: 72,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    fontSize: fontSize.md,
  },
});
