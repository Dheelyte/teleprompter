import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { useTheme } from './theme';
import { ROW_MIN_HEIGHT, radius, spacing } from './tokens';

export type ActionItem = {
  key: string;
  label: string;
  icon: IconName;
  description?: string;
  destructive?: boolean;
  onPress: () => void;
  testID?: string;
};

/** Rows for ⋯ menus and choice sheets: icon, label, optional one-line description. */
export function ActionList({ items }: { items: ActionItem[] }) {
  const { colors } = useTheme();
  return (
    <View>
      {items.map((it) => {
        const fg = it.destructive ? colors.destructiveText : colors.text;
        return (
          <PressableScale
            key={it.key}
            accessibilityRole="button"
            accessibilityLabel={it.label}
            accessibilityHint={it.description}
            onPress={it.onPress}
            testID={it.testID}
            style={styles.row}
          >
            <View style={[styles.icon, { backgroundColor: colors.surfaceHigh }]}>
              <Icon
                name={it.icon}
                color={it.destructive ? colors.destructiveText : colors.accentText}
              />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyMedium" style={{ color: fg }}>
                {it.label}
              </AppText>
              {it.description ? (
                <AppText variant="small" tone="muted">
                  {it.description}
                </AppText>
              ) : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: ROW_MIN_HEIGHT,
    paddingVertical: spacing.sm,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
