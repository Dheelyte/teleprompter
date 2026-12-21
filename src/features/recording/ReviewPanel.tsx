import { useVideoPlayer, VideoView } from 'expo-video';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDuration } from '@/lib/text';
import { Button, spacing } from '@/ui';

/** Plays back the take just recorded. Save, share and delete arrive in checkpoint 3b. */
export function ReviewPanel({
  fileUri,
  durationMs,
  notice,
  onRerecord,
  onDone,
}: {
  fileUri: string;
  durationMs: number;
  notice: string | null;
  onRerecord: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(fileUri, (p) => {
    p.loop = false;
  });
  return (
    <View
      style={[styles.wrap, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.md }]}
      testID="review"
    >
      <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />
      {notice ? (
        <Text style={styles.notice} accessibilityRole="alert">
          {notice}
        </Text>
      ) : null}
      <Text style={styles.meta}>{t('review.duration', { time: formatDuration(durationMs) })}</Text>
      <View style={styles.row}>
        <Button
          label={t('review.rerecord')}
          variant="secondary"
          onPress={onRerecord}
          testID="rerecord"
          style={styles.grow}
        />
        <Button
          label={t('review.done')}
          onPress={onDone}
          testID="review-done"
          style={styles.grow}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#000', gap: spacing.md },
  video: { flex: 1 },
  notice: { color: '#FFD54F', textAlign: 'center', paddingHorizontal: spacing.lg },
  meta: { color: '#FFFFFF', textAlign: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg },
  grow: { flex: 1 },
});
