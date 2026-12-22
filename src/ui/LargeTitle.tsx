import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';
import { useTheme } from './theme';
import { MIN_TOUCH, spacing } from './tokens';

/**
 * Header for the main tabs: the large Barlow title and the screen's actions
 * (e.g. ⋯) on one row, on `bg` with no divider. It stays put while the list
 * scrolls. At large text sizes the title wraps; the actions stay on the right.
 */
export function TabHeader({ title, right }: { title: string; right?: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: insets.top + spacing.sm,
          backgroundColor: colors.bg,
          paddingLeft: insets.left + spacing.edge,
          paddingRight: insets.right + (right ? spacing.sm : spacing.edge),
        },
      ]}
    >
      <AppText variant="screenTitle" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  title: { flex: 1 },
  right: { flexDirection: 'row', alignItems: 'center' },
});
