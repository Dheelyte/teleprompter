import MaskedViewClass from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactElement,
} from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextLayoutEvent,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { LayoutSettings } from '@/features/settings';
import { isRtl } from '@/lib/text';
import { fontFamilies, fontFor } from '@/ui';

import { splitIntoBlocks, type Block } from './blocks';
import {
  buildLineIndex,
  offsetForWord,
  wordAtOffset,
  type BlockLayout,
  type IndexedLine,
} from './lineIndex';
import { useFadeMode } from './fadeMode';
import { ReadingLine } from './ReadingLine';
import type { PrompterEngine } from './usePrompterEngine';

// masked-view 0.3.2 types its class through a mixin constructor that React 19's
// JSX types don't accept as a component; the runtime component is fine.
const MaskedView = MaskedViewClass as unknown as ComponentType<
  ViewProps & { maskElement: ReactElement; androidRenderingMode?: 'software' | 'hardware' }
>;

const REBUILD_DEBOUNCE_MS = 120;
/** The text area ends in a fade over its last 15% (ADR 0006). */
const FADE_FRACTION = 0.15;

type Props = {
  body: string;
  layout: LayoutSettings;
  wpm: number;
  engine: PrompterEngine;
  /** Opaque colour for prompt-only, or null over a camera preview (then backgroundDim applies). */
  solidBackground: string | null;
  textColor: string;
  /** Soft shadow behind letters, for busy camera backgrounds. */
  textShadow?: boolean;
  style?: StyleProp<ViewStyle>;
  onIndex?: (lines: IndexedLine[]) => void;
};

type Measured = { y: number | null; lines: BlockLayout['lines'] | null };

const BlockText = memo(function BlockText({
  block,
  textStyle,
  align,
  onBlockLayout,
  onBlockText,
}: {
  block: Block;
  textStyle: StyleProp<import('react-native').TextStyle>;
  align: 'auto' | 'center';
  onBlockLayout: (key: string, y: number) => void;
  onBlockText: (key: string, lines: BlockLayout['lines']) => void;
}) {
  const rtl = isRtl(block.text);
  return (
    <Text
      allowFontScaling={false}
      style={[
        textStyle,
        {
          textAlign: align === 'center' ? 'center' : rtl ? 'right' : 'left',
          writingDirection: rtl ? 'rtl' : 'ltr',
        },
        block.paragraphEnd ? null : styles.noGap,
      ]}
      onLayout={(e: LayoutChangeEvent) => onBlockLayout(block.key, e.nativeEvent.layout.y)}
      onTextLayout={(e: TextLayoutEvent) =>
        onBlockText(
          block.key,
          e.nativeEvent.lines.map((l) => ({ y: l.y, height: l.height, text: l.text })),
        )
      }
    >
      {block.text}
    </Text>
  );
});

/**
 * Renders the script as paragraph blocks inside a clipped text area and
 * moves them with a UI-thread transform. Text is never re-rendered per frame.
 */
