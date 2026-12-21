import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';
import { Icon } from './Icon';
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
  bottomOffset = 0,
}: {
  message: SnackbarMessage | null;
  onDismiss: () => void;
  /** Extra space above the bottom inset (tab bar, bottom action bar). */
  bottomOffset?: number;
}) {
  const { colors, scheme } = useTheme();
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
  return (
    <View
      style={[styles.wrap, { bottom: insets.bottom + spacing.lg + bottomOffset }]}
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
    >
      <Animated.View
        entering={FadeInDown.duration(180)}
        exiting={FadeOut.duration(120)}
        style={[
          styles.bar,
          { backgroundColor: colors.surfaceHigh },
          scheme === 'light' ? styles.shadow : null,
        ]}
        testID="snackbar"
      >
        <AppText variant="body" style={styles.text}>
          {message.text}
        </AppText>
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
            <AppText variant="button" tone="accent">
              {message.actionLabel}
            </AppText>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.dismiss')}
          testID="snackbar-dismiss"
          onPress={onDismiss}
          style={styles.close}
        >
          <Icon name="close" color={colors.textMuted} size={20} />
        </Pressable>
      </Animated.View>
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
  wrap: { position: 'absolute', left: spacing.edge, right: spacing.edge },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.input,
    paddingLeft: spacing.lg,
    minHeight: MIN_TOUCH + 8,
  },
  shadow: {
    elevation: 6,
    shadowColor: '#141933',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  text: { flex: 1, paddingVertical: spacing.md },
  action: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
});
