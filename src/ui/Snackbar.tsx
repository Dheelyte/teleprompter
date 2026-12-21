import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from './theme';
import { MIN_TOUCH, radius, spacing } from './tokens';

export type SnackbarMessage = {
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
};

const DURATION_MS = 6000;

export function Snackbar({
  message,
  onDismiss,
}: {
  message: SnackbarMessage | null;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Callers often pass an inline onDismiss; keying the timer on it restarted the
  // timer on every parent re-render, so the snackbar never went away.
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  });

  useEffect(() => {
    if (!message) return;
    AccessibilityInfo.announceForAccessibility(message.text);
    const timer = setTimeout(() => dismissRef.current(), DURATION_MS);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;
  const bg = colors.inverseSurface;
  const fg = colors.onInverseSurface;
  return (
    <View
      style={[styles.wrap, { bottom: insets.bottom + spacing.lg }]}
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.bar, { backgroundColor: bg }]} testID="snackbar">
        <Text style={[styles.text, { color: fg }]}>{message.text}</Text>
        {message.actionLabel && message.onAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={message.actionLabel}
            testID="snackbar-action"
            onPress={() => {
              message.onAction?.();
              onDismiss();
            }}
            style={styles.action}
          >
            <Text style={[styles.actionText, { color: colors.inversePrimary }]}>
              {message.actionLabel}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.dismiss')}
          testID="snackbar-dismiss"
          onPress={onDismiss}
          style={styles.close}
        >
          <Text style={[styles.closeText, { color: fg }]}>✕</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  close: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 18, fontWeight: '700' },
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    paddingLeft: spacing.lg,
    minHeight: MIN_TOUCH + 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  text: { flex: 1, paddingVertical: spacing.md, fontSize: 15 },
  action: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  actionText: { fontWeight: '700', fontSize: 15 },
});
