import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';
import { useTheme } from './theme';
import { MIN_TOUCH, spacing } from './tokens';

/** Scroll position for a tab screen whose large title collapses into the header. */
export function useLargeTitle() {
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  return { y, onScroll };
}

/**
 * Header for the main tabs: `bg` colour, no divider. The small title fades in
 * once the large title has scrolled away.
 */
export function TabHeader({
  title,
  y,
  right,
}: {
  title: string;
  y: SharedValue<number>;
  right?: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const small = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [28, 48], [0, 1], 'clamp'),
  }));
  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: insets.top,
          backgroundColor: colors.bg,
          paddingLeft: insets.left + spacing.edge,
          paddingRight: insets.right + spacing.sm,
        },
      ]}
    >
      <Animated.View
        style={[styles.smallWrap, small]}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <AppText variant="headerTitle" numberOfLines={1}>
          {title}
        </AppText>
      </Animated.View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

/** Barlow Condensed 36 title at the top of a tab's content. */
export function LargeTitle({ title }: { title: string }) {
  return (
    <AppText variant="screenTitle" accessibilityRole="header" style={styles.large}>
      {title}
    </AppText>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH },
  smallWrap: { flex: 1, minHeight: MIN_TOUCH, justifyContent: 'center' },
  right: { flexDirection: 'row', alignItems: 'center' },
  large: { marginTop: spacing.xs, marginBottom: spacing.lg },
});
