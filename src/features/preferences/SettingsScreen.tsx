import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { LayoutFields, PrompterPreview, ReadingFields } from '@/features/prompter';
import type { LayoutProfile, ScrollMode } from '@/features/settings';
import { voiceAllowed } from '@/features/voice';
import { LAB_ENABLED } from '@/lib/env';
import { analytics } from '@/lib/analytics';
import { feedbackEmail, openFeedbackEmail } from '@/lib/feedback';
import {
  AppText,
  Button,
  Snackbar,
  SectionTitle,
  Segmented,
  SettingsGroup,
  SettingsRow,
  Switch,
  TabHeader,
  spacing,
  useTheme,
  type SnackbarMessage,
} from '@/ui';

import { useAppPrefs, useDefaults, useSettingsRepository } from './hooks';

function privacyPolicyUrl(): string {
  const extra = Constants.expoConfig?.extra as { privacyPolicyUrl?: unknown } | undefined;
  return typeof extra?.privacyPolicyUrl === 'string' ? extra.privacyPolicyUrl : '';
}

export function SettingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const repo = useSettingsRepository();
  // Bumped after a reset so every section reloads its (now default) values.
  const [version, setVersion] = useState(0);
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);
  const dismiss = useCallback(() => setSnack(null), []);

  const confirmReset = () =>
    Alert.alert(t('settings.resetTitle'), t('settings.resetBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.resetConfirm'),
        style: 'destructive',
        onPress: () =>
          void repo.resetAll().then(
            () => {
              analytics.setEnabled(false);
              setVersion((v) => v + 1);
              setSnack({ id: Date.now(), text: t('settings.resetDone') });
            },
            () => Alert.alert(t('settings.resetFailed')),
          ),
      },
    ]);

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TabHeader title={t('settings.title')} />
      <SettingsBody key={version} onReset={confirmReset} />
      <Snackbar message={snack} onDismiss={dismiss} />
    </View>
  );
}

