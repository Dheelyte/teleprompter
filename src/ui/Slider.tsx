import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from './theme';
import { MIN_TOUCH } from './tokens';

const THUMB = 24;

export type SliderProps = {
  value: number;
  min: number;
  max: number;
  step: number;
  /** Called while dragging, once per step change (for a live value label). */
  onChange?: (v: number) => void;
  /** Called when the user lets go, taps the track or uses an accessibility action. */
  onCommit: (v: number) => void;
  accessibilityLabel: string;
  /** Spoken value, e.g. "140 words per minute". */
  accessibilityValueText?: string;
  disabled?: boolean;
  testID?: string;
};

function snap(v: number, min: number, max: number, step: number): number {
  'worklet';
  const s = Math.round((v - min) / step) * step + min;
  // Avoid 1.4000000000000001.
  const fixed = Math.round(s * 1000) / 1000;
  return Math.min(max, Math.max(min, fixed));
}

/**
 * Horizontal slider on the UI thread: the thumb follows the finger without
 * re-rendering; JS hears only step changes. Horizontal drags only, so it
 * works inside vertical scroll views. Accessible as an adjustable element.
 */
export function Slider({
  value,
  min,
  max,
  step,
  onChange,
  onCommit,
  accessibilityLabel,
  accessibilityValueText,
  disabled,
  testID,
}: SliderProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const frac = (v: number) => (max > min ? (v - min) / (max - min) : 0);
  const pos = useSharedValue(frac(value));
  const dragging = useSharedValue(false);
  const last = useSharedValue(value);

  // Follow outside changes when not dragging.
  useEffect(() => {
    if (!dragging.get()) {
      pos.set(max > min ? (value - min) / (max - min) : 0);
      last.set(value);
    }
  }, [value, min, max, pos, dragging, last]);

  const change = (v: number) => onChange?.(v);
  const commit = (v: number) => onCommit(v);
  const usable = Math.max(1, width - THUMB);

  const valueAt = (x: number) => {
    'worklet';
    const f = Math.min(1, Math.max(0, (x - THUMB / 2) / usable));
    return { f, v: snap(min + f * (max - min), min, max, step) };
  };

  const pan = usePanGesture({
    enabled: !disabled,
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onActivate: () => {
      'worklet';
      dragging.set(true);
    },
    onUpdate: (e) => {
      'worklet';
      const { f, v } = valueAt(e.x);
      pos.set(f);
      if (v !== last.get()) {
        last.set(v);
        scheduleOnRN(change, v);
      }
    },
    onFinalize: () => {
      'worklet';
      if (!dragging.get()) return;
      dragging.set(false);
      const v = last.get();
      pos.set(max > min ? (v - min) / (max - min) : 0);
      scheduleOnRN(commit, v);
    },
  });
  const tap = useTapGesture({
    enabled: !disabled,
    onActivate: (e) => {
      'worklet';
      const { v } = valueAt(e.x);
      last.set(v);
      pos.set(max > min ? (v - min) / (max - min) : 0);
      scheduleOnRN(change, v);
      scheduleOnRN(commit, v);
    },
  });
  const gesture = useCompetingGestures(pan, tap);

  const fill = useAnimatedStyle(() => ({ width: THUMB / 2 + pos.value * usable }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value * usable }] }));

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.hit, disabled ? styles.disabled : null]}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !!disabled }}
        accessibilityValue={{ min, max, now: value, text: accessibilityValueText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          onCommit(
            snap(value + (e.nativeEvent.actionName === 'increment' ? step : -step), min, max, step),
          )
        }
        testID={testID}
      >
        <View style={[styles.track, { backgroundColor: colors.surfaceHigh }]} />
        <Animated.View
          style={[styles.track, styles.fill, { backgroundColor: colors.accent }, fill]}
        />
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: colors.text, borderColor: colors.accent },
            thumb,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  hit: { height: MIN_TOUCH, justifyContent: 'center', flex: 1 },
  disabled: { opacity: 0.4 },
  track: { position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: 4, borderRadius: 2 },
  fill: { left: 0, right: undefined },
  thumb: {
    position: 'absolute',
    left: 0,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 3,
  },
});
