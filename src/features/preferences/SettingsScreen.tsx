import Constants from 'expo-constants';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SettingsFields } from '@/features/prompter';
import type { LayoutProfile } from '@/features/settings';
import { feedbackEmail, openFeedbackEmail } from '@/lib/feedback';
import { Button, MIN_TOUCH, Segmented, fontSize, spacing, useTheme } from '@/ui';

import { useAppPrefs, useDefaults } from './hooks';

function privacyPolicyUrl(): string {
  const extra = Constants.expoConfig?.extra as { privacyPolicyUrl?: unknown } | undefined;
  return typeof extra?.privacyPolicyUrl === 'string' ? extra.privacyPolicyUrl : '';
}

function H({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.h, { color: colors.text }]} accessibilityRole="header">
      {children}
    </Text>
  );
}

function Row({
  label,
  value,
  onChange,
  note,
  testID,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  note?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.flex, { color: colors.text }]}>{label}</Text>
        <Switch value={value} onValueChange={onChange} accessibilityLabel={label} testID={testID} />
      </View>
      {note ? <Text style={[styles.note, { color: colors.textMuted }]}>{note}</Text> : null}
    </View>
  );
}

export function SettingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<LayoutProfile>('promptOnly');
  const d = useDefaults(profile);
  const { prefs, update } = useAppPrefs();
  const policy = privacyPolicyUrl();

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + spacing.xl }]}
    >
      <Stack.Screen options={{ title: t('settings.title') }} />

      <H>{t('settings.readingSection')}</H>
      <Text style={[styles.note, { color: colors.textMuted }]}>{t('settings.readingNote')}</Text>
      <Segmented
        label={t('settings.profile')}
        value={profile}
        onChange={setProfile}
        options={[
          { label: t('settings.profilePromptOnly'), value: 'promptOnly' },
          { label: t('settings.profileFront'), value: 'front' },
          { label: t('settings.profileBack'), value: 'back' },
        ]}
        testID="settings-profile"
      />
      {d.reading && d.layout ? (
        <SettingsFields
          profile={profile}
          reading={d.reading}
          layout={d.layout}
          onReading={d.updateReading}
          onLayout={d.updateLayout}
        />
      ) : null}

      <H>{t('settings.recordingSection')}</H>
      {d.recorder ? (
        <>
          <Segmented
            label={t('settings.camera')}
            value={d.recorder.camera}
            onChange={(v) => d.updateRecorder({ camera: v })}
            options={[
              { label: t('settings.cameraFront'), value: 'front' },
              { label: t('settings.cameraBack'), value: 'back' },
            ]}
          />
          <Segmented
            label={t('settings.quality')}
            value={d.recorder.videoQuality}
            onChange={(v) => d.updateRecorder({ videoQuality: v })}
            options={[
              { label: '720p', value: '720p' },
              { label: '1080p', value: '1080p' },
              { label: '4K', value: '4k' },
            ]}
          />
          <Segmented
            label={t('settings.fps')}
            value={d.recorder.fps}
            onChange={(v) => d.updateRecorder({ fps: v })}
            options={[
              { label: '30', value: 30 },
              { label: '60', value: 60 },
            ]}
          />
          <Row
            label={t('settings.mirror')}
            note={t('settings.mirrorNote')}
            value={d.recorder.mirrorSavedVideo}
            onChange={(v) => d.updateRecorder({ mirrorSavedVideo: v })}
          />
          <Row
            label={t('recordings.autoStop')}
            value={d.recorder.autoStopAtEnd}
            onChange={(v) => d.updateRecorder({ autoStopAtEnd: v })}
          />
          <Segmented
            label={t('recordings.afterSave')}
            value={d.recorder.removeAppCopyAfterSave}
            onChange={(v) => d.updateRecorder({ removeAppCopyAfterSave: v })}
            options={[
              { label: t('recordings.afterSaveAsk'), value: 'ask' },
              { label: t('recordings.afterSaveRemove'), value: 'remove' },
              { label: t('recordings.afterSaveKeep'), value: 'keep' },
            ]}
          />
        </>
      ) : null}

      <H>{t('settings.privacySection')}</H>
      {prefs ? (
        <Row
          label={t('settings.analytics')}
          note={t('settings.analyticsNote')}
          value={!prefs.analyticsOptOut}
          onChange={(v) => void update({ analyticsOptOut: !v })}
          testID="analytics-switch"
        />
      ) : null}

      <H>{t('settings.aboutSection')}</H>
      <Text style={{ color: colors.text }}>
        {t('settings.version', { version: Constants.expoConfig?.version ?? '' })}
      </Text>
      <View style={styles.buttons}>
        {policy ? (
          <Button
            label={t('settings.privacyPolicy')}
            variant="secondary"
            onPress={() => void Linking.openURL(policy)}
          />
        ) : null}
        {feedbackEmail() ? (
          <Button
            label={t('settings.support')}
            variant="secondary"
            onPress={() => void openFeedbackEmail(t('feedback.subject'), t('feedback.intro'))}
          />
        ) : null}
        <Button
          label={t('settings.licenses')}
          variant="secondary"
          onPress={() => router.push('/licenses')}
          testID="open-licenses"
        />
        <Button
          label={t('settings.showOnboarding')}
          variant="secondary"
          onPress={() => void update({ onboarded: false }).then(() => router.push('/onboarding'))}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: spacing.lg, gap: spacing.lg },
  h: { fontSize: fontSize.lg, fontWeight: '700', marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: spacing.md },
  flex: { flex: 1 },
  note: { fontSize: fontSize.sm },
  buttons: { gap: spacing.sm, alignItems: 'flex-start' },
});
