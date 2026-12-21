import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  ActionList,
  AppText,
  BottomSheet,
  Button,
  Chip,
  EmptyState,
  Fab,
  GroupBlock,
  IconButton,
  PreviewFontScale,
  ScriptCard,
  SearchField,
  SectionTitle,
  Segmented,
  SettingsGroup,
  SettingsRow,
  SliderRow,
  Snackbar,
  Switch,
  SchemeProvider,
  palette,
  radius,
  spacing,
  typeScale,
  useTheme,
  type SnackbarMessage,
  type TypeVariant,
} from '@/ui';

/** Yoruba, Igbo and Hausa letters the fonts must draw (design brief). */
export const GLYPH_TEST =
  'Ẹ ẹ Ẹ̀ ẹ́ Ọ ọ Ọ̀ ọ́ Ṣ ṣ Ị ị Ụ ụ Ṅ ṅ Ń ń Ǹ ǹ Ɓ ɓ Ɗ ɗ Ƙ ƙ Ƴ ƴ à á è é ì í ò ó ù ú';

const VARIANTS = Object.keys(typeScale) as TypeVariant[];

/**
 * Dev-only UI gallery: every component in its states, in either theme, at
 * 100% or 200% text, plus the type scale with the glyph test string. The
 * strings here are fixtures for designers, not product copy.
 */
export function GalleryScreen() {
  const { t } = useTranslation();
  const [scheme, setScheme] = useState<'dark' | 'light'>('dark');
  const [scale, setScale] = useState(1);
  return (
    <SchemeProvider scheme={scheme}>
      <PreviewFontScale.Provider value={scale}>
        <Gallery
          controls={
            <View style={styles.controls}>
              <Segmented
                showLabel
                label={t('lab.galleryTheme')}
                value={scheme}
                onChange={setScheme}
                options={[
                  { label: 'Dark', value: 'dark' },
                  { label: 'Light', value: 'light' },
                ]}
                testID="gallery-theme"
              />
              <Segmented
                showLabel
                label={t('lab.galleryFont')}
                value={scale}
                onChange={setScale}
                options={[
                  { label: '100%', value: 1 },
                  { label: '200%', value: 2 },
                ]}
                testID="gallery-font"
              />
            </View>
          }
        />
      </PreviewFontScale.Provider>
    </SchemeProvider>
  );
}

