import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';

const SAMPLE = Array.from(
  { length: 60 },
  (_, i) =>
    `Paragraph ${i + 1}. The quick brown fox jumps over the lazy dog while the camera keeps rolling and the reader keeps their eyes near the lens.`,
).join('\n\n');

/** Reanimated-driven scrolling text, advanced on the UI thread every frame. */
export function ScrollingText({
  running,
  pxPerSecond = 60,
}: {
  running: boolean;
  pxPerSecond?: number;
}) {
  const offset = useSharedValue(0);
  const contentHeight = useSharedValue(1);
  const [, setMeasured] = useState(false);

  const frame = useFrameCallback((info) => {
    'worklet';
    const dt = (info.timeSincePreviousFrame ?? 0) / 1000;
    offset.value = (offset.value + pxPerSecond * dt) % Math.max(1, contentHeight.value);
  }, running);

  useEffect(() => {
    frame.setActive(running);
  }, [frame, running]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -offset.value }] }));

  const onLayout = (e: LayoutChangeEvent) => {
    contentHeight.set(e.nativeEvent.layout.height);
    setMeasured(true);
  };

  return (
    <View style={styles.clip} pointerEvents="none">
      <Animated.View style={style} onLayout={onLayout}>
        <Text style={styles.text}>{SAMPLE}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '40%',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 16,
  },
  text: { color: '#FFFFFF', fontSize: 30, lineHeight: 42 },
});
