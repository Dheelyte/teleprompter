import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { notifyScriptsChanged, useScriptsRepository } from '@/features/scripts';
import { AppText, Button, Icon, radius, spacing, useTheme, type IconName } from '@/ui';

import { useAppPrefs } from './hooks';

const STEPS = [
  { icon: 'reader-outline', title: 'onboarding.s1Title', lines: ['onboarding.s1Body'] },
  {
    icon: 'videocam-outline',
    title: 'onboarding.s2Title',
    lines: ['onboarding.s2Front', 'onboarding.s2Back'],
  },
  { icon: 'lock-closed-outline', title: 'onboarding.s3Title', lines: ['onboarding.s3Body'] },
] as const satisfies readonly { icon: IconName; title: string; lines: readonly string[] }[];

/** Three skippable screens; ends in the library or the sample script. */
export function OnboardingScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scripts = useScriptsRepository();
  const { update } = useAppPrefs();
  const [step, setStep] = useState(0);
  const current = STEPS[step]!;
  const last = step === STEPS.length - 1;

  const finish = async (withSample: boolean) => {
    await update({ onboarded: true });
    if (withSample) {
      const s = await scripts.create({ title: t('sample.title'), body: t('sample.body') });
      notifyScriptsChanged();
      router.replace('/');
      router.push({ pathname: '/script/[id]', params: { id: s.id } });
    } else router.replace('/');
  };

  return (
    <View
      style={[
        styles.flex,
        { backgroundColor: colors.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.top}>
        <View
          style={styles.dots}
          accessible
          accessibilityLabel={t('onboarding.step', { n: step + 1, total: STEPS.length })}
          accessibilityLiveRegion="polite"
        >
          {STEPS.map((s, i) => (
            <View
              key={s.title}
              style={[
                styles.dot,
                { backgroundColor: i === step ? colors.accent : colors.surfaceHigh },
                i === step ? styles.dotActive : null,
              ]}
            />
          ))}
        </View>
        <Button
          label={t('onboarding.skip')}
          variant="quiet"
          onPress={() => void finish(false)}
          testID="onboarding-skip"
        />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <AppText variant="small" tone="muted">
          {t('onboarding.step', { n: step + 1, total: STEPS.length })}
        </AppText>
        <AppText variant="screenTitle" accessibilityRole="header">
          {t(current.title)}
        </AppText>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.icon, { backgroundColor: colors.surfaceHigh }]}>
            <Icon name={current.icon} color={colors.accentText} size={28} />
          </View>
          {current.lines.map((k) => (
            <AppText key={k} variant="cardPreview">
              {t(k)}
            </AppText>
          ))}
        </View>
      </ScrollView>
      <View style={styles.bottom}>
        {last ? (
          <>
            <Button
              label={t('onboarding.trySample')}
              onPress={() => void finish(true)}
              testID="onboarding-sample"
            />
            <Button
              label={t('onboarding.start')}
              variant="secondary"
              onPress={() => void finish(false)}
              testID="onboarding-start"
            />
          </>
        ) : (
          <Button
            label={t('onboarding.next')}
            onPress={() => setStep(step + 1)}
            testID="onboarding-next"
          />
        )}
        {step > 0 ? (
          <Button
            label={t('onboarding.back')}
            variant="quiet"
            onPress={() => setStep(step - 1)}
            testID="onboarding-back"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: spacing.edge,
    paddingRight: spacing.sm,
    minHeight: 56,
  },
  dots: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { width: 24 },
  body: { padding: spacing.edge, gap: spacing.lg, flexGrow: 1, justifyContent: 'center' },
  card: { borderRadius: radius.card, padding: spacing.xl, gap: spacing.lg },
  icon: {
    width: 52,
    height: 52,
    borderRadius: radius.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: { paddingHorizontal: spacing.edge, paddingBottom: spacing.lg, gap: spacing.sm },
});