function Gallery({ controls }: { controls: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('a');
  const [on, setOn] = useState(true);
  const [speed, setSpeed] = useState(140);
  const [size, setSize] = useState(36);
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState(false);
  const [snack, setSnack] = useState<SnackbarMessage | null>(null);
  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]} testID="gallery">
      <ScrollView contentContainerStyle={styles.body}>
        {controls}

        <SectionTitle>{t('lab.galleryColors')}</SectionTitle>
        <View style={styles.swatches}>
          {Object.entries(colors).map(([name, value]) => (
            <View key={name} style={styles.swatch}>
              <View
                style={[styles.swatchBox, { backgroundColor: value, borderColor: colors.hairline }]}
              />
              <AppText variant="small" tone="muted">
                {name}
              </AppText>
            </View>
          ))}
        </View>

        <SectionTitle>{t('lab.galleryType')}</SectionTitle>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {VARIANTS.map((v) => (
            <View key={v} style={styles.typeRow}>
              <AppText variant="small" tone="muted">
                {v}
              </AppText>
              <AppText variant={v}>Ready when you are 0123456789</AppText>
              {/* Content-aware: falls back to the system font if this variant's font lacks a letter. */}
              <AppText variant={v} content={GLYPH_TEST} />
            </View>
          ))}
        </View>

        <SectionTitle>{t('lab.galleryGlyphs')}</SectionTitle>
        <View style={[styles.card, { backgroundColor: palette.glassBlack }]}>
          <AppText variant="cardPreview" content={GLYPH_TEST} style={styles.onGlass} />
        </View>

        <SectionTitle>{t('lab.galleryComponents')}</SectionTitle>
        <View style={styles.stack}>
          <Button label="Primary" onPress={() => undefined} />
          <Button label="Primary with icon" icon="add" onPress={() => undefined} />
          <Button label="Record" dot={colors.recording} onPress={() => undefined} />
          <Button label="Secondary" variant="secondary" onPress={() => undefined} />
          <Button label="Quiet" variant="quiet" onPress={() => undefined} />
          <Button label="Delete" variant="destructive" onPress={() => undefined} />
          <Button label="Disabled" disabled onPress={() => undefined} />
          <View style={styles.row}>
            <IconButton icon="ellipsis-horizontal" label="More" onPress={() => undefined} />
            <IconButton icon="close" label="Close" onPress={() => undefined} disabled />
            <View style={[styles.cameraSample, { backgroundColor: '#7A8B6F' }]}>
              <IconButton
                icon="camera-reverse-outline"
                variant="camera"
                label="Flip"
                onPress={() => undefined}
              />
            </View>
          </View>
          <Segmented
            showLabel
            label="Segmented"
            value={seg}
            onChange={setSeg}
            options={[
              { label: 'One', value: 'a' },
              { label: 'Two', value: 'b' },
              { label: 'Three', value: 'c' },
            ]}
          />
          <SettingsGroup>
            <SettingsRow
              icon="analytics-outline"
              label="Switch row"
              helper="Helper text under the label."
              control={<Switch value={on} onValueChange={setOn} accessibilityLabel="Switch row" />}
            />
            <SettingsRow
              icon="lock-closed-outline"
              label="Disabled switch"
              control={
                <Switch
                  value={false}
                  onValueChange={() => undefined}
                  accessibilityLabel="Disabled switch"
                  disabled
                />
              }
            />
            <GroupBlock>
              <SliderRow
                label="Speed"
                icon="speedometer-outline"
                value={speed}
                min={60}
                max={300}
                step={10}
                onChange={setSpeed}
                format={(v) => `${v} wpm`}
                fine={{ decreaseLabel: 'Slower', increaseLabel: 'Faster', step: 5 }}
              />
            </GroupBlock>
            <GroupBlock>
              <SliderRow
                label="Text size"
                icon="text-outline"
                value={size}
                min={18}
                max={96}
                step={2}
                onChange={setSize}
                format={String}
              />
            </GroupBlock>
            <SettingsRow
              icon="document-outline"
              label="Row with chevron"
              chevron
              onPress={() => undefined}
            />
          </SettingsGroup>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search your scripts"
            accessibilityLabel="Search"
            clearLabel="Clear search"
          />
          <View style={styles.row}>
            <Chip label="3 recordings" icon="videocam-outline" onPress={() => undefined} />
            <Chip label="Static chip" />
          </View>
          <ScriptCard
            preview="Good evening, and welcome. Tonight we look at how a small team built…"
            title="Welcome video"
            details="82 words, about 35 seconds"
            emptyLabel="Empty script"
            recordingCount={3}
            onPress={() => undefined}
            accessibilityLabel="Welcome video"
          />
          <ScriptCard
            preview=""
            title="Untitled script"
            details=""
            emptyLabel="Empty script"
            onPress={() => undefined}
            accessibilityLabel="Untitled script"
          />
          <ScriptCard
            preview={GLYPH_TEST}
            title="Ẹ ku irọlẹ"
            details="36 words, about 15 seconds"
            emptyLabel="Empty script"
            onPress={() => undefined}
            accessibilityLabel="Glyph card"
          />
          <ScriptCard
            preview="مرحبا بكم في البرنامج. هذا نص تجريبي لاتجاه الكتابة."
            title="RTL"
            details="10 words, about 5 seconds"
            emptyLabel="Empty script"
            rtl
            onPress={() => undefined}
            accessibilityLabel="RTL card"
          />
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <EmptyState
              icon="document-text-outline"
              text="Write or paste your first script"
              action={<Button label="New script" icon="add" onPress={() => undefined} />}
            />
          </View>
          <Button label="Open bottom sheet" variant="secondary" onPress={() => setSheet(true)} />
          <Button
            label="Show snackbar"
            variant="secondary"
            onPress={() =>
              setSnack({
                id: Date.now(),
                text: 'Script deleted',
                actionLabel: 'Undo',
                onAction: () => undefined,
              })
            }
          />
          <View style={styles.fabRow}>
            <Fab label="New script" onPress={() => undefined} />
          </View>
        </View>
      </ScrollView>
      {sheet ? (
        <BottomSheet onClose={() => setSheet(false)} closeLabel="Close" title="New script">
          <ActionList
            items={[
              {
                key: 'blank',
                icon: 'create-outline',
                label: 'Blank script',
                description: 'Start writing from scratch.',
                onPress: () => setSheet(false),
              },
              {
                key: 'paste',
                icon: 'clipboard-outline',
                label: 'Paste from clipboard',
                description: 'Use the text you copied.',
                onPress: () => setSheet(false),
              },
              {
                key: 'delete',
                icon: 'trash-outline',
                label: 'Delete',
                destructive: true,
                onPress: () => setSheet(false),
              },
            ]}
          />
        </BottomSheet>
      ) : null}
      <Snackbar message={snack} onDismiss={() => setSnack(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { padding: spacing.edge, paddingBottom: 120 },
  controls: { gap: spacing.md },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  swatch: { width: 96, gap: spacing.xs },
  swatchBox: { height: 40, borderRadius: radius.chip, borderWidth: StyleSheet.hairlineWidth },
  card: { borderRadius: radius.card, padding: spacing.edge, gap: spacing.lg },
  typeRow: { gap: spacing.xs },
  onGlass: { color: palette.scriptWhite },
  stack: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  cameraSample: { padding: spacing.sm, borderRadius: radius.chip },
  fabRow: { height: 72 },
});
