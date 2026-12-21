import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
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
  MIN_TOUCH,
  Button,
  Snackbar,
  fontSize as fs,
  spacing,
  useTheme,
  type SnackbarMessage,
} from '@/ui';

import { FrameCounterOverlay, useFrameStats } from './FrameCounter';
import { offsetForWord, wordAtOffset, type IndexedLine } from './lineIndex';
import { PrompterView } from './PrompterView';
import { SettingsSheet } from './SettingsSheet';
import { usePrompterEngine } from './usePrompterEngine';
import { usePrompterGestures } from './usePrompterGestures';
import { usePrompterSettings } from './usePrompterSettings';

export const CONTROLS_HIDE_MS = 3000;
const SPEED_STEP = 10;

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
  const { colors } = useTheme();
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

  const changeSpeed = (delta: number) => {
    const v = Math.max(
      LIMITS.speedWpm.min,
      Math.min(LIMITS.speedWpm.max, settings.reading.speedWpm + delta),
    );
    settings.updateReading({ speedWpm: v });
    poke();
  };

  if (script === undefined || !settings.loaded) {
    return <View style={[styles.flex, { backgroundColor: colors.prompterBackground }]} />;
  }
  if (script === null || !script.body.trim()) {
    return (
      <View style={[styles.center, { backgroundColor: colors.prompterBackground }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={[styles.msg, { color: colors.prompterText }]}>
          {script === null ? t('prompter.notFound') : t('prompter.scriptEmpty')}
        </Text>
        <Button label={t('common.back')} onPress={() => router.back()} />
      </View>
    );
  }

  const running = mode === 'voice' ? voiceOn : playing;
  const controlsVisible = controls || !running || sheet;

  return (
    <View style={[styles.flex, { backgroundColor: colors.prompterBackground }]}>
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
            solidBackground={colors.prompterBackground}
            textColor={colors.prompterText}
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
        <>
          <View
            style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}
            pointerEvents="box-none"
          >
            <RoundButton
              label="✕"
              accessibilityLabel={t('prompter.close')}
              onPress={() => void close()}
              testID="prompter-close"
            />
            {mode === 'manual' ? (
              <Text style={styles.hint}>{t('voice.dragToMove')}</Text>
            ) : !running && !ended ? (
              <Text style={styles.hint} accessibilityRole="text">
                {t('prompter.tapToStart')}
              </Text>
            ) : ended ? (
              <Text style={styles.hint}>{t('prompter.end')}</Text>
            ) : (
              <View />
            )}
            <RoundButton
              label="⚙"
              accessibilityLabel={t('prompter.settings')}
              onPress={() => setSheet(true)}
              testID="prompter-settings"
            />
          </View>
          <View
            style={[
              styles.modeRow,
              { bottom: insets.bottom + spacing.md + MIN_TOUCH + spacing.md },
            ]}
            pointerEvents="box-none"
          >
            <ScrollModeToggle value={mode} onChange={onMode} voiceAvailable={voiceOffered} />
          </View>
          <View
            style={[styles.bottomBar, { paddingBottom: insets.bottom + spacing.md }]}
            pointerEvents="box-none"
          >
            <RoundButton
              label="⏮"
              accessibilityLabel={t('prompter.restart')}
              onPress={() => {
                engine.setOffset(0);
                poke();
              }}
              testID="prompter-restart"
            />
            {mode === 'auto' ? (
              <>
                <RoundButton
                  label="−"
                  accessibilityLabel={t('prompter.slower')}
                  onPress={() => changeSpeed(-SPEED_STEP)}
                  testID="speed-down"
                />
                <Text
                  style={styles.speed}
                  testID="speed-value"
                  accessibilityLabel={`${t('prompter.speedLabel')}: ${t('prompter.speedValue', { wpm: settings.reading.speedWpm })}`}
                >
                  {t('prompter.speedValue', { wpm: settings.reading.speedWpm })}
                </Text>
                <RoundButton
                  label="+"
                  accessibilityLabel={t('prompter.faster')}
                  onPress={() => changeSpeed(SPEED_STEP)}
                  testID="speed-up"
                />
              </>
            ) : null}
            {mode !== 'manual' ? (
              <RoundButton
                label={running ? '❚❚' : mode === 'voice' ? '🎙' : '▶'}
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
                primary
              />
            ) : null}
          </View>
        </>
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
  );
}

function RoundButton({
  label,
  accessibilityLabel,
  onPress,
  testID,
  primary,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      hitSlop={4}
      style={({ pressed }) => [
        styles.round,
        primary ? styles.roundPrimary : null,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={styles.roundText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  msg: { fontSize: fs.lg, textAlign: 'center' },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  badgeWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  modeRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  hint: { flex: 1, color: '#FFFFFF', textAlign: 'center', fontSize: fs.sm, opacity: 0.85 },
  speed: {
    color: '#FFFFFF',
    minWidth: 80,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  round: {
    minWidth: MIN_TOUCH,
    height: MIN_TOUCH,
    paddingHorizontal: spacing.sm,
    borderRadius: MIN_TOUCH / 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundPrimary: {
    backgroundColor: '#1F5FD1',
    minWidth: MIN_TOUCH + 16,
    height: MIN_TOUCH + 16,
    borderRadius: (MIN_TOUCH + 16) / 2,
  },
  roundText: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
});
