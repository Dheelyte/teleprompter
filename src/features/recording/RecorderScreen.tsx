import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  offsetForWord,
  PrompterView,
  SettingsSheet,
  usePrompterEngine,
  usePrompterSettings,
  wordAtOffset,
  type IndexedLine,
} from '@/features/prompter';
import { ScrollModeToggle, useVoiceFollow, voiceAllowed, VoiceStatusBadge } from '@/features/voice';
import { useScriptsRepository, formatDuration, type Script } from '@/features/scripts';
import {
  createSettingsRepository,
  DEFAULT_RECORDER,
  profileFor,
  type RecorderSettings,
} from '@/features/settings';
import { useDb } from '@/db';
import { Button, MIN_TOUCH, Snackbar, spacing, type SnackbarMessage } from '@/ui';

import { formatRemaining } from './budget';
import { idFromUri } from './files';
import { getCameraAdapter } from './camera/registry';
import type { CameraHandle } from './camera/types';
import { textAreaRect } from './layout';
import { useLensSide } from './lensSide';
import { isScrolling, canFlip } from './machine';
import { PermissionGate } from './PermissionGate';
import { ReviewPanel } from './ReviewPanel';
import { useRecorder } from './useRecorder';

const COUNTDOWN_OPTIONS = [0, 3, 5, 10] as const;

export function RecorderScreen({ scriptId }: { scriptId: string }) {
  useKeepAwake();
  const { t } = useTranslation();
  const db = useDb();
  const scriptsRepo = useScriptsRepository();
  const [script, setScript] = useState<Script | null | undefined>(undefined);
  const [recorder, setRecorder] = useState<RecorderSettings | null>(null);

  useEffect(() => {
    void scriptsRepo.get(scriptId).then((s) => {
      setScript(s);
      if (s) void scriptsRepo.markOpened(s.id);
    });
    void createSettingsRepository(db)
      .getRecorder()
      .then(setRecorder)
      .catch(() => setRecorder(DEFAULT_RECORDER));
  }, [db, scriptsRepo, scriptId]);

  if (script === undefined || recorder === null) return <View style={styles.black} />;
  if (script === null) {
    return (
      <View style={[styles.black, styles.center]}>
        <Text style={styles.white}>{t('prompter.notFound')}</Text>
      </View>
    );
  }
  return <Recorder script={script} recorder={recorder} />;
}

