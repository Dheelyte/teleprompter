import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  offsetForWord,
  PrompterView,
  SettingsSheet,
  SpeedPill,
  usePrompterEngine,
  usePrompterSettings,
  wordAtOffset,
  type IndexedLine,
} from '@/features/prompter';
import { ScrollModeToggle, useVoiceFollow, voiceAllowed, VoiceStatusBadge } from '@/features/voice';
import { useScriptsRepository, type Script } from '@/features/scripts';
import {
  createSettingsRepository,
  DEFAULT_RECORDER,
  profileFor,
  type RecorderSettings,
} from '@/features/settings';
import { useDb } from '@/db';
import {
  AppText,
  Button,
  ForceDark,
  Icon,
  IconButton,
  MIN_TOUCH,
  Snackbar,
  palette,
  radius,
  spacing,
  typeScale,
  type SnackbarMessage,
} from '@/ui';

import { formatRemaining } from './budget';
import { idFromUri } from './files';
import { getCameraAdapter } from './camera/registry';
import type { CameraHandle } from './camera/types';
import { textAreaRect } from './layout';
import { useLensSide } from './lensSide';
import { isScrolling, canFlip } from './machine';
import { PermissionGate } from './PermissionGate';
import {
  CountdownChip,
  CountdownNumber,
  OnAirGlow,
  RecordButton,
  Scrims,
  TimerPill,
} from './RecorderChrome';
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
  // Always dark: the recorder, its sheets and its review sit on the camera.
  return (
    <ForceDark>
      {script === null ? (
        <View style={[styles.black, styles.center]}>
          <AppText variant="body" style={styles.centerText}>
            {t('prompter.notFound')}
          </AppText>
        </View>
      ) : (
        <Recorder script={script} recorder={recorder} />
      )}
    </ForceDark>
  );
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
  const ready = state.name === 'ready';
  const showSpeed = mode === 'auto' && (ready || state.name === 'recording');
  // Stack above the record button: speed pill, then the scroll-mode toggle.
  const recordTop = insets.bottom + spacing.lg + RECORD_SIZE;
  const speedBottom = recordTop + spacing.md;
  const modeBottom = speedBottom + (showSpeed ? MIN_TOUCH + spacing.sm : 0);
  const warningBottom = modeBottom + (voiceOffered && ready ? MIN_TOUCH + spacing.md : 0);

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

      <Scrims top={insets.top + 112} bottom={insets.bottom + 200} />

      {/* The script is a sibling over the camera view, never a child of it. */}
      {settings.loaded ? (
        <PrompterView
          body={script.body}
          layout={settings.layout}
          wpm={settings.reading.speedWpm}
          engine={engine}
          solidBackground={null}
          textColor={palette.scriptWhite}
          // The back-camera strip sits over a busier, brighter picture.
          textShadow={profile === 'back'}
          style={[
            styles.area,
            { top: area.top, left: area.left, width: area.width, height: area.height },
          ]}
          onIndex={(l) => {
            lines.current = l;
          }}
        />
      ) : null}

      {state.name === 'recording' ? <OnAirGlow /> : null}

      {mode === 'voice' && recording ? (
        <View
          style={[styles.centerRow, { top: insets.top + MIN_TOUCH + spacing.lg }]}
          pointerEvents="none"
        >
          <VoiceStatusBadge store={voice.status} />
        </View>
      ) : null}

      {voiceOffered && ready ? (
        <View style={[styles.centerRow, { bottom: modeBottom }]} pointerEvents="box-none">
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

      {showSpeed ? (
        <View style={[styles.centerRow, { bottom: speedBottom }]} pointerEvents="box-none">
          <SpeedPill
            wpm={settings.reading.speedWpm}
            onChange={(wpm) => settings.updateReading({ speedWpm: wpm })}
            onOpen={recording ? undefined : () => setSheet(true)}
          />
        </View>
      ) : null}

      {profile === 'back' && !recording ? (
        <GestureDetector gesture={stripDrag}>
          <View
            style={[
              styles.handle,
              settings.layout.textAnchor === 'bottom'
                ? { top: area.top - HANDLE_HEIGHT }
                : { top: area.top + area.height },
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
            testID="strip-handle"
          >
            <View style={styles.handleBar} />
          </View>
        </GestureDetector>
      ) : null}

      {/* Top bar: close, timer or space left, display settings */}
      <View
        style={[
          styles.topBar,
          {
            top: insets.top + spacing.sm,
            left: insets.left + spacing.lg,
            right: insets.right + spacing.lg,
          },
        ]}
        pointerEvents="box-none"
      >
        <IconButton
          icon="close"
          variant="camera"
          label={t('recorder.close')}
          onPress={() => router.back()}
          disabled={recording}
          testID="recorder-close"
        />
        <View style={styles.timerBox} accessibilityLiveRegion="polite">
          {recording ? (
            <TimerPill startedAt={startedAt} />
          ) : remaining ? (
            <Text allowFontScaling={false} style={styles.small} testID="space-left">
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
        <IconButton
          icon="options-outline"
          variant="camera"
          label={t('recorder.settings')}
          onPress={() => setSheet(true)}
          disabled={recording}
          testID="recorder-settings"
        />
      </View>

      {rec.warnings.length > 0 && !recording && dismissedWarnings !== warningKey ? (
        <View
          style={[styles.warning, { bottom: warningBottom }]}
          accessibilityRole="alert"
          testID="recorder-warning"
        >
          <Icon name="warning-outline" color={palette.tungsten} />
          <View style={styles.warningTexts}>
            {rec.warnings.map((w) => (
              <AppText key={w} variant="small" style={styles.onGlass}>
                {t(
                  w === 'low_storage'
                    ? 'recorder.lowStorage'
                    : w === 'no_storage'
                      ? 'recorder.noStorage'
                      : 'recorder.lowBattery',
                )}
              </AppText>
            ))}
          </View>
          <IconButton
            icon="close"
            label={t('common.dismiss')}
            onPress={() => setDismissedWarnings(warningKey)}
            color={palette.scriptWhite}
            testID="recorder-warning-dismiss"
          />
        </View>
      ) : null}

      {state.name === 'countdown' ? (
        <View style={styles.overlay} accessibilityLiveRegion="assertive">
          <CountdownNumber key={state.remaining} n={state.remaining} />
          <Button
            label={t('recorder.cancelCountdown')}
            variant="secondary"
            onPress={() => rec.dispatch({ type: 'CANCEL_COUNTDOWN' })}
            testID="cancel-countdown"
          />
        </View>
      ) : null}

      {state.name === 'error' ? (
        <View style={[styles.overlay, styles.errorBg]} accessibilityRole="alert">
          <Icon name="alert-circle-outline" color={palette.scriptWhite} size={40} />
          <AppText variant="sectionTitle" style={styles.centerText}>
            {t('recorder.errorTitle')}
          </AppText>
          <AppText variant="body" tone="muted" style={styles.centerText}>
            {t(`recorder.error_${state.code}`)}
          </AppText>
          <View style={styles.errorButtons}>
            {state.retryable ? (
              <Button
                label={t('common.retry')}
                onPress={() => rec.dispatch({ type: 'RETRY' })}
                testID="recorder-retry"
              />
            ) : null}
            <Button label={t('recorder.back')} variant="secondary" onPress={() => router.back()} />
          </View>
        </View>
      ) : null}

      {/* Bottom bar: countdown choice, record/stop, flip */}
      {state.name !== 'error' ? (
        <View
          style={[styles.bottomBar, { bottom: insets.bottom + spacing.lg }]}
          pointerEvents="box-none"
        >
          <View style={styles.side}>
            {recording ? null : (
              <CountdownChip
                seconds={effectiveCountdown}
                disabled={!ready}
                onPress={() => {
                  const i = COUNTDOWN_OPTIONS.indexOf(
                    effectiveCountdown as (typeof COUNTDOWN_OPTIONS)[number],
                  );
                  const next = COUNTDOWN_OPTIONS[(i + 1) % COUNTDOWN_OPTIONS.length] ?? 3;
                  setCountdownSec(next);
                  settings.updateReading({ countdownSec: next });
                }}
              />
            )}
          </View>
          <RecordButton
            recording={recording}
            label={recording ? t('recorder.stop') : t('recorder.record')}
            disabled={
              state.name === 'stopping' ||
              (ready && !state.cameraReady) ||
              state.name === 'countdown'
            }
            dimmed={ready && !state.cameraReady}
            onPress={() => (recording ? rec.stop('user') : rec.start())}
          />
          <View style={styles.side}>
            {recording ? null : (
              <IconButton
                icon="camera-reverse-outline"
                variant="camera"
                label={canFlip(state) ? t('recorder.flip') : t('recorder.flipDisabled')}
                onPress={() => rec.dispatch({ type: 'FLIP' })}
                disabled={!canFlip(state)}
                testID="flip-camera"
              />
            )}
          </View>
        </View>
      ) : null}

      {state.name === 'stopping' || (state.name === 'recording' && state.startedAt === null) ? (
        <Text
          allowFontScaling={false}
          style={[styles.status, { bottom: recordTop + spacing.md }]}
          accessibilityLiveRegion="polite"
        >
          {state.name === 'stopping' ? t('recorder.stopping') : t('recorder.starting')}
        </Text>
      ) : null}

      <Snackbar message={snack} onDismiss={dismissSnack} bottomOffset={recordTop} />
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

const RECORD_SIZE = 76;
const HANDLE_HEIGHT = 32;

const styles = StyleSheet.create({
  black: { flex: 1, backgroundColor: palette.glassBlack },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  centerText: { textAlign: 'center' },
  onGlass: { color: palette.scriptWhite },
  area: { position: 'absolute' },
  centerRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  handle: {
    position: 'absolute',
    alignSelf: 'center',
    width: 96,
    height: HANDLE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: { width: 44, height: 5, borderRadius: 3, backgroundColor: 'rgba(244,239,230,0.85)' },
  topBar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  timerBox: { flex: 1, alignItems: 'center' },
  small: { ...typeScale.small, color: palette.scriptWhite, textAlign: 'center', opacity: 0.9 },
  bottomBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  side: { width: 96, alignItems: 'center' },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  errorBg: { backgroundColor: 'rgba(20,25,51,0.92)' },
  errorButtons: { gap: spacing.sm, alignSelf: 'stretch', paddingHorizontal: spacing.xl },
  warning: {
    position: 'absolute',
    left: spacing.edge,
    right: spacing.edge,
    backgroundColor: palette.raisedIndigo,
    borderRadius: radius.group,
    paddingLeft: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  warningTexts: { flex: 1, gap: spacing.xs, paddingVertical: spacing.md },
  status: {
    ...typeScale.button,
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    color: palette.scriptWhite,
  },
});
