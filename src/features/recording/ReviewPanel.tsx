import * as Haptics from 'expo-haptics';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDuration } from '@/lib/text';
import { Button, Snackbar, spacing, type SnackbarMessage } from '@/ui';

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

  if (rec === undefined) return <View style={styles.wrap} />;
  if (rec === null) {
    return (
      <View style={[styles.wrap, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.meta}>{t('review.notFound')}</Text>
        <Button label={t('review.done')} onPress={onDone} />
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
  return (
    <View
      style={[styles.wrap, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.md }]}
      testID="review"
    >
      {hasFile ? (
        <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />
      ) : (
        <View style={[styles.video, styles.center]}>
          <Text style={styles.meta}>{t('review.appCopyRemoved')}</Text>
        </View>
      )}
      {notice ? (
        <Text style={styles.notice} accessibilityRole="alert">
          {notice}
        </Text>
      ) : null}
      <Text style={styles.meta}>
        {rec.durationMs !== null
          ? t('review.duration', { time: formatDuration(rec.durationMs) })
          : ''}
        {rec.sizeBytes ? ` · ${formatBytes(rec.sizeBytes)}` : ''}
        {rec.galleryAssetId ? ` · ${t('review.inGallery')}` : ''}
      </Text>

      {offer ? (
        <View style={styles.offer} accessibilityRole="alert" testID="remove-copy-offer">
          <Text style={styles.offerTitle}>{t('review.removeCopyTitle')}</Text>
          <Text style={styles.meta}>
            {t('review.removeCopyBody', { size: formatBytes(rec.sizeBytes ?? 0) })}
          </Text>
          <View style={styles.rememberRow}>
            <Switch
              value={remember}
              onValueChange={setRemember}
              accessibilityLabel={t('review.remember')}
            />
            <Text style={styles.meta}>{t('review.remember')}</Text>
          </View>
          <View style={styles.row}>
            <Button
              label={t('review.keepCopy')}
              variant="secondary"
              onPress={() => void answerOffer(false)}
              style={styles.grow}
            />
            <Button
              label={t('review.removeCopy')}
              onPress={() => void answerOffer(true)}
              style={styles.grow}
              testID="remove-copy"
            />
          </View>
        </View>
      ) : null}

      <View style={styles.row}>
        {hasFile ? (
          <Button
            label={t('review.saveToGallery')}
            onPress={() => void onSave()}
            disabled={busy}
            style={styles.grow}
            testID="save-to-gallery"
          />
        ) : null}
        {hasFile ? (
          <Button
            label={t('review.share')}
            variant="secondary"
            onPress={() => void actions.share(rec.fileUri ?? '')}
            style={styles.grow}
            testID="share-take"
          />
        ) : null}
      </View>
      <View style={styles.row}>
        <Button
          label={t('review.delete')}
          variant="danger"
          onPress={onDelete}
          style={styles.grow}
          testID="delete-take"
        />
        {onRerecord ? (
          <Button
            label={t('review.rerecord')}
            variant="secondary"
            onPress={onRerecord}
            testID="rerecord"
            style={styles.grow}
          />
        ) : null}
        <Button
          label={t('review.done')}
          variant="secondary"
          onPress={onDone}
          testID="review-done"
          style={styles.grow}
        />
      </View>
      <Snackbar message={snack} onDismiss={() => setSnack(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#000', gap: spacing.md },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  video: { flex: 1 },
  notice: { color: '#FFD54F', textAlign: 'center', paddingHorizontal: spacing.lg },
  meta: { color: '#FFFFFF', textAlign: 'center' },
  row: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg },
  grow: { flex: 1 },
  offer: {
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: '#263238',
    gap: spacing.sm,
  },
  offerTitle: { color: '#FFFFFF', fontWeight: '700', fontSize: 17, textAlign: 'center' },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
  },
});
