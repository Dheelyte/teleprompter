import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { useTheme } from './theme';
import { spacing } from './tokens';

/** One line, an optional icon and an optional action. */
export function EmptyState({
  icon,
  text,
  action,
  testID,
}: {
  icon?: IconName;
  text: string;
  action?: ReactNode;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} testID={testID}>
      {icon ? <Icon name={icon} size={40} color={colors.textMuted} /> : null}
      <AppText variant="bodyMedium" tone="muted" style={styles.text}>
        {text}
      </AppText>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xxl * 2,
    paddingHorizontal: spacing.xl,
  },
  text: { textAlign: 'center' },
});
