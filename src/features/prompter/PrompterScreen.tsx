import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useScriptsRepository, type Script } from '@/features/scripts';
import { LIMITS, type ScrollMode } from '@/features/settings';
import {
  ScrollModeToggle,
  useVoiceFollow,
  voiceAllowed,
  VoiceStatusBadge,
  type VoiceFallbackReason,
} from '@/features/voice';
import { analytics } from '@/lib/analytics';
import { LAB_ENABLED } from '@/lib/env';
import {
  AppText,
  Button,
  ForceDark,
  Icon,
  IconButton,
  MIN_TOUCH,
  PressableScale,
  Snackbar,
  palette,
  spacing,
  typeScale,
  type SnackbarMessage,
} from '@/ui';

import { FrameCounterOverlay, useFrameStats } from './FrameCounter';
import { offsetForWord, wordAtOffset, type IndexedLine } from './lineIndex';
import { PrompterView } from './PrompterView';
import { SettingsSheet } from './SettingsSheet';
import { SpeedPill } from './SpeedPill';
import { usePrompterEngine } from './usePrompterEngine';
import { usePrompterGestures } from './usePrompterGestures';
import { usePrompterSettings } from './usePrompterSettings';

export const CONTROLS_HIDE_MS = 3000;

function LabFrameCounter() {
  const { t } = useTranslation();
  const { snapshot } = useFrameStats(true);
  return (
    <FrameCounterOverlay
      snapshot={snapshot}
      label={t('lab.frameStats', {
        fps: snapshot.fps,
        dropped: snapshot.dropped,
        pct: snapshot.pct,
      })}
    />
  );
}

