import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCameraPermission, useMicrophonePermission } from 'react-native-vision-camera';

import { FrameCounterOverlay, setFadeMode, useFadeMode, useFrameStats } from '@/features/prompter';
import {
  getCameraAdapter,
  type CameraConfig,
  type CameraHandle,
  type CameraLibraryId,
} from '@/features/recording';
import { crashReporting } from '@/lib/crashReporting';
import { Button, MIN_TOUCH, spacing, useTheme } from '@/ui';

import {
  checkCrashMarker,
  clearCrashMarker,
  labRecordingsDir,
  playable,
  writeCrashMarker,
  type CrashCheckResult,
} from './crashMarker';
import { clearLabLog, formatLabLog, labLog, subscribeLabLog, type LabEvent } from './eventLog';
import { ScrollingText } from './ScrollingText';
import { FlagsSection } from './FlagsSection';
import { SeedSection } from './SeedSection';
import { VoiceTimelineSection } from './VoiceTimelineSection';

type Choice<T> = { label: string; value: T };

function Segmented<T extends string | number | boolean>({
  title,
  value,
  options,
  onChange,
  disabled,
}: {
  title: string;
  value: T;
  options: Choice<T>[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
      <View style={styles.segments}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="radio"
              accessibilityLabel={`${title}: ${o.label}`}
              accessibilityState={{ selected, disabled: !!disabled }}
              disabled={disabled}
              onPress={() => onChange(o.value)}
              style={[
                styles.segment,
                {
                  borderColor: colors.hairline,
                  backgroundColor: selected ? colors.text : colors.surface,
                  opacity: disabled ? 0.5 : 1,
                },
              ]}
            >
              <Text style={{ color: selected ? colors.bg : colors.text }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function LabScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const fadeMode = useFadeMode();
  const { colors } = useTheme();
  const cameraPerm = useCameraPermission();
  const micPerm = useMicrophonePermission();

  const [lib, setLib] = useState<CameraLibraryId>('vision-camera');
  const [config, setConfig] = useState<CameraConfig>({
    facing: 'front',
    quality: '1080p',
    fps: 30,
    codec: 'h264',
    stabilization: false,
    mirrorSavedVideo: false,
    audio: true,
  });
  const [recording, setRecording] = useState(false);
  const [scrolling, setScrolling] = useState(true);
  const [recognitionOn, setRecognitionOn] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lastFile, setLastFile] = useState<string | null>(null);
  const [crashResult, setCrashResult] = useState<CrashCheckResult | null>(null);
  const [locales, setLocales] = useState<string | null>(null);
  const [events, setEvents] = useState<LabEvent[]>([]);
  const cameraRef = useRef<CameraHandle>(null);
  const recordingStartedAt = useRef(0);
  const { snapshot, reset } = useFrameStats(true);

  const adapter = getCameraAdapter(lib);
  const CameraView = adapter.CameraView;

  useEffect(() => subscribeLabLog(setEvents), []);

  // Spike B: report on the previous launch.
  useEffect(() => {
    void checkCrashMarker().then((r) => {
      setCrashResult(r);
      if (r.kind === 'found') {
        labLog(
          `crash-check lib=${r.lib} exists=${r.exists} size=${r.size} plays=${String(r.plays)}`,
        );
      }
    });
  }, []);

  // Spike C: app state changes.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => labLog(`appstate ${s}`));
    return () => sub.remove();
  }, []);

  useSpeechRecognitionEvent('result', (e) => {
    const text = e.results[0]?.transcript ?? '';
    setTranscript(text);
    if (e.isFinal) labLog(`speech final (${text.split(/\s+/).length} words)`);
  });
  useSpeechRecognitionEvent('error', (e) => labLog(`speech error ${e.error}: ${e.message}`));
  useSpeechRecognitionEvent('start', () => labLog('speech start'));
  useSpeechRecognitionEvent('end', () => labLog('speech end'));

  const startSpeech = useCallback(async () => {
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) {
      labLog('speech permission denied');
      return;
    }
    ExpoSpeechRecognitionModule.start({
      lang: 'en-US',
      interimResults: true,
      continuous: true,
    });
  }, []);

  const start = useCallback(async () => {
    const handle = cameraRef.current;
    if (!handle) return;
    const dir = labRecordingsDir();
    if (!dir.exists) dir.create({ intermediates: true });
    const target =
      lib === 'vision-camera'
        ? new File(dir, `${lib}-${Crypto.randomUUID()}.mp4`).uri.replace(/^file:\/\//, '')
        : null;
    writeCrashMarker(lib, target);
    labLog(
      `record request lib=${lib} ${config.facing} ${config.quality}@${config.fps} ${config.codec} stab=${config.stabilization} mirror=${config.mirrorSavedVideo} speech=${recognitionOn}`,
    );
    setRecording(true);
    if (recognitionOn) await startSpeech();
    recordingStartedAt.current = Date.now();
    await handle.startRecording(
      { filePath: target ?? undefined },
      {
        onStarted: () =>
          labLog(`recording started after ${Date.now() - recordingStartedAt.current}ms`),
        onFinished: (uri) => {
          clearCrashMarker();
          const f = new File(uri);
          labLog(`recording finished ${f.name} ${f.exists ? f.size : 0} bytes`);
          setLastFile(uri);
          setRecording(false);
          void playable(uri).then((p) => labLog(`playable=${String(p)}`));
        },
        onError: (e) => {
          clearCrashMarker();
          labLog(`recording error ${e.code}: ${e.message}`);
          setRecording(false);
        },
      },
    );
  }, [lib, config, recognitionOn, startSpeech]);

  const stop = useCallback(async () => {
    await cameraRef.current?.stopRecording();
    if (recognitionOn) ExpoSpeechRecognitionModule.stop();
  }, [recognitionOn]);

  const shareFile = async (uri: string) => {
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri);
  };

  const shareLog = async () => {
    const f = new File(Paths.cache, 'lab-log.txt');
    if (f.exists) f.delete();
    f.create();
    f.writeSync(`${Platform.OS} ${String(Platform.Version)}\n${formatLabLog(events)}`);
    await shareFile(f.uri);
  };

  const loadLocales = async () => {
    try {
      const r = await ExpoSpeechRecognitionModule.getSupportedLocales({});
      const ng = r.locales.includes('en-NG') ? 'supported' : 'not listed';
      const ngInstalled = r.installedLocales.includes('en-NG') ? ', installed on device' : '';
      setLocales(
        `${t('lab.enNgSupported', { state: ng + ngInstalled })}\n` +
          `on-device: ${String(ExpoSpeechRecognitionModule.supportsOnDeviceRecognition())}\n` +
          `installed: ${r.installedLocales.join(', ') || '-'}\n` +
          `all (${r.locales.length}): ${r.locales.join(', ')}`,
      );
    } catch (e) {
      setLocales(`error: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const hasPerms = cameraPerm.hasPermission && micPerm.hasPermission;
  const set = <K extends keyof CameraConfig>(k: K, v: CameraConfig[K]) =>
    setConfig((c) => ({ ...c, [k]: v }));

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      <Text style={{ color: colors.textMuted }}>{t('lab.intro')}</Text>

      <Text style={[styles.h2, { color: colors.text }]}>{t('lab.cameraCompare')}</Text>
      {!hasPerms ? (
        <View style={styles.gap}>
          <Text style={{ color: colors.text }}>{t('lab.permissionsNeeded')}</Text>
          <Button
            label={t('lab.grant')}
            onPress={async () => {
              await cameraPerm.requestPermission();
              await micPerm.requestPermission();
            }}
          />
        </View>
      ) : (
        <View style={styles.preview}>
          <CameraView
            key={lib}
            ref={cameraRef}
            config={config}
            active
            style={StyleSheet.absoluteFill}
            onReady={() => labLog(`camera ready (${lib})`)}
            onError={(e) => labLog(`camera error ${e.code}: ${e.message}`)}
            onInterruption={(r) => labLog(`interruption ${r}`)}
          />
          {scrolling ? <ScrollingText running={scrolling} /> : null}
          <FrameCounterOverlay
            snapshot={snapshot}
            label={t('lab.frameStats', {
              fps: snapshot.fps,
              dropped: snapshot.dropped,
              pct: snapshot.pct,
            })}
          />
          {recording ? <View style={styles.recDot} accessibilityLabel="Recording" /> : null}
        </View>
      )}

      <View style={styles.buttons}>
        <Button
          label={recording ? t('lab.stopRecording') : t('lab.startRecording')}
          variant={recording ? 'destructive' : 'primary'}
          disabled={!hasPerms}
          onPress={recording ? stop : start}
        />
        <Button
          label={t('lab.flipCamera')}
          variant="secondary"
          onPress={() => {
            labLog(`flip camera (recording=${recording})`);
            set('facing', config.facing === 'front' ? 'back' : 'front');
          }}
        />
        <Button label={t('lab.resetStats')} variant="secondary" onPress={reset} />
      </View>

      <Segmented
        title={t('lab.library')}
        value={lib}
        disabled={recording}
        onChange={(v) => setLib(v)}
        options={[{ label: 'VisionCamera', value: 'vision-camera' }]}
      />
      <Segmented
        title={t('lab.camera')}
        value={config.facing}
        disabled={recording}
        onChange={(v) => set('facing', v)}
        options={[
          { label: t('lab.front'), value: 'front' },
          { label: t('lab.back'), value: 'back' },
        ]}
      />
      <Segmented
        title={t('lab.resolution')}
        value={config.quality}
        disabled={recording}
        onChange={(v) => set('quality', v)}
        options={[
          { label: '720p', value: '720p' },
          { label: '1080p', value: '1080p' },
          { label: '4K', value: '4k' },
        ]}
      />
      <Segmented
        title={t('lab.fps')}
        value={config.fps}
        disabled={recording}
        onChange={(v) => set('fps', v)}
        options={[
          { label: '30', value: 30 },
          { label: '60', value: 60 },
        ]}
      />
      <Segmented
        title={t('lab.codec')}
        value={config.codec}
        disabled={recording || !adapter.capabilities.codecSelectable}
        onChange={(v) => set('codec', v)}
        options={[
          { label: 'H.264', value: 'h264' },
          { label: 'HEVC', value: 'hevc' },
        ]}
      />
      <Segmented
        title={t('lab.stabilization')}
        value={config.stabilization}
        disabled={recording}
        onChange={(v) => set('stabilization', v)}
        options={[
          { label: t('lab.off'), value: false },
          { label: t('lab.on'), value: true },
        ]}
      />
      <Segmented
        title={t('lab.mirrorSaved')}
        value={config.mirrorSavedVideo}
        disabled={recording}
        onChange={(v) => set('mirrorSavedVideo', v)}
        options={[
          { label: t('lab.off'), value: false },
          { label: t('lab.on'), value: true },
        ]}
      />
      <Segmented
        title="Scrolling text"
        value={scrolling}
        onChange={setScrolling}
        options={[
          { label: t('lab.off'), value: false },
          { label: t('lab.on'), value: true },
        ]}
      />

      <Text style={{ color: colors.text }}>
        {t('lab.lastFile')}: {lastFile ? lastFile.split('/').pop() : t('lab.none')}
      </Text>
      {lastFile ? (
        <Button label="Share last file" variant="secondary" onPress={() => shareFile(lastFile)} />
      ) : null}

      <Text style={[styles.h2, { color: colors.text }]}>{t('lab.crashSafety')}</Text>
      <Text style={{ color: colors.text }}>
        {t('lab.crashReport')}:{' '}
        {crashResult === null
          ? t('lab.checking')
          : crashResult.kind === 'no_marker'
            ? t('lab.crashNoMarker')
            : `${crashResult.lib} — ` +
              t('lab.crashFound', {
                exists: String(crashResult.exists),
                size: crashResult.size,
                plays: String(crashResult.plays),
              })}
      </Text>
      <Text style={{ color: colors.textMuted }}>
        {t('lab.fragmentedNote')}: VisionCamera{' '}
        {String(getCameraAdapter('vision-camera').capabilities.fragmentedMp4)}
      </Text>

      <Text style={[styles.h2, { color: colors.text }]}>{t('lab.micSharing')}</Text>
      <Segmented
        title={t('lab.recognitionOn')}
        value={recognitionOn}
        disabled={recording}
        onChange={setRecognitionOn}
        options={[
          { label: t('lab.off'), value: false },
          { label: t('lab.on'), value: true },
        ]}
      />
      <Text style={{ color: colors.text }}>
        {t('lab.transcript')}: {transcript || '—'}
      </Text>
      <Button label={t('lab.loadLocales')} variant="secondary" onPress={loadLocales} />
      {locales ? (
        <Text style={{ color: colors.text }} selectable>
          {locales}
        </Text>
      ) : null}

      <Text style={[styles.h2, { color: colors.text }]}>{t('lab.externalMic')}</Text>
      <Text style={{ color: colors.text }}>
        {t('lab.activeMic')}: {t('lab.activeMicUnknown')}
      </Text>

      <Text style={[styles.h2, { color: colors.text }]}>{t('lab.design')}</Text>
      <Text style={{ color: colors.textMuted }}>{t('lab.fadeNote')}</Text>
      <Segmented
        title={t('lab.fadeMode')}
        value={fadeMode}
        onChange={setFadeMode}
        options={[
          { label: t('lab.fadeMask'), value: 'mask' },
          { label: t('lab.fadeBand'), value: 'band' },
        ]}
      />
      <Button
        label={t('lab.openGallery')}
        variant="secondary"
        onPress={() => router.push('/lab-gallery')}
        testID="open-gallery"
      />

      <Text style={[styles.h2, { color: colors.text }]}>Flags</Text>
      <FlagsSection />

      <Text style={[styles.h2, { color: colors.text }]}>Voice timeline (Stage 5)</Text>
      <VoiceTimelineSection />

      <Text style={[styles.h2, { color: colors.text }]}>Crash reporting</Text>
      <SentryTestButton />

      <Text style={[styles.h2, { color: colors.text }]}>Test data</Text>
      <SeedSection />

      <Text style={[styles.h2, { color: colors.text }]}>{t('lab.events')}</Text>
      <View style={styles.buttons}>
        <Button label={t('lab.exportLog')} variant="secondary" onPress={shareLog} />
        <Button label={t('lab.clearLog')} variant="secondary" onPress={clearLabLog} />
      </View>
      <Text style={[styles.log, { color: colors.text }]} selectable>
        {formatLabLog(events.slice(-40))}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: 64 },
  h2: { fontSize: 18, fontWeight: '700', marginTop: spacing.lg },
  gap: { gap: spacing.sm },
  preview: { height: 420, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { gap: spacing.xs },
  rowTitle: { fontWeight: '600' },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  segment: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recDot: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E53935',
  },
  log: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 11 },
});

/** Stage 4: send one Sentry test event, then inspect its JSON in Sentry with Delight. */
function SentryTestButton() {
  const { colors } = useTheme();
  const [result, setResult] = useState<string | null>(null);
  return (
    <View style={styles.buttons}>
      <Button
        label="Send Sentry test event"
        variant="secondary"
        onPress={() => {
          const id = crashReporting.sendTestEvent();
          setResult(id ? `Sent: ${id}` : 'No DSN set (EXPO_PUBLIC_SENTRY_DSN)');
        }}
      />
      {result ? (
        <Text style={{ color: colors.text }} selectable>
          {result}
        </Text>
      ) : null}
    </View>
  );
}
