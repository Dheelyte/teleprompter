import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from './AppText';
import { useTheme } from './theme';
import { MIN_TOUCH, radius, spacing } from './tokens';

const SPRING = { damping: 26, stiffness: 260, mass: 0.9 };
const OUT_MS = 180;

type Props = {
  onClose: () => void;
  title?: string;
  /** Children, or a function receiving `close` (animates out, then calls onClose). */
  children: ReactNode | ((close: () => void) => ReactNode);
  /** Largest height as a fraction of the screen. The recorder's Display sheet uses 0.55. */
  maxHeight?: number;
  /** Backdrop darkness (0–1). Lighter over the recorder so the text stays visible. */
  backdrop?: number;
  /** Label for the backdrop and drag handle ("Close"). */
  closeLabel: string;
  testID?: string;
  /** Wrap content in a ScrollView (default true). */
  scroll?: boolean;
};

/**
 * Bottom sheet: 28-radius top corners and a drag handle. Slides up with a
 * spring, the backdrop fades in; drag the handle down or tap outside to close.
 * Reduce Motion: short fades only. Mount it only while open.
 */
export function BottomSheet({
  onClose,
  title,
  children,
  maxHeight = 0.9,
  backdrop = 0.5,
  closeLabel,
  testID,
  scroll = true,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [height, setHeight] = useState(screen.height);
  const shown = useSharedValue(0);
  const drag = useSharedValue(0);

  useEffect(() => {
    shown.set(reduceMotion ? withTiming(1, { duration: OUT_MS }) : withSpring(1, SPRING));
  }, [shown, reduceMotion]);

  const close = useCallback(() => {
    shown.set(
      withTiming(0, { duration: OUT_MS }, (done) => {
        'worklet';
        if (done) scheduleOnRN(onClose);
      }),
    );
  }, [shown, onClose]);

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onUpdate: (e) => {
      'worklet';
      drag.value = Math.max(0, e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      if (drag.value > 80 || e.velocityY > 800) scheduleOnRN(close);
      drag.value = withSpring(0, SPRING);
    },
  });

  const backdropStyle = useAnimatedStyle(() => ({ opacity: shown.value * backdrop }));
  const sheetStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: shown.value, transform: [{ translateY: drag.value }] }
      : { transform: [{ translateY: (1 - shown.value) * height + drag.value }] },
  );

  const body = typeof children === 'function' ? children(close) : children;
  return (
    <Modal
      transparent
      visible
      animationType="none"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.root} testID={testID}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              maxHeight: screen.height * maxHeight,
              paddingBottom: insets.bottom + spacing.lg,
            },
            sheetStyle,
          ]}
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          accessibilityViewIsModal
        >
          <GestureDetector gesture={pan}>
            <View
              style={styles.handleArea}
              accessible
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onAccessibilityTap={close}
            >
              <View style={[styles.handle, { backgroundColor: colors.textMuted }]} />
              {title ? (
                <AppText variant="sectionTitle" accessibilityRole="header" style={styles.title}>
                  {title}
                </AppText>
              ) : null}
            </View>
          </GestureDetector>
          {scroll ? (
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              {body}
            </ScrollView>
          ) : (
            <View style={styles.content}>{body}</View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: '#000' },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    overflow: 'hidden',
  },
  handleArea: {
    alignItems: 'center',
    paddingTop: spacing.sm,
    minHeight: MIN_TOUCH / 2 + spacing.sm,
  },
  handle: { width: 40, height: 5, borderRadius: 3, opacity: 0.6 },
  title: { alignSelf: 'stretch', paddingHorizontal: spacing.edge, paddingTop: spacing.md },
  content: { paddingHorizontal: spacing.edge, paddingTop: spacing.sm, gap: spacing.xs },
});
