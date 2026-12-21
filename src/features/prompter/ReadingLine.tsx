import { StyleSheet, View } from 'react-native';

import { darkColors } from '@/ui';

/**
 * Reading line: a short tungsten bar in the margin plus a faint band, not a
 * line across the whole width. Static (never re-rendered while scrolling).
 */
export function ReadingLine({
  y,
  lineHeight,
  margin,
}: {
  y: number;
  lineHeight: number;
  margin: number;
}) {
  const top = y - lineHeight * 0.1;
  const height = lineHeight * 1.2;
  return (
    <>
      <View pointerEvents="none" style={[styles.band, { top, height }]} />
      <View
        pointerEvents="none"
        style={[
          styles.marker,
          { top: top + height * 0.2, height: height * 0.6, left: Math.max(4, margin / 2 - 2) },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(244,239,230,0.06)' },
  marker: { position: 'absolute', width: 4, borderRadius: 2, backgroundColor: darkColors.accent },
});