export function PrompterView({
  body,
  layout,
  wpm,
  engine,
  solidBackground,
  textColor,
  textShadow,
  style,
  onIndex,
}: Props) {
  const blocks = useMemo(() => splitIntoBlocks(body), [body]);
  const totalWords = useMemo(() => blocks.reduce((n, b) => n + b.wordCount, 0), [blocks]);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const measured = useRef(new Map<string, Measured>());
  const contentHeight = useRef(0);
  const index = useRef<IndexedLine[]>([]);
  const pendingAnchor = useRef<number | null>(null);
  const rebuildTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const guideY = (area.h * layout.guidePositionPct) / 100;
  const lineHeightPx = layout.fontSize * layout.lineHeight;
  const marginPx = (area.w * layout.marginHorizontalPct) / 100;

  // When anything that changes line breaks is about to change, remember the word
  // on the reading line so we can put it back there after the relayout.
  const layoutKey = `${layout.fontSize}|${layout.lineHeight}|${layout.marginHorizontalPct}|${layout.textAlign}|${area.w}|${body.length}`;
  // Keyed on the layout string only: a re-render with the same layout must not
  // re-anchor, or the text snaps back to the start of the line while scrolling.
  const lastKey = useRef(layoutKey);
  const engineState = engine.state;
  useLayoutEffect(() => {
    if (lastKey.current === layoutKey) return;
    lastKey.current = layoutKey;
    if (index.current.length > 0 && pendingAnchor.current === null) {
      pendingAnchor.current = wordAtOffset(index.current, engineState.get().offset);
    }
  }, [layoutKey, engineState]);

  const onIndexRef = useRef(onIndex);
  useEffect(() => {
    onIndexRef.current = onIndex;
  });

  const rebuild = useCallback(() => {
    const layouts: BlockLayout[] = [];
    for (const b of blocks) {
      const m = measured.current.get(b.key);
      if (!m || m.y === null || m.lines === null) return; // not all measured yet
      layouts.push({ y: m.y, wordStart: b.wordStart, wordCount: b.wordCount, lines: m.lines });
    }
    const lines = buildLineIndex(layouts);
    index.current = lines;
    const last = lines[lines.length - 1];
    const maxOffset = last ? last.y : 0;
    engine.configure({ contentHeight: contentHeight.current, totalWords, wpm, maxOffset });
    if (pendingAnchor.current !== null) {
      engine.setOffset(offsetForWord(lines, pendingAnchor.current));
      pendingAnchor.current = null;
    }
    onIndexRef.current?.(lines);
  }, [blocks, engine, totalWords, wpm]);

  const scheduleRebuild = useCallback(() => {
    if (rebuildTimer.current) clearTimeout(rebuildTimer.current);
    rebuildTimer.current = setTimeout(rebuild, REBUILD_DEBOUNCE_MS);
  }, [rebuild]);

  // Speed changes don't need a relayout.
  useEffect(scheduleRebuild, [wpm, scheduleRebuild]);
  useEffect(
    () => () => {
      if (rebuildTimer.current) clearTimeout(rebuildTimer.current);
    },
    [],
  );

  // Drop measurements of blocks that no longer exist.
  useEffect(() => {
    const keys = new Set(blocks.map((b) => b.key));
    for (const k of measured.current.keys()) if (!keys.has(k)) measured.current.delete(k);
  }, [blocks]);

  const onBlockLayout = useCallback(
    (key: string, y: number) => {
      const m = measured.current.get(key) ?? { y: null, lines: null };
      measured.current.set(key, { ...m, y });
      scheduleRebuild();
    },
    [scheduleRebuild],
  );
  const onBlockText = useCallback(
    (key: string, lines: BlockLayout['lines']) => {
      const m = measured.current.get(key) ?? { y: null, lines: null };
      measured.current.set(key, { ...m, lines });
      scheduleRebuild();
    },
    [scheduleRebuild],
  );

  // One family for the whole script: Atkinson when it covers every letter,
  // otherwise the system font (never mixed within a script).
  const fontFamily = useMemo(() => fontFor(fontFamilies.reading, body), [body]);
  const textStyle = useMemo(
    () => [
      styles.text,
      {
        fontFamily,
        color: textColor,
        fontSize: layout.fontSize,
        lineHeight: lineHeightPx,
        marginBottom: lineHeightPx * 0.6,
      },
      textShadow ? styles.shadow : null,
    ],
    [fontFamily, textColor, layout.fontSize, lineHeightPx, textShadow],
  );

  const pinch = engine.pinchScale;
  const animated = useAnimatedStyle(() => {
    const s = pinch.value;
    return { transform: [{ translateY: guideY - s * engineState.value.offset }, { scale: s }] };
  }, [guideY]);

  const fadeMode = useFadeMode();
  const bg = solidBackground ?? `rgba(0,0,0,${layout.backgroundDim})`;
  const dimTop = solidBackground ? withAlpha(solidBackground, 0.55) : 'rgba(0,0,0,0.45)';
  const dimEnd = solidBackground ? withAlpha(solidBackground, 0) : 'rgba(0,0,0,0)';
  // Which edge fades: the far edge of a camera text area (bottom when it sits at
  // the top, top for the bottom strip); both edges in full-screen prompt-only.
  const edge: FadeEdge = solidBackground
    ? 'both'
    : layout.textAnchor === 'bottom'
      ? 'top'
      : 'bottom';
  const fadePx = area.h * FADE_FRACTION;
  const masked = !solidBackground && fadeMode === 'mask' && area.h > 0;

  const inner = (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: bg }]}>
      <View style={[StyleSheet.absoluteFill, layout.mirror ? styles.mirror : null]}>
        <Animated.View
          style={[styles.content, { paddingHorizontal: marginPx }, animated]}
          onLayout={(e) => {
            contentHeight.current = e.nativeEvent.layout.height;
            scheduleRebuild();
          }}
        >
          {blocks.map((b) => (
            <BlockText
              key={b.key}
              block={b}
              textStyle={textStyle}
              align={layout.textAlign}
              onBlockLayout={onBlockLayout}
              onBlockText={onBlockText}
            />
          ))}
        </Animated.View>
      </View>

      {/* Reading-position aid: dim what has passed the reading line (static, never per word). */}
      {guideY > lineHeightPx ? (
        <LinearGradient
          colors={[dimTop, dimEnd]}
          style={[styles.overlay, { top: 0, height: Math.max(0, guideY - lineHeightPx * 0.2) }]}
        />
      ) : null}
      {layout.guideLine ? (
        <ReadingLine y={guideY} lineHeight={lineHeightPx} margin={marginPx} />
      ) : null}
    </View>
  );

  return (
    <View
      style={[styles.area, style]}
      onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      pointerEvents="none"
      testID="prompter-text-area"
    >
      {masked ? (
        // Fades text and dimmer together into the camera picture.
        <MaskedView
          style={StyleSheet.absoluteFill}
          androidRenderingMode="hardware"
          maskElement={<FadeMask edge={edge} />}
        >
          {inner}
        </MaskedView>
      ) : (
        <>
          {inner}
          <FadeBands edge={edge} size={fadePx} color={solidBackground ?? 'rgba(0,0,0,0.85)'} />
        </>
      )}
    </View>
  );
}

