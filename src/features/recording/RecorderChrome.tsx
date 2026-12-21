import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { formatDuration } from '@/lib/text';
import {
  CAMERA_BUTTON_BG,
  Icon,
  MIN_TOUCH,
  PressableScale,
  fontFamilies,
  palette,
  spacing,
  typeScale,
} from '@/ui';

const RECORD = 76;
const INNER = 60;
const STOP = 30;

/**
 * The only red button fill in the app. A red circle that morphs into a rounded
 * red square while recording (UI thread; an instant swap under Reduce Motion).
 */
export function RecordButton({
  recording,
  disabled,
  dimmed,
  onPress,
  label,
}: {
  recording: boolean;
  disabled: boolean;
  dimmed: boolean;
  onPress: () => void;
  label: string;
}) {
  const reduce = useReducedMotion();
  const p = useSharedValue(recording ? 1 : 0);
  useEffect(() => {
    const to = recording ? 1 : 0;
    p.set(reduce ? to : withTiming(to, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [recording, reduce, p]);
  const inner = useAnimatedStyle(() => {
    const v = p.value;
    const size = INNER + (STOP - INNER) * v;
    return { width: size, height: size, borderRadius: size / 2 + (8 - size / 2) * v };
  });
  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.recordOuter, { opacity: dimmed ? 0.5 : 1 }]}
      testID="record-button"
    >
      <Animated.View style={[styles.recordInner, inner]} />
    </PressableScale>
  );
}

/** Big Barlow numbers at about 40% of the screen height; each one shrinks in with a light haptic. */
export function CountdownNumber({ n }: { n: number }) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const scale = useSharedValue(reduce ? 1 : 1.35);
  const opacity = useSharedValue(0);
  useEffect(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    scale.set(reduce ? 1 : withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) }));
    opacity.set(withTiming(1, { duration: reduce ? 200 : 120 }));
  }, [reduce, scale, opacity]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));
  const size = Math.round(height * 0.4);
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[styles.countdown, { fontSize: size, lineHeight: size * 1.05 }, style]}
      accessibilityLabel={t('recorder.countdown', { n })}
      testID="countdown-number"
    >
      {n}
    </Animated.Text>
  );
}

/** 4 dp on-air line along the top edge with a soft red glow below it. */
export function OnAirGlow() {
  return (
    <View pointerEvents="none" style={styles.glowWrap} testID="on-air">
      <View style={styles.glowLine} />
      <LinearGradient colors={['rgba(255,79,69,0.35)', 'rgba(255,79,69,0)']} style={styles.glow} />
    </View>
  );
}

/** Pulses once a second (steady under Reduce Motion). */
function PulseDot() {
  const reduce = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (reduce) {
      o.set(1);
      return;
    }
    o.set(
      withRepeat(
        withSequence(withTiming(0.25, { duration: 500 }), withTiming(1, { duration: 500 })),
        -1,
      ),
    );
    return () => cancelAnimation(o);
  }, [reduce, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[styles.dot, style]} />;
}

/** Red dot and elapsed time. Re-renders itself twice a second; the rest of the recorder doesn't. */
export function TimerPill({ startedAt }: { startedAt: number | null }) {
  const { t } = useTranslation();
  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setElapsedMs(Date.now() - startedAt), 500);
    return () => clearInterval(id);
  }, [startedAt]);
  const time = formatDuration(startedAt === null ? 0 : elapsedMs);
  return (
    <View
      style={styles.pill}
      accessible
      accessibilityLabel={`${t('recorder.recording')}, ${t('recorder.elapsed', { time })}`}
      testID="timer-pill"
    >
      <PulseDot />
      <Text allowFontScaling={false} style={styles.time}>
        {time}
      </Text>
    </View>
  );
}

/** "3 s" with a timer icon; tapping cycles the countdown. */
export function CountdownChip({
  seconds,
  onPress,
  disabled,
}: {
  seconds: number;
  onPress: () => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={
        seconds === 0 ? t('recorder.countdownOff') : t('recorder.countdownSec', { n: seconds })
      }
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.chip}
      testID="countdown-choice"
      hitSlop={4}
    >
      <Icon name="timer-outline" color={palette.scriptWhite} size={20} />
      <Text allowFontScaling={false} style={styles.chipText}>
        {seconds === 0
          ? t('recorder.countdownShortOff')
          : t('recorder.countdownShort', { n: seconds })}
      </Text>
    </PressableScale>
  );
}

/** Black 50% → 0% gradients behind the top and bottom controls, so they read on any picture. */
export function Scrims({ top, bottom }: { top: number; bottom: number }) {
  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)']}
        style={[styles.scrim, { top: 0, height: top }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.5)']}
        style={[styles.scrim, { bottom: 0, height: bottom }]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  recordOuter: {
    width: RECORD,
    height: RECORD,
    borderRadius: RECORD / 2,
    borderWidth: 4,
    borderColor: palette.scriptWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordInner: { backgroundColor: palette.onAirRed },
  countdown: {
    fontFamily: fontFamilies.display,
    fontWeight: '700',
    color: palette.scriptWhite,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 16,
  },
  glowWrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  glowLine: { height: 4, backgroundColor: palette.onAirRed },
  glow: { height: 24 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: 999,
    backgroundColor: CAMERA_BUTTON_BG,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: palette.onAirRed },
  time: { ...typeScale.number, fontSize: 24, lineHeight: 28, color: palette.scriptWhite },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: MIN_TOUCH,
    height: MIN_TOUCH,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    backgroundColor: CAMERA_BUTTON_BG,
  },
  chipText: { ...typeScale.number, fontSize: 20, lineHeight: 24, color: palette.scriptWhite },
  scrim: { position: 'absolute', left: 0, right: 0 },
});