function Recorder({ script, recorder }: { script: Script; recorder: RecorderSettings }) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const lensSide = useLensSide();
  const adapter = getCameraAdapter();
  const CameraView = adapter.CameraView;
  const cameraRef = useRef<CameraHandle>(null);
  const [sheet, setSheet] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);

  const rec = useRecorder({
    adapter,
    cameraRef,
    scriptId: script.id,
    initialCamera: recorder.camera,
    quality: recorder.videoQuality,
    fps: recorder.fps,
    countdownSec: countdownSec ?? 3,
  });
  const { state } = rec;
  const camera =
    state.name === 'idle' || state.name === 'permissions' ? recorder.camera : state.camera;
  const profile = profileFor('record', camera);
  const settings = usePrompterSettings(script.id, profile);
  const effectiveCountdown = countdownSec ?? settings.reading.countdownSec;

  const onEnd = useCallback(() => {
    if (recorder.autoStopAtEnd) rec.scheduleAutoStop();
  }, [recorder.autoStopAtEnd, rec]);
  const engine = usePrompterEngine(onEnd);
  const lines = useRef<IndexedLine[]>([]);
  const [fallenBack, setFallenBack] = useState(false);
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);
  const voiceOffered = voiceAllowed('record');
  // No drag-to-scroll here, so a saved 'manual' means Auto in the recorder.
  const mode =
    settings.reading.scrollMode === 'voice' && voiceOffered && !fallenBack ? 'voice' : 'auto';
  const voice = useVoiceFollow({
    body: script.body,
    wordToOffset: (w) => offsetForWord(lines.current, w),
    wordAtOffset: (o) => wordAtOffset(lines.current, o),
    onFollow: engine.followTo,
    recording: true,
    // Never block recording: fall back to Auto, mid-take if need be.
    onFallback: (reason) => {
      setFallenBack(true);
      setSnack({ id: Date.now(), text: t(`voice.fallback_${reason}`) });
    },
  });

  // Scrolling starts when recording actually begins, and stops with it.
  const scrolling = isScrolling(state);
  useEffect(() => {
    engine.setFollowing(mode === 'voice');
    if (scrolling) {
      if (mode === 'voice') void voice.start();
      else engine.play();
    } else {
      engine.pause();
      voice.stop('off');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- engine and voice actions are stable
  }, [scrolling, mode]);

  // Back to the top for a new take.
  const isReady = state.name === 'ready';
  useEffect(() => {
    if (isReady) engine.setOffset(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- engine actions are stable
  }, [isReady]);

  const startedAt = state.name === 'recording' ? state.startedAt : null;
  const dismissSnack = useCallback(() => setSnack(null), []);
  // Warnings the user closed stay hidden until the set of warnings changes.
  const [dismissedWarnings, setDismissedWarnings] = useState('');
  const warningKey = rec.warnings.join(',');

  const area = useMemo(
    () =>
      textAreaRect({
        profile: profile === 'promptOnly' ? 'front' : profile,
        layout: settings.layout,
        screen: { width: screen.width, height: screen.height },
        insets,
        lensSide,
      }),
    [profile, settings.layout, screen.width, screen.height, insets, lensSide],
  );

  const setAnchor = useCallback(
    (top: boolean) => settings.updateLayout({ textAnchor: top ? 'top' : 'bottom' }),
    [settings],
  );
  const screenHeight = screen.height;
  const stripDrag = usePanGesture({
    onDeactivate: (e) => {
      'worklet';
      scheduleOnRN(setAnchor, e.absoluteY < screenHeight / 2);
    },
  });

  if (state.name === 'permissions') {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <PermissionGate
          missing={state.missing}
          denied={state.denied}
          onContinue={() => void rec.requestPermissions()}
          onCancel={() => router.back()}
        />
      </>
    );
  }

  if (state.name === 'review') {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <ReviewPanel
          recordingId={idFromUri(state.fileUri) ?? ''}
          notice={
            state.reason === 'interrupted'
              ? t('recorder.stoppedInterrupted')
              : state.reason === 'storage_full' || state.reason === 'max_size'
                ? t('recorder.stoppedStorage')
                : null
          }
          onRerecord={() => rec.dispatch({ type: 'RERECORD' })}
          onDone={() => router.back()}
        />
      </>
    );
  }

  const recording = state.name === 'recording' || state.name === 'stopping';
  const remaining = rec.remainingMs === null ? null : formatRemaining(rec.remainingMs);

  return (
    <View style={styles.black}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar hidden style="light" />

      {state.name !== 'idle' && state.name !== 'error' ? (
        <CameraView
          ref={cameraRef}
          config={{
            facing: camera,
            quality: recorder.videoQuality,
            fps: recorder.fps,
            codec: 'h264',
            stabilization: false,
            mirrorSavedVideo: recorder.mirrorSavedVideo,
            audio: true,
          }}
          active
          style={StyleSheet.absoluteFill}
          onReady={() => rec.dispatch({ type: 'CAMERA_READY' })}
          onError={(e) => rec.dispatch({ type: 'CAMERA_ERROR', code: e.code })}
        />
      ) : null}

      {/* The script is a sibling over the camera view, never a child of it. */}
      {settings.loaded ? (
        <PrompterView
          body={script.body}
          layout={settings.layout}
          wpm={settings.reading.speedWpm}
          engine={engine}
          solidBackground={null}
          textColor="#FFFFFF"
          textShadow
          style={[
            styles.area,
            { top: area.top, left: area.left, width: area.width, height: area.height },
          ]}
          onIndex={(l) => {
            lines.current = l;
          }}
        />
      ) : null}

      {mode === 'voice' && recording ? (
        <View
          style={[styles.voiceBadge, { top: insets.top + MIN_TOUCH + spacing.md }]}
          pointerEvents="none"
        >
          <VoiceStatusBadge store={voice.status} />
        </View>
      ) : null}

      {voiceOffered && state.name === 'ready' ? (
        <View
          style={[styles.voiceBadge, { bottom: insets.bottom + spacing.lg + 92 }]}
          pointerEvents="box-none"
        >
          <ScrollModeToggle
            value={mode}
            manualAvailable={false}
            voiceAvailable
            onChange={(m) => {
              setFallenBack(false);
              settings.updateReading({ scrollMode: m });
            }}
          />
        </View>
      ) : null}

      {profile === 'back' && !recording ? (
        <GestureDetector gesture={stripDrag}>
          <View
            style={[
              styles.handle,
              settings.layout.textAnchor === 'bottom'
                ? { top: area.top - 28 }
                : { top: area.top + area.height + 4 },
            ]}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t('recorder.dragStrip')}
            accessibilityValue={{
              text:
                settings.layout.textAnchor === 'top'
                  ? t('recorder.stripTop')
                  : t('recorder.stripBottom'),
            }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => setAnchor(e.nativeEvent.actionName === 'increment')}
          >
            <View style={styles.handleBar} />
          </View>
        </GestureDetector>
      ) : null}

      {/* Top bar: close, timer, settings */}
      <View
        style={[
          styles.topBar,
          {
            top: insets.top + spacing.xs,
            left: insets.left + spacing.md,
            right: insets.right + spacing.md,
          },
        ]}
        pointerEvents="box-none"
      >
        <Round
          label="✕"
          a11y={t('recorder.close')}
          onPress={() => router.back()}
          disabled={recording}
          testID="recorder-close"
        />
        <View style={styles.timerBox} accessibilityLiveRegion="polite">
          {recording ? <ElapsedTimer startedAt={startedAt} /> : null}
          {remaining ? (
            <Text style={styles.small}>
              {remaining.unit === 'h'
                ? t('recorder.remainingHours', {
                    value: remaining.value,
                    minutes: remaining.minutes ?? 0,
                  })
                : t('recorder.remaining', {
                    value: remaining.value,
                    unit: t(remaining.unit === 'min' ? 'recorder.unitMin' : 'recorder.unitS'),
                  })}
            </Text>
          ) : null}
        </View>
        <Round
          label="⚙"
          a11y={t('recorder.settings')}
          onPress={() => setSheet(true)}
          disabled={recording}
          testID="recorder-settings"
        />
      </View>

      {rec.warnings.length > 0 && !recording && dismissedWarnings !== warningKey ? (
        <View style={[styles.warning, { bottom: insets.bottom + 120 }]} accessibilityRole="alert">
          <View style={styles.flex}>
            {rec.warnings.map((w) => (
              <Text key={w} style={styles.warningText}>
                {t(
                  w === 'low_storage'
                    ? 'recorder.lowStorage'
                    : w === 'no_storage'
                      ? 'recorder.noStorage'
                      : 'recorder.lowBattery',
                )}
              </Text>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.dismiss')}
            onPress={() => setDismissedWarnings(warningKey)}
            style={styles.warningClose}
            testID="recorder-warning-dismiss"
          >
            <Text style={styles.roundText}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {state.name === 'countdown' ? (
        <View style={styles.countdown} accessibilityLiveRegion="assertive">
          <Text
            style={styles.countdownText}
            accessibilityLabel={t('recorder.countdown', { n: state.remaining })}
          >
            {state.remaining}
          </Text>
          <Button
            label={t('recorder.cancelCountdown')}
            variant="secondary"
            onPress={() => rec.dispatch({ type: 'CANCEL_COUNTDOWN' })}
            testID="cancel-countdown"
          />
        </View>
      ) : null}

      {state.name === 'error' ? (
        <View
          style={[styles.countdown, { backgroundColor: 'rgba(0,0,0,0.8)' }]}
          accessibilityRole="alert"
        >
          <Text style={[styles.white, styles.errorTitle]}>{t('recorder.errorTitle')}</Text>
          <Text style={styles.white}>{t(`recorder.error_${state.code}`)}</Text>
          {state.retryable ? (
            <Button
              label={t('common.retry')}
              onPress={() => rec.dispatch({ type: 'RETRY' })}
              testID="recorder-retry"
            />
          ) : null}
          <Button label={t('recorder.back')} variant="secondary" onPress={() => router.back()} />
        </View>
      ) : null}

      {/* Bottom bar: countdown choice, record/stop, flip */}
      {state.name !== 'error' ? (
        <View
          style={[styles.bottomBar, { bottom: insets.bottom + spacing.lg }]}
          pointerEvents="box-none"
        >
          <Round
            label={effectiveCountdown === 0 ? '0s' : `${effectiveCountdown}s`}
            a11y={
              effectiveCountdown === 0
                ? t('recorder.countdownOff')
                : t('recorder.countdownSec', { n: effectiveCountdown })
            }
            onPress={() => {
              const i = COUNTDOWN_OPTIONS.indexOf(
                effectiveCountdown as (typeof COUNTDOWN_OPTIONS)[number],
              );
              const next = COUNTDOWN_OPTIONS[(i + 1) % COUNTDOWN_OPTIONS.length] ?? 3;
              setCountdownSec(next);
              settings.updateReading({ countdownSec: next });
            }}
            disabled={state.name !== 'ready'}
            testID="countdown-choice"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={recording ? t('recorder.stop') : t('recorder.record')}
            accessibilityState={{
              disabled: state.name === 'stopping' || (state.name === 'ready' && !state.cameraReady),
            }}
            disabled={
              state.name === 'stopping' ||
              (state.name === 'ready' && !state.cameraReady) ||
              state.name === 'countdown'
            }
            onPress={() => (recording ? rec.stop('user') : rec.start())}
            style={[
              styles.recordOuter,
              { opacity: state.name === 'ready' && !state.cameraReady ? 0.5 : 1 },
            ]}
            testID="record-button"
          >
            <View style={recording ? styles.stopInner : styles.recordInner} />
          </Pressable>
          <Round
            label="⟲"
            a11y={canFlip(state) ? t('recorder.flip') : t('recorder.flipDisabled')}
            onPress={() => rec.dispatch({ type: 'FLIP' })}
            disabled={!canFlip(state)}
            testID="flip-camera"
          />
        </View>
      ) : null}

      {state.name === 'stopping' ? (
        <Text style={[styles.white, styles.status, { bottom: insets.bottom + 100 }]}>
          {t('recorder.stopping')}
        </Text>
      ) : state.name === 'recording' && state.startedAt === null ? (
        <Text style={[styles.white, styles.status, { bottom: insets.bottom + 100 }]}>
          {t('recorder.starting')}
        </Text>
      ) : null}

      <Snackbar message={snack} onDismiss={dismissSnack} />
      {sheet ? (
        <SettingsSheet
          profile={profile}
          reading={settings.reading}
          layout={settings.layout}
          scope={settings.scope}
          onScope={settings.setScope}
          onReading={settings.updateReading}
          onLayout={settings.updateLayout}
          onClose={() => setSheet(false)}
        />
      ) : null}
    </View>
  );
}

/** Re-renders itself twice a second; the rest of the recorder doesn't. */
function ElapsedTimer({ startedAt }: { startedAt: number | null }) {
  const { t } = useTranslation();
  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setElapsedMs(Date.now() - startedAt), 500);
    return () => clearInterval(id);
  }, [startedAt]);
  const time = formatDuration(startedAt === null ? 0 : elapsedMs);
  return (
    <Text style={styles.timer} accessibilityLabel={t('recorder.elapsed', { time })}>
      ● {time}
    </Text>
  );
}

