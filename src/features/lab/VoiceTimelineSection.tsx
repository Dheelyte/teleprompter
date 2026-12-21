import { getLocales } from 'expo-localization';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useScriptsRepository } from '@/features/scripts';
import {
  checkSpeechAvailability,
  createExpoSpeechEngine,
  requestSpeechPermission,
  SpeechSessionManager,
  TimelineRecorder,
  VoiceMatcher,
} from '@/features/voice';
import { Button, spacing, useTheme } from '@/ui';

/**
 * Stage 5: record a real reading's recogniser output as a timeline JSON for
 * the replay harness (src/features/voice/__fixtures__). Development builds only.
 */
export function VoiceTimelineSection() {
  const { colors } = useTheme();
  const repo = useScriptsRepository();
  const [script, setScript] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  const [running, setRunning] = useState(false);
  const run = useRef<{
    manager: SpeechSessionManager;
    dispose: () => void;
    rec: TimelineRecorder;
    locale: string;
  } | null>(null);

  useEffect(() => {
    void repo.list('').then(async (items) => {
      const first = items[0];
      if (!first) return;
      const s = await repo.get(first.id);
      if (s) setScript((cur) => cur || s.body);
    });
  }, [repo]);

  const start = async () => {
    const avail = await checkSpeechAvailability(getLocales().map((l) => l.languageTag));
    if (!avail.ok) return setStatus(`Not available: ${avail.reason}`);
    if (!(await requestSpeechPermission())) return setStatus('Permission refused');
    const rec = new TimelineRecorder();
    const matcher = VoiceMatcher.fromBody(script);
    let mgr: SpeechSessionManager | null = null;
    const engine = createExpoSpeechEngine(
      { locale: avail.locale, contextualStrings: [], recording: false },
      () => mgr!.events,
    );
    mgr = new SpeechSessionManager(engine, {
      onTranscript: (text, session, isFinal) => {
        const now = Date.now();
        rec.add(text, session, isFinal, now);
        const u = matcher.update(text, now, session);
        setStatus(
          `${avail.locale} · ${rec.count} events · word ${u.targetWord ?? '–'} · ${u.status}`,
        );
      },
      onFatal: (reason) => {
        setStatus(`Stopped: ${reason}`);
        setRunning(false);
      },
    });
    rec.start(Date.now());
    run.current = { manager: mgr, dispose: engine.dispose, rec, locale: avail.locale };
    mgr.start();
    setRunning(true);
    setStatus(`Listening (${avail.locale})… read the script aloud`);
  };

  const stopAndExport = async () => {
    const r = run.current;
    run.current = null;
    setRunning(false);
    if (!r) return;
    r.manager.stop();
    r.dispose();
    const timeline = r.rec.toTimeline(script, {
      name: name.trim() || 'lab-reading',
      locale: r.locale,
    });
    const safe = (name.trim() || 'lab-reading').replace(/[^\w-]+/g, '-');
    const f = new File(Paths.cache, `${safe}-${Date.now()}.json`);
    f.create();
    f.writeSync(JSON.stringify(timeline, null, 1));
    setStatus(`Saved ${r.rec.count} events`);
    if (await Sharing.isAvailableAsync())
      await Sharing.shareAsync(f.uri, { mimeType: 'application/json' });
  };

  return (
    <View style={styles.wrap}>
      <Text style={{ color: colors.textMuted }}>
        Reads the script below with the on-device recogniser and exports what it heard, with
        timings. The file contains the script and the transcript: share it only with the team.
      </Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Label (e.g. speaker1-en-NG)"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Timeline label"
        style={[styles.input, { color: colors.text, borderColor: colors.hairline }]}
      />
      <TextInput
        value={script}
        onChangeText={setScript}
        multiline
        accessibilityLabel="Script to read"
        style={[styles.input, styles.script, { color: colors.text, borderColor: colors.hairline }]}
      />
      <View style={styles.row}>
        {running ? (
          <Button label="Stop and export timeline" onPress={() => void stopAndExport()} />
        ) : (
          <Button
            label="Record voice timeline"
            variant="secondary"
            disabled={!script.trim()}
            onPress={() => void start()}
          />
        )}
      </View>
      {status ? (
        <Text style={{ color: colors.text }} selectable>
          {status}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    padding: spacing.sm,
    minHeight: 48,
  },
  script: { minHeight: 120, textAlignVertical: 'top' },
});
