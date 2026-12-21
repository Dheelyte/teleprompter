import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { useTheme } from './theme';
import { ROW_MIN_HEIGHT, radius, spacing } from './tokens';

/** Section title above a group (Barlow Condensed 22). */
export function SectionTitle({ children }: { children: string }) {
  return (
    <AppText variant="sectionTitle" accessibilityRole="header" style={styles.section}>
      {children}
    </AppText>
  );
}

/** One 18-radius container per group, hairlines between rows. */
export function SettingsGroup({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.group, { backgroundColor: colors.surface }]}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 ? <View style={[styles.hairline, { backgroundColor: colors.hairline }]} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

type RowProps = {
  label: string;
  icon?: IconName;
  helper?: string;
  /** Control on the right (switch, value…). */
  control?: ReactNode;
  /** Full-width content below the label (segmented control). */
  below?: ReactNode;
  onPress?: () => void;
  /** Shows a chevron for rows that open something. */
  chevron?: boolean;
  testID?: string;
  accessibilityHint?: string;
};

/** Icon, label, optional helper text, and the control. At least 56 dp tall. */
export function SettingsRow({
  label,
  icon,
  helper,
  control,
  below,
  onPress,
  chevron,
  testID,
  accessibilityHint,
}: RowProps) {
  const { colors } = useTheme();
  const body = (
    <View style={styles.row}>
      <View style={styles.line}>
        {icon ? <Icon name={icon} color={colors.textMuted} /> : null}
        <View style={styles.flex}>
          <AppText variant="body">{label}</AppText>
          {helper ? (
            <AppText variant="small" tone="muted">
              {helper}
            </AppText>
          ) : null}
        </View>
        {control}
        {chevron ? <Icon name="chevron-forward" color={colors.textMuted} size={20} /> : null}
      </View>
      {below ? <View style={styles.below}>{below}</View> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint ?? helper}
      onPress={onPress}
      testID={testID}
    >
      {body}
    </PressableScale>
  );
}

/** Plain padded block inside a group (slider rows, previews). */
export function GroupBlock({ children }: { children: ReactNode }) {
  return <View style={styles.block}>{children}</View>;
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.group, marginBottom: spacing.sm, marginHorizontal: spacing.xs },
  group: { borderRadius: radius.group, overflow: 'hidden' },
  hairline: { height: StyleSheet.hairlineWidth, marginLeft: spacing.lg },
  row: {
    minHeight: ROW_MIN_HEIGHT,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: ROW_MIN_HEIGHT - spacing.sm * 2,
  },
  flex: { flex: 1 },
  below: { paddingBottom: spacing.sm, paddingTop: spacing.xs },
  block: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
});
