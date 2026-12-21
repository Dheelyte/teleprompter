import { StyleSheet, TextInput, View } from 'react-native';

import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { useTheme } from './theme';
import { MIN_TOUCH, radius, spacing, typeScale } from './tokens';

export function SearchField({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
  clearLabel,
  testID,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  accessibilityLabel: string;
  clearLabel: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface }]}>
      <Icon name="search-outline" color={colors.textMuted} size={20} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={accessibilityLabel}
        returnKeyType="search"
        autoCorrect={false}
        style={[typeScale.body, styles.input, { color: colors.text }]}
        testID={testID}
      />
      {value ? (
        <IconButton
          icon="close-circle"
          label={clearLabel}
          color={colors.textMuted}
          onPress={() => onChangeText('')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH,
    borderRadius: radius.input,
    paddingLeft: spacing.md,
    gap: spacing.sm,
  },
  input: { flex: 1, paddingVertical: spacing.sm },
});
