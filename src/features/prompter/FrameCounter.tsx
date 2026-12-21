import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { createFrameStats, droppedPercent, recordFrame, type FrameStats } from './frameStats';

export type FrameSnapshot = { fps: number; dropped: number; frames: number; pct: number };

const EMPTY: FrameSnapshot = { fps: 0, dropped: 0, frames: 0, pct: 0 };
const REPORT_EVERY_MS = 500;

/**
 * Counts frames on the UI thread. Only a small snapshot crosses to JS, twice a second.
 */
export function useFrameStats(enabled = true): { snapshot: FrameSnapshot; reset: () => void } {
  const stats = useSharedValue<FrameStats>(createFrameStats());
  const lastReport = useSharedValue(0);
  const [snapshot, setSnapshot] = useState<FrameSnapshot>(EMPTY);

  const cb = useFrameCallback((info) => {
    'worklet';
    const s = recordFrame(stats.value, info.timestamp, info.timeSincePreviousFrame);
    stats.value = s;
    if (info.timestamp - lastReport.value >= REPORT_EVERY_MS) {
      lastReport.value = info.timestamp;
      scheduleOnRN(setSnapshot, {
        fps: s.fps,
        dropped: s.dropped,
        frames: s.frames,
        pct: droppedPercent(s),
      });
    }
  }, enabled);

  useEffect(() => {
    cb.setActive(enabled);
  }, [cb, enabled]);

  const reset = () => {
    stats.set(createFrameStats());
    setSnapshot(EMPTY);
  };

  return { snapshot, reset };
}

export function FrameCounterOverlay({
  snapshot,
  label,
}: {
  snapshot: FrameSnapshot;
  label: string;
}) {
  return (
    <View style={styles.box} pointerEvents="none" accessibilityLiveRegion="polite">
      <Text style={styles.text}>{label}</Text>
      <Text style={styles.small}>{snapshot.frames} frames</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  text: { color: '#7CFC00', fontVariant: ['tabular-nums'], fontWeight: '700' },
  small: { color: '#FFFFFF', fontSize: 11, fontVariant: ['tabular-nums'] },
});