/** Prompt-only mode: full-screen text, no camera. For glass rigs and rehearsing. */
export function PrompterScreen({ scriptId }: { scriptId: string }) {
  useKeepAwake();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const repo = useScriptsRepository();
  const [script, setScript] = useState<Script | null | undefined>(undefined);
  const settings = usePrompterSettings(scriptId, 'promptOnly');
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [controls, setControls] = useState(true);
  const [sheet, setSheet] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lines = useRef<IndexedLine[]>([]);
  const [voiceOn, setVoiceOn] = useState(false);
  const [fallenBack, setFallenBack] = useState(false);
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);

  useEffect(() => {
    analytics.track({ name: 'prompt_only_opened' });
    void repo.get(scriptId).then((s) => {
      setScript(s);
      if (s) void repo.markOpened(s.id);
    });
  }, [repo, scriptId]);

  const poke = useCallback(() => {
    setControls(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControls(false), CONTROLS_HIDE_MS);
  }, []);

  useEffect(() => {
    // Controls start visible; hide them after the first period of inactivity.
    hideTimer.current = setTimeout(() => setControls(false), CONTROLS_HIDE_MS);
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  const engine = usePrompterEngine(
    () => {
      setEnded(true);
      setControls(true);
    },
    (p) => {
      setPlaying(p);
      if (p) setEnded(false);
    },
  );

  const voiceOffered = voiceAllowed('promptOnly');
  const savedMode = settings.reading.scrollMode;
  const mode: ScrollMode =
    savedMode === 'voice' && (!voiceOffered || fallenBack) ? 'auto' : savedMode;

  const voice = useVoiceFollow({
    body: script?.body ?? '',
    wordToOffset: (w) => offsetForWord(lines.current, w),
    wordAtOffset: (o) => wordAtOffset(lines.current, o),
    onFollow: engine.followTo,
    recording: false,
    onFallback: (reason: VoiceFallbackReason) => {
      setVoiceOn(false);
      setFallenBack(true);
      setSnack({ id: Date.now(), text: t(`voice.fallback_${reason}`) });
    },
  });

  // Entering or leaving Voice switches the engine between follow and speed modes.
  const { setFollowing, pause } = engine;
  const { stop: stopVoice } = voice;
  useEffect(() => {
    pause();
    setFollowing(mode === 'voice');
    if (mode !== 'voice') stopVoice('off');
  }, [mode, setFollowing, pause, stopVoice]);

  const toggleRun = useCallback(() => {
    if (mode === 'auto') engine.toggle();
    else if (mode === 'voice') {
      if (voiceOn) {
        voice.stop('paused');
        setVoiceOn(false);
      } else {
        setVoiceOn(true);
        void voice.start();
      }
    }
  }, [mode, engine, voice, voiceOn]);

  const onMode = (m: ScrollMode) => {
    setFallenBack(false);
    setVoiceOn(false);
    settings.updateReading({ scrollMode: m });
    poke();
  };

  const onPinchEnd = useCallback(
    (next: number) => {
      const size = Math.max(LIMITS.fontSize.min, Math.min(LIMITS.fontSize.max, next));
      settings.updateLayout({ fontSize: size });
      engine.pinchScale.set(1);
      poke();
    },
    [settings, engine, poke],
  );

  const gesture = usePrompterGestures({
    engine,
    fontSize: settings.layout.fontSize,
    onTap: () => {
      toggleRun();
      poke();
    },
    onInteract: poke,
    onPinchEnd,
    onScrubEnd: mode === 'voice' ? voice.seekToOffset : undefined,
  });

  const close = useCallback(async () => {
    engine.pause();
    voice.stop('off');
    await settings.flush();
    router.back();
  }, [engine, voice, settings, router]);

  const setSpeed = (wpm: number) => {
    settings.updateReading({ speedWpm: wpm });
    poke();
  };

  if (script === undefined || !settings.loaded) {
    return <View style={[styles.flex, styles.black]} />;
  }
  if (script === null || !script.body.trim()) {
    return (
      <ForceDark>
        <View style={[styles.center, styles.black]}>
          <Stack.Screen options={{ headerShown: false }} />
          <AppText variant="sectionTitle" style={styles.msg}>
            {script === null ? t('prompter.notFound') : t('prompter.scriptEmpty')}
          </AppText>
          <Button label={t('common.back')} variant="secondary" onPress={() => router.back()} />
        </View>
      </ForceDark>
    );
  }

  const running = mode === 'voice' ? voiceOn : playing;
  const controlsVisible = controls || !running || sheet;
  const hint =
    mode === 'manual'
      ? t('voice.dragToMove')
      : ended
        ? t('prompter.end')
        : !running
          ? t('prompter.tapToStart')
          : null;

  return (
    <ForceDark>
      <View style={[styles.flex, styles.black]}>
        <Stack.Screen options={{ headerShown: false, orientation: 'default' }} />
        <StatusBar hidden={!controlsVisible} style="light" />
        <GestureDetector gesture={gesture}>
          <View
            style={styles.flex}
            testID="prompter-surface"
            accessibilityLabel={
              mode === 'manual'
                ? t('voice.dragToMove')
                : running
                  ? t('prompter.pause')
                  : t('prompter.play')
            }
          >
            <PrompterView
              body={script.body}
              layout={settings.layout}
              wpm={settings.reading.speedWpm}
              engine={engine}
              solidBackground={palette.glassBlack}
              textColor={palette.scriptWhite}
              style={StyleSheet.absoluteFill}
              onIndex={(l) => {
                lines.current = l;
              }}
            />
          </View>
        </GestureDetector>

        {mode === 'voice' ? (
          <View
            style={[styles.badgeWrap, { top: insets.top + spacing.sm + MIN_TOUCH + spacing.sm }]}
            pointerEvents="none"
          >
            <VoiceStatusBadge store={voice.status} />
          </View>
        ) : null}

        {LAB_ENABLED ? <LabFrameCounter /> : null}

        {controlsVisible && !sheet ? (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(180)}
            style={StyleSheet.absoluteFill}
            pointerEvents="box-none"
          >
            <View
              style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}
              pointerEvents="box-none"
            >
              <IconButton
                icon="close"
                variant="camera"
                label={t('prompter.close')}
                onPress={() => void close()}
                testID="prompter-close"
              />
              {hint ? (
                <Text allowFontScaling={false} style={styles.hint} accessibilityRole="text">
                  {hint}
                </Text>
              ) : (
                <View style={styles.flex} />
              )}
              <IconButton
                icon="options-outline"
                variant="camera"
                label={t('prompter.settings')}
                onPress={() => setSheet(true)}
                testID="prompter-settings"
              />
            </View>
            <View
              style={[styles.bottom, { paddingBottom: insets.bottom + spacing.md }]}
              pointerEvents="box-none"
            >
              <ScrollModeToggle value={mode} onChange={onMode} voiceAvailable={voiceOffered} />
              {mode === 'auto' ? (
                <SpeedPill
                  wpm={settings.reading.speedWpm}
                  onChange={setSpeed}
                  onOpen={() => setSheet(true)}
                />
              ) : null}
              <View style={styles.bottomRow} pointerEvents="box-none">
                <IconButton
                  icon="play-skip-back-outline"
                  variant="camera"
                  label={t('prompter.restart')}
                  onPress={() => {
                    engine.setOffset(0);
                    poke();
                  }}
                  testID="prompter-restart"
                />
                {mode !== 'manual' ? (
                  <PressableScale
                    haptic
                    accessibilityRole="button"
                    accessibilityLabel={
                      mode === 'voice'
                        ? running
                          ? t('voice.pause')
                          : t('voice.start')
                        : running
                          ? t('prompter.pause')
                          : t('prompter.play')
                    }
                    onPress={() => {
                      toggleRun();
                      poke();
                    }}
                    testID="prompter-play"
                    style={styles.play}
                  >
                    <Icon
                      name={running ? 'pause' : mode === 'voice' ? 'mic' : 'play'}
                      color={palette.studioIndigo}
                      size={30}
                    />
                  </PressableScale>
                ) : null}
                {/* Keeps the play button centred. */}
                <View style={styles.spacer} />
              </View>
            </View>
          </Animated.View>
        ) : null}

        {sheet ? (
          <SettingsSheet
            profile="promptOnly"
            reading={settings.reading}
            layout={settings.layout}
            scope={settings.scope}
            onScope={settings.setScope}
            onReading={settings.updateReading}
            onLayout={settings.updateLayout}
            onClose={() => {
              setSheet(false);
              poke();
            }}
          />
        ) : null}
        <Snackbar message={snack} onDismiss={() => setSnack(null)} />
      </View>
    </ForceDark>
  );
}

const PLAY = 72;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  black: { backgroundColor: palette.glassBlack },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  msg: { textAlign: 'center' },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  bottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  badgeWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  hint: {
    ...typeScale.small,
    flex: 1,
    color: palette.scriptWhite,
    textAlign: 'center',
    opacity: 0.85,
  },
  play: {
    width: PLAY,
    height: PLAY,
    borderRadius: PLAY / 2,
    backgroundColor: palette.tungsten,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { width: MIN_TOUCH, height: MIN_TOUCH },
});
