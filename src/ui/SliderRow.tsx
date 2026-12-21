import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { Slider } from './Slider';
import { useTheme } from './theme';
import { spacing, typeScale } from './tokens';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  /** Shown on the right, e.g. "140 wpm". */
  format: (v: number) => string;
  /** Spoken value, e.g. "140 words per minute". Defaults to `format`. */
  formatSpoken?: (v: number) => string;
  icon?: IconName;
  /** Fine − and + buttons (speed only). */
  fine?: { decreaseLabel: string; increaseLabel: string; step?: number };
  testID?: string;
};

/** Label, slider with an accent fill, and the value in Barlow Condensed tabular figures. */
export function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  formatSpoken,
  icon,
  fine,
  testID,
}: Props) {
  const { colors } = useTheme();
  const [live, setLive] = useState<number | null>(null);
  const shown = live ?? value;
  const commit = (v: number) => {
    setLive(null);
    if (v !== value) onChange(v);
  };
  const nudge = (d: number) => {
    const next = Math.min(max, Math.max(min, Math.round((value + d) * 1000) / 1000));
    if (next !== value) onChange(next);
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        {icon ? <Icon name={icon} color={colors.textMuted} size={20} /> : null}
        <AppText variant="bodyMedium" style={styles.flex}>
          {label}
        </AppText>
        <AppText
          variant="number"
          style={styles.value}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {format(shown)}
        </AppText>
      </View>
      <View style={styles.row}>
        {fine ? (
          <IconButton
            icon="remove"
            label={fine.decreaseLabel}
            onPress={() => nudge(-(fine.step ?? step))}
            testID={testID ? `${testID}-dec` : undefined}
          />
        ) : null}
        <Slider
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={setLive}
          onCommit={commit}
          accessibilityLabel={label}
          accessibilityValueText={(formatSpoken ?? format)(value)}
          testID={testID}
        />
        {fine ? (
          <IconButton
            icon="add"
            label={fine.increaseLabel}
            onPress={() => nudge(fine.step ?? step)}
            testID={testID ? `${testID}-inc` : undefined}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 28 },
  flex: { flex: 1 },
  value: { minWidth: 72, textAlign: 'right', fontSize: typeScale.number.fontSize - 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
