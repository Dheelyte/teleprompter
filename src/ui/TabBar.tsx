import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { useTheme } from './theme';
import { ROW_MIN_HEIGHT, spacing } from './tokens';

export type TabItem = {
  name: string;
  label: string;
  icon: IconName;
  iconActive: IconName;
  testID: string;
};

/** Three-tab bar: outline icons, the active tab filled and in accentText. */
export function TabBar({
  state,
  navigateToTab,
  insets,
  items,
}: Pick<BottomTabBarProps, 'state' | 'navigateToTab' | 'insets'> & { items: TabItem[] }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.bg,
          borderTopColor: colors.hairline,
          paddingBottom: insets.bottom,
        },
      ]}
      accessibilityRole="tablist"
    >
      {state.routes.map((route, i) => {
        const item = items.find((it) => it.name === route.name);
        if (!item) return null;
        const focused = state.index === i;
        const color = focused ? colors.accentText : colors.textMuted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={item.label}
            testID={item.testID}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}
            style={styles.tab}
          >
            <Icon name={focused ? item.iconActive : item.icon} color={color} />
            <AppText variant="small" style={[styles.label, { color }]} numberOfLines={1}>
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Height of the bar above the bottom inset, for placing floating buttons. */
export const TAB_BAR_HEIGHT = ROW_MIN_HEIGHT + spacing.sm;

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  tab: {
    flex: 1,
    minHeight: TAB_BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
});
