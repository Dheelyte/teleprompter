import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { notifyScriptsChanged, useScriptsRepository } from '@/features/scripts';
import { Button, fontSize, spacing, useTheme } from '@/ui';

import { useAppPrefs } from './hooks';

const TOTAL = 3;

/** Three skippable screens; ends in the library or the sample script. */
export function OnboardingScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scripts = useScriptsRepository();
  const { update } = useAppPrefs();
  const [step, setStep] = useState(0);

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
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.top}>
        <Text style={{ color: colors.textMuted }} accessibilityLiveRegion="polite">
          {t('onboarding.step', { n: step + 1, total: TOTAL })}
        </Text>
        <Button
          label={t('onboarding.skip')}
          variant="secondary"
          onPress={() => void finish(false)}
          testID="onboarding-skip"
        />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {step === 0 ? (
          <>
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {t('onboarding.s1Title')}
            </Text>
            <Text style={[styles.text, { color: colors.text }]}>{t('onboarding.s1Body')}</Text>
          </>
        ) : step === 1 ? (
          <>
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {t('onboarding.s2Title')}
            </Text>
            <Text style={[styles.text, { color: colors.text }]}>{t('onboarding.s2Front')}</Text>
            <Text style={[styles.text, { color: colors.text }]}>{t('onboarding.s2Back')}</Text>
          </>
        ) : (
          <>
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {t('onboarding.s3Title')}
            </Text>
            <Text style={[styles.text, { color: colors.text }]}>{t('onboarding.s3Body')}</Text>
          </>
        )}
      </ScrollView>
      <View style={styles.bottom}>
        {step > 0 ? (
          <Button
            label={t('onboarding.back')}
            variant="secondary"
            onPress={() => setStep(step - 1)}
          />
        ) : (
          <View />
        )}
        {step < TOTAL - 1 ? (
          <Button
            label={t('onboarding.next')}
            onPress={() => setStep(step + 1)}
            testID="onboarding-next"
          />
        ) : (
          <View style={styles.finish}>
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
          </View>
        )}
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
    padding: spacing.lg,
  },
  body: { padding: spacing.xl, gap: spacing.lg, flexGrow: 1, justifyContent: 'center' },
  title: { fontSize: fontSize.xl, fontWeight: '700' },
  text: { fontSize: fontSize.md, lineHeight: 24 },
  bottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    padding: spacing.lg,
    gap: spacing.md,
  },
  finish: { gap: spacing.sm, alignItems: 'stretch' },
});
