import * as Haptics from 'expo-haptics';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDuration } from '@/lib/text';
import {
  AppText,
  Button,
  Icon,
  IconButton,
  MIN_TOUCH,
  Snackbar,
  Switch,
  palette,
  radius,
  spacing,
  useTheme,
  type SnackbarMessage,
} from '@/ui';

import { useRecorderSettings, useRecording, useTakeActions } from './hooks';
import { formatBytes } from './takeActions';

/**
 * Plays a take and offers Save to gallery, Share, Delete and (after a
 * recording) Re-record. Used right after recording and from the Recordings list.
 */
export function ReviewPanel({
  recordingId,
  notice,
  onRerecord,
  onDone,
}: {
  recordingId: string;
  notice: string | null;
  onRerecord?: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const rec = useRecording(recordingId);
  const actions = useTakeActions();
  const recorder = useRecorderSettings();
  const [busy, setBusy] = useState(false);
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);
  const [offer, setOffer] = useState(false);
  const [remember, setRemember] = useState(false);
  const player = useVideoPlayer(rec?.fileUri ?? null, (p) => {
    p.loop = false;
  });

  const show = (text: string) => setSnack({ id: Date.now(), text });

  if (rec === undefined) return <View style={[styles.wrap, { backgroundColor: colors.bg }]} />;
  if (rec === null) {
    return (
      <View
        style={[styles.wrap, styles.center, { backgroundColor: colors.bg, paddingTop: insets.top }]}
      >
        <AppText variant="body" tone="muted">
          {t('review.notFound')}
        </AppText>
        <Button label={t('review.done')} variant="secondary" onPress={onDone} />
      </View>
    );
  }

  const onSave = async () => {
    setBusy(true);
    try {
      const r = await actions.save(rec.id);
      if (r.kind === 'permission_denied') {
        Alert.alert(t('review.saveFailed'), t('review.permissionDenied'), [
          { text: t('review.cancel'), style: 'cancel' },
          { text: t('review.openSettings'), onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
      if (r.kind === 'failed' || r.kind === 'no_file') {
        show(t('review.saveFailed'));
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
      const choice = recorder.settings?.removeAppCopyAfterSave ?? 'ask';
      if (choice === 'remove') {
        show((await actions.removeCopy(rec.id)) ? t('review.savedNoCopy') : t('review.saved'));
      } else {
        show(t('review.saved'));
        if (choice === 'ask') setOffer(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const answerOffer = async (remove: boolean) => {
    setOffer(false);
    if (remember) recorder.update({ removeAppCopyAfterSave: remove ? 'remove' : 'keep' });
    if (remove && (await actions.removeCopy(rec.id))) show(t('review.savedNoCopy'));
  };

  const onDelete = () =>
    Alert.alert(t('review.deleteTitle'), t('review.deleteBody'), [
      { text: t('review.cancel'), style: 'cancel' },
      {
        text: t('review.delete'),
        style: 'destructive',
        onPress: () => void actions.remove(rec.id).then(onDone),
      },
    ]);

  const hasFile = rec.fileUri !== null;
  const details = [
    rec.durationMs !== null ? t('review.duration', { time: formatDuration(rec.durationMs) }) : null,
    rec.sizeBytes ? formatBytes(rec.sizeBytes) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + spacing.md,
        },
      ]}
      testID="review"
    >
      <View style={styles.header}>
        <IconButton icon="close" label={t('review.done')} onPress={onDone} testID="review-done" />
        <View style={styles.headerText}>
          <AppText variant="small" tone="muted" style={styles.centerText}>
            {details}
          </AppText>
          {rec.galleryAssetId ? (
            <View style={styles.galleryRow}>
              <Icon name="checkmark-circle-outline" size={16} color={colors.accentText} />
              <AppText variant="small" tone="accent">
                {t('review.inGallery')}
              </AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <View style={[styles.frame, { backgroundColor: colors.glass }]}>
        {hasFile ? (
          <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />
        ) : (
          <View style={[styles.video, styles.center]}>
            <Icon name="images-outline" color={palette.lavenderGrey} size={32} />
            <AppText variant="body" style={[styles.centerText, styles.onGlass]}>
              {t('review.appCopyRemoved')}
            </AppText>
          </View>
        )}
      </View>
      {notice ? (
        <AppText variant="small" tone="accent" style={styles.notice} accessibilityRole="alert">
          {notice}
        </AppText>
      ) : null}

      {offer ? (
        <View
          style={[styles.offer, { backgroundColor: colors.surface }]}
          accessibilityRole="alert"
          testID="remove-copy-offer"
        >
          <AppText variant="bodyMedium">{t('review.removeCopyTitle')}</AppText>
          <AppText variant="small" tone="muted">
            {t('review.removeCopyBody', { size: formatBytes(rec.sizeBytes ?? 0) })}
          </AppText>
          <View style={styles.rememberRow}>
            <AppText variant="small" style={styles.flex}>
              {t('review.remember')}
            </AppText>
            <Switch
              value={remember}
              onValueChange={setRemember}
              accessibilityLabel={t('review.remember')}
            />
          </View>
          <View style={styles.row}>
            <Button
              label={t('review.keepCopy')}
              variant="secondary"
              onPress={() => void answerOffer(false)}
              grow
            />
            <Button
              label={t('review.removeCopy')}
              variant="secondary"
              onPress={() => void answerOffer(true)}
              grow
              testID="remove-copy"
            />
          </View>
        </View>
      ) : null}

      <View style={styles.actions}>
        {hasFile ? (
          <View style={styles.row}>
            <Button
              label={t('review.saveToGallery')}
              icon="download-outline"
              onPress={() => void onSave()}
              disabled={busy}
              grow
              testID="save-to-gallery"
            />
            <Button
              label={t('review.share')}
              icon="share-outline"
              variant="secondary"
              onPress={() => void actions.share(rec.fileUri ?? '')}
              grow
              testID="share-take"
            />
          </View>
        ) : null}
        <View style={styles.row}>
          {onRerecord ? (
            <Button
              label={t('review.rerecord')}
              icon="refresh-outline"
              variant="quiet"
              onPress={onRerecord}
              testID="rerecord"
              grow
            />
          ) : null}
          <Button
            label={t('review.delete')}
            variant="destructive"
            onPress={onDelete}
            grow
            testID="delete-take"
          />
        </View>
      </View>
      <Snackbar message={snack} onDismiss={() => setSnack(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { flex: 1, gap: spacing.md },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  centerText: { textAlign: 'center' },
  onGlass: { color: palette.scriptWhite },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  headerText: { flex: 1, alignItems: 'center', gap: spacing.xxs },
  headerSpacer: { width: MIN_TOUCH },
  galleryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  frame: { flex: 1, marginHorizontal: spacing.edge, borderRadius: radius.card, overflow: 'hidden' },
  video: { flex: 1 },
  notice: { textAlign: 'center', paddingHorizontal: spacing.edge },
  actions: { gap: spacing.sm, paddingHorizontal: spacing.edge },
  row: { flexDirection: 'row', gap: spacing.sm },
  offer: {
    marginHorizontal: spacing.edge,
    padding: spacing.lg,
    borderRadius: radius.card,
    gap: spacing.sm,
  },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
});