function SettingsBody({ onReset }: { onReset: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [profile, setProfile] = useState<LayoutProfile>('promptOnly');
  const d = useDefaults(profile);
  const { prefs, update } = useAppPrefs();
  const policy = privacyPolicyUrl();
  const scrollModes: ScrollMode[] = voiceAllowed('promptOnly')
    ? ['manual', 'auto', 'voice']
    : ['manual', 'auto'];

  return (
    <Animated.ScrollView contentContainerStyle={styles.body} testID="settings-scroll">
      <SectionTitle>{t('settings.readingSection')}</SectionTitle>
      {d.reading ? (
        <ReadingFields reading={d.reading} onReading={d.updateReading} scrollModes={scrollModes} />
      ) : null}
      <AppText variant="small" tone="muted" style={styles.note}>
        {t('settings.readingNote')}
      </AppText>

      <SectionTitle>{t('settings.layoutSection')}</SectionTitle>
      <View style={styles.layoutHead}>
        <Segmented
          label={t('settings.layoutSection')}
          value={profile}
          onChange={setProfile}
          options={[
            { label: t('settings.profilePromptOnly'), value: 'promptOnly' },
            { label: t('settings.profileFront'), value: 'front' },
            { label: t('settings.profileBack'), value: 'back' },
          ]}
          testID="settings-profile"
        />
        <AppText variant="small" tone="muted" accessibilityLiveRegion="polite">
          {t(`settings.layoutDesc_${profile}`)}
        </AppText>
        {d.layout ? (
          <PrompterPreview
            layout={d.layout}
            text={t('settings.previewText')}
            label={t('settings.previewLabel')}
          />
        ) : null}
      </View>
      {d.layout ? (
        <LayoutFields profile={profile} layout={d.layout} onLayout={d.updateLayout} />
      ) : null}

      <SectionTitle>{t('settings.recordingSection')}</SectionTitle>
      {d.recorder ? (
        <SettingsGroup>
          <SettingsRow
            icon="camera-reverse-outline"
            label={t('settings.camera')}
            below={
              <Segmented
                label={t('settings.camera')}
                value={d.recorder.camera}
                onChange={(v) => d.updateRecorder({ camera: v })}
                options={[
                  { label: t('settings.cameraFront'), value: 'front' },
                  { label: t('settings.cameraBack'), value: 'back' },
                ]}
              />
            }
          />
          <SettingsRow
            icon="film-outline"
            label={t('settings.quality')}
            below={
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
            }
          />
          <SettingsRow
            icon="pulse-outline"
            label={t('settings.fps')}
            below={
              <Segmented
                label={t('settings.fps')}
                value={d.recorder.fps}
                onChange={(v) => d.updateRecorder({ fps: v })}
                options={[
                  { label: '30', value: 30 },
                  { label: '60', value: 60 },
                ]}
              />
            }
          />
          <SettingsRow
            icon="swap-horizontal-outline"
            label={t('settings.mirror')}
            helper={t('settings.mirrorNote')}
            control={
              <Switch
                value={d.recorder.mirrorSavedVideo}
                onValueChange={(v) => d.updateRecorder({ mirrorSavedVideo: v })}
                accessibilityLabel={t('settings.mirror')}
              />
            }
          />
          <SettingsRow
            icon="stop-circle-outline"
            label={t('recorder.autoStop')}
            helper={t('recorder.autoStopHelp')}
            control={
              <Switch
                value={d.recorder.autoStopAtEnd}
                onValueChange={(v) => d.updateRecorder({ autoStopAtEnd: v })}
                accessibilityLabel={t('recorder.autoStop')}
                testID="auto-stop"
              />
            }
          />
        </SettingsGroup>
      ) : null}

      <SectionTitle>{t('settings.storageSection')}</SectionTitle>
      {d.recorder ? (
        <SettingsGroup>
          <SettingsRow
            icon="images-outline"
            label={t('settings.afterSave')}
            below={
              <Segmented
                label={t('settings.afterSave')}
                value={d.recorder.removeAppCopyAfterSave}
                onChange={(v) => d.updateRecorder({ removeAppCopyAfterSave: v })}
                options={[
                  { label: t('settings.afterSaveAsk'), value: 'ask' },
                  { label: t('settings.afterSaveRemove'), value: 'remove' },
                  { label: t('settings.afterSaveKeep'), value: 'keep' },
                ]}
              />
            }
          />
        </SettingsGroup>
      ) : null}

      <SectionTitle>{t('settings.privacySection')}</SectionTitle>
      {prefs ? (
        <SettingsGroup>
          <SettingsRow
            icon="analytics-outline"
            label={t('settings.analytics')}
            helper={t('settings.analyticsNote')}
            control={
              <Switch
                value={prefs.analyticsOptIn}
                onValueChange={(v) => void update({ analyticsOptIn: v })}
                accessibilityLabel={t('settings.analytics')}
                testID="analytics-switch"
              />
            }
          />
        </SettingsGroup>
      ) : null}

      <SectionTitle>{t('settings.aboutSection')}</SectionTitle>
      <SettingsGroup>
        <SettingsRow
          icon="information-circle-outline"
          label={t('settings.version', { version: Constants.expoConfig?.version ?? '' })}
        />
        {policy ? (
          <SettingsRow
            icon="shield-checkmark-outline"
            label={t('settings.privacyPolicy')}
            chevron
            onPress={() => void Linking.openURL(policy)}
          />
        ) : null}
        {feedbackEmail() ? (
          <SettingsRow
            icon="mail-outline"
            label={t('settings.support')}
            chevron
            onPress={() => void openFeedbackEmail(t('feedback.subject'), t('feedback.intro'))}
            testID="send-feedback"
          />
        ) : null}
        <SettingsRow
          icon="document-outline"
          label={t('settings.licenses')}
          chevron
          onPress={() => router.push('/licenses')}
          testID="open-licenses"
        />
        <SettingsRow
          icon="sparkles-outline"
          label={t('settings.showOnboarding')}
          chevron
          onPress={() => void update({ onboarded: false }).then(() => router.push('/onboarding'))}
        />
        {LAB_ENABLED ? (
          <SettingsRow
            icon="flask-outline"
            label={t('home.openLab')}
            chevron
            onPress={() => router.push('/lab')}
            testID="open-lab"
          />
        ) : null}
      </SettingsGroup>

      <View style={styles.reset}>
        <Button
          label={t('settings.resetAll')}
          icon="refresh-outline"
          variant="destructive"
          onPress={onReset}
          testID="reset-settings"
        />
        <AppText variant="small" tone="muted" style={styles.resetNote}>
          {t('settings.resetNote')}
        </AppText>
      </View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: spacing.edge, paddingBottom: spacing.xxl },
  note: { marginTop: spacing.sm, marginHorizontal: spacing.xs },
  layoutHead: { gap: spacing.md, marginBottom: spacing.md },
  reset: { marginTop: spacing.group, alignItems: 'center', gap: spacing.xs },
  resetNote: { textAlign: 'center' },
});