function Round({
  label,
  a11y,
  onPress,
  disabled,
  testID,
}: {
  label: string;
  a11y: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.round, { opacity: disabled ? 0.35 : pressed ? 0.7 : 1 }]}
    >
      <Text style={styles.roundText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  black: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center' },
  white: { color: '#FFFFFF', textAlign: 'center' },
  area: { position: 'absolute' },
  handle: {
    position: 'absolute',
    alignSelf: 'center',
    width: 96,
    height: MIN_TOUCH / 2 + 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: { width: 48, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.8)' },
  topBar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerBox: { alignItems: 'center' },
  timer: { color: '#FF5252', fontWeight: '700', fontVariant: ['tabular-nums'], fontSize: 16 },
  small: { color: '#FFFFFF', fontSize: 12, opacity: 0.9 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  round: {
    minWidth: MIN_TOUCH,
    height: MIN_TOUCH,
    paddingHorizontal: spacing.sm,
    borderRadius: MIN_TOUCH / 2,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  recordOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#E53935' },
  stopInner: { width: 30, height: 30, borderRadius: 6, backgroundColor: '#E53935' },
  countdown: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  countdownText: {
    color: '#FFFFFF',
    fontSize: 120,
    fontWeight: '800',
    textShadowColor: '#000',
    textShadowRadius: 12,
  },
  errorTitle: { fontSize: 22, fontWeight: '700' },
  warning: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: 'rgba(183,28,28,0.9)',
    borderRadius: 10,
    padding: spacing.md,
    paddingRight: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  warningText: { color: '#FFFFFF', fontWeight: '600' },
  warningClose: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: spacing.xs },
  voiceBadge: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  status: { position: 'absolute', left: 0, right: 0, fontWeight: '600' },
});