type FadeEdge = 'top' | 'bottom' | 'both';

function FadeMask({ edge }: { edge: FadeEdge }) {
  const solid = 1 - FADE_FRACTION;
  const colors: [string, string, string] =
    edge === 'top' ? ['transparent', '#000', '#000'] : ['#000', '#000', 'transparent'];
  const locations: [number, number, number] =
    edge === 'top' ? [0, FADE_FRACTION, 1] : [0, solid, 1];
  return <LinearGradient style={StyleSheet.absoluteFill} colors={colors} locations={locations} />;
}

/** Gradient bands (prompt-only, and the fallback over a camera when the mask is off). */
function FadeBands({ edge, size, color }: { edge: FadeEdge; size: number; color: string }) {
  if (size <= 0) return null;
  const clear = withAlpha(color, 0);
  return (
    <>
      {edge !== 'bottom' ? (
        <LinearGradient
          colors={[color, clear]}
          style={[styles.overlay, { top: 0, height: size }]}
        />
      ) : null}
      {edge !== 'top' ? (
        <LinearGradient
          colors={[clear, color]}
          style={[styles.overlay, { bottom: 0, height: size }]}
        />
      ) : null}
    </>
  );
}

function withAlpha(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (m?.[1]) {
    const n = parseInt(m[1], 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }
  const r = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(color);
  if (r) return `rgba(${r[1]},${r[2]},${r[3]},${alpha})`;
  return color;
}

const styles = StyleSheet.create({
  area: { overflow: 'hidden' },
  content: { position: 'absolute', top: 0, left: 0, right: 0, transformOrigin: 'top' },
  text: { fontWeight: '600' },
  noGap: { marginBottom: 0 },
  shadow: {
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
  mirror: { transform: [{ scaleX: -1 }] },
  overlay: { position: 'absolute', left: 0, right: 0 },
});
