import * as Haptics from 'expo-haptics';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ScrollMode } from '@/features/settings';
import { CAMERA_BUTTON_BG, MIN_TOUCH, palette, spacing, typeScale } from '@/ui';

import type { StatusStore } from './statusStore';

/** "Following your voice" / "Listening…". Re-renders on status changes only. */
export function VoiceStatusBadge({ store }: { store: StatusStore }) {
  const { t } = useTranslation();
  const status = useSyncExternalStore(store.subscribe, store.get, store.get);
  if (status === 'off') return null;
  const label =
    status === 'starting'
      ? t('voice.starting')
      : status === 'listening'
        ? t('voice.listening')
        : status === 'paused'
          ? t('voice.paused')
          : t('voice.following');
  return (
    <View
      style={[styles.badge, status === 'listening' ? styles.badgeWarn : null]}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      testID="voice-status"
    >
      <Text style={styles.badgeText}>
        {status === 'listening' || status === 'starting' ? '◌ ' : '● '}
        {label}
      </Text>
    </View>
  );
}

/** Manual / Auto / Voice. Voice is only listed where its flag is on. */
export function ScrollModeToggle({
  value,
  onChange,
  voiceAvailable,
  manualAvailable = true,
  disabled,
}: {
  value: ScrollMode;
  onChange: (m: ScrollMode) => void;
  voiceAvailable: boolean;
  /** The recorder has no drag-to-scroll, so it hides Manual. */
  manualAvailable?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const modes: { mode: ScrollMode; label: string }[] = [
    ...(manualAvailable ? [{ mode: 'manual' as const, label: t('voice.modeManual') }] : []),
    { mode: 'auto', label: t('voice.modeAuto') },
    ...(voiceAvailable ? [{ mode: 'voice' as const, label: t('voice.modeVoice') }] : []),
  ];
  return (
    <View
      style={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('voice.modeLabel')}
    >
      {modes.map((m) => {
        const selected = m.mode === value;
        return (
          <Pressable
            key={m.mode}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: !!disabled }}
            accessibilityLabel={m.label}
            disabled={disabled}
            onPress={() => {
              void Haptics.selectionAsync().catch(() => undefined);
              onChange(m.mode);
            }}
            style={[styles.seg, selected ? styles.segOn : null, disabled ? styles.dim : null]}
            testID={`mode-${m.mode}`}
          >
            <Text style={[styles.segText, selected ? styles.segTextOn : null]}>{m.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    backgroundColor: CAMERA_BUTTON_BG,
  },
  // #965A00: white text passes WCAG AA (5.6:1); the earlier amber was 4.0:1.
  badgeWarn: { backgroundColor: 'rgba(150,90,0,0.95)' },
  badgeText: { ...typeScale.small, fontWeight: '600', color: palette.scriptWhite },
  row: {
    flexDirection: 'row',
    alignSelf: 'center',
    borderRadius: 999,
    backgroundColor: CAMERA_BUTTON_BG,
    padding: 2,
  },
  seg: {
    minHeight: MIN_TOUCH,
    minWidth: 72,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Selected: Script white fill with Studio indigo label (same as the Segmented control).
  segOn: { backgroundColor: palette.scriptWhite },
  segText: { ...typeScale.button, color: palette.scriptWhite },
  segTextOn: { color: palette.studioIndigo },
  dim: { opacity: 0.4 },
});
