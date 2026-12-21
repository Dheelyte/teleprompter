import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { LayoutSettings } from '@/features/settings';
import { darkColors, fontFamilies, radius } from '@/ui';

import { ReadingLine } from './ReadingLine';

const HEIGHT = 220;

/**
 * Static preview of prompter text with the current text size, spacing,
 * margins, alignment, reading line and mirroring (Settings → Layout).
 */
export function PrompterPreview({
  layout,
  text,
  label,
}: {
  layout: LayoutSettings;
  text: string;
  label: string;
}) {
  const [width, setWidth] = useState(0);
  const lineHeight = layout.fontSize * layout.lineHeight;
  const guideY = (HEIGHT * layout.guidePositionPct) / 100;
  const margin = (width * layout.marginHorizontalPct) / 100;
  return (
    <View
      style={styles.box}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={label}
      accessibilityRole="image"
    >
      <View style={[StyleSheet.absoluteFill, layout.mirror ? styles.mirror : null]}>
        <Text
          allowFontScaling={false}
          style={[
            styles.text,
            {
              fontSize: layout.fontSize,
              lineHeight,
              paddingHorizontal: margin,
              textAlign: layout.textAlign === 'center' ? 'center' : 'left',
              // Put the first line on the reading line, as the prompter does.
              top: Math.max(0, guideY - lineHeight * 0.15),
            },
          ]}
        >
          {text}
        </Text>
      </View>
      {layout.guideLine ? <ReadingLine y={guideY} lineHeight={lineHeight} margin={margin} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    height: HEIGHT,
    borderRadius: radius.group,
    overflow: 'hidden',
    backgroundColor: darkColors.glass,
  },
  mirror: { transform: [{ scaleX: -1 }] },
  text: {
    position: 'absolute',
    left: 0,
    right: 0,
    color: darkColors.text,
    fontFamily: fontFamilies.reading,
    fontWeight: '600',
  },
});
