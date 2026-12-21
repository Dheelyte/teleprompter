import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from './AppText';
import { useTheme } from './theme';
import { MIN_TOUCH, radius, spacing } from './tokens';

export type SegmentOption<T> = {
  label: string;
  value: T;
  accessibilityLabel?: string;
  testID?: string;
};

const PAD = 3;

/**
 * One track with a sliding selected segment (filled with the text colour, label
 * in the background colour). `label` names the group for screen readers; pass
 * `showLabel` to also draw it above the track.
 */
export function Segmented<T extends string | number | boolean>({
  label,
  value,
  options,
  onChange,
  testID,
  showLabel = false,
}: {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (v: T) => void;
  testID?: string;
  showLabel?: boolean;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const segWidth = width > 0 ? (width - PAD * 2) / options.length : 0;
  const indicator = useAnimatedStyle(() => {
    const x = PAD + index * segWidth;
    return {
      width: segWidth,
      transform: [
        {
          translateX: reduceMotion
            ? withTiming(x, { duration: 0 })
            : withSpring(x, { damping: 22, stiffness: 260, mass: 0.7 }),
        },
      ],
    };
  }, [index, segWidth, reduceMotion]);

  return (
    <View style={styles.wrap}>
      {showLabel ? <AppText variant="bodyMedium">{label}</AppText> : null}
      <View
        style={[styles.track, { backgroundColor: colors.surfaceHigh }]}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        testID={testID}
      >
        {segWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.indicator, { backgroundColor: colors.text }, indicator]}
          />
        ) : null}
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              accessibilityLabel={o.accessibilityLabel ?? o.label}
              onPress={() => onChange(o.value)}
              testID={o.testID}
              style={styles.seg}
            >
              <AppText
                variant="button"
                numberOfLines={2}
                style={[styles.segText, { color: selected ? colors.bg : colors.text }]}
              >
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  track: { flexDirection: 'row', borderRadius: radius.pill, padding: PAD },
  indicator: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: 0,
    borderRadius: radius.pill,
  },
  seg: {
    flex: 1,
    minHeight: MIN_TOUCH - PAD * 2 + 2,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segText: { textAlign: 'center', fontSize: 15 },
});
