import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { getFlags, setLocalOverride, type Flags } from '@/lib/flags';
import { MIN_TOUCH, spacing, useTheme } from '@/ui';

const LABELS: Record<keyof Flags, string> = {
  voicePromptOnly: 'Voice mode in prompt-only',
  voiceRecording: 'Voice mode while recording',
};

/** Development builds: force feature flags on this device (until the app restarts). */
export function FlagsSection() {
  const { colors } = useTheme();
  const [flags, setFlags] = useState(getFlags());
  return (
    <View>
      {(Object.keys(LABELS) as (keyof Flags)[]).map((k) => (
        <View key={k} style={styles.row}>
          <Text style={[styles.label, { color: colors.text }]}>{LABELS[k]}</Text>
          <Switch
            value={flags[k]}
            accessibilityLabel={LABELS[k]}
            onValueChange={(v) => {
              setLocalOverride(k, v);
              setFlags(getFlags());
            }}
            testID={`flag-${k}`}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: spacing.md },
  label: { flex: 1 },
});
