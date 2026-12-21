import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  LIMITS,
  type LayoutProfile,
  type LayoutSettings,
  type ReadingSettings,
  type ScrollMode,
} from '@/features/settings';
import {
  AppText,
  BottomSheet,
  Button,
  GroupBlock,
  Segmented,
  SettingsGroup,
  SettingsRow,
  SliderRow,
  Switch,
  spacing,
  type SegmentOption,
} from '@/ui';

import type { SettingsScope } from './usePrompterSettings';

const COUNTDOWNS: ReadingSettings['countdownSec'][] = [0, 3, 5, 10];

function useLabels() {
  const { t } = useTranslation();
  return {
    t,
    wpm: (v: number) => t('prompter.wpmValue', { wpm: v }),
    wpmSpoken: (v: number) => t('prompter.wpmSpoken', { wpm: v }),
    pct: (v: number) => t('prompter.percentValue', { value: Math.round(v) }),
  };
}

/** Speed slider with fine − and + (the only slider with them). */
export function SpeedRow({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t, wpm, wpmSpoken } = useLabels();
  return (
    <SliderRow
      testID="speed"
      label={t('settings.speed')}
      icon="speedometer-outline"
      value={value}
      min={LIMITS.speedWpm.min}
      max={LIMITS.speedWpm.max}
      step={10}
      onChange={onChange}
      format={wpm}
      formatSpoken={wpmSpoken}
      fine={{
        decreaseLabel: t('prompter.slower'),
        increaseLabel: t('prompter.faster'),
        step: 5,
      }}
    />
  );
}

/** Shared by every layout: speed, scrolling mode and countdown. */
export function ReadingFields({
  reading,
  onReading,
  scrollModes,
}: {
  reading: ReadingSettings;
  onReading: (p: Partial<ReadingSettings>) => void;
  scrollModes: ScrollMode[];
}) {
  const { t } = useLabels();
  const modeLabel: Record<ScrollMode, string> = {
    manual: t('voice.modeManual'),
    auto: t('voice.modeAuto'),
    voice: t('voice.modeVoice'),
  };
  const modes: SegmentOption<ScrollMode>[] = scrollModes.map((m) => ({
    label: modeLabel[m],
    value: m,
    testID: `settings-mode-${m}`,
  }));
  return (
    <SettingsGroup>
      <GroupBlock>
        <SpeedRow value={reading.speedWpm} onChange={(v) => onReading({ speedWpm: v })} />
      </GroupBlock>
      <SettingsRow
        icon="swap-vertical-outline"
        label={t('settings.scrolling')}
        below={
          <Segmented
            label={t('settings.scrolling')}
            value={scrollModes.includes(reading.scrollMode) ? reading.scrollMode : 'auto'}
            options={modes}
            onChange={(v) => onReading({ scrollMode: v })}
          />
        }
      />
      <SettingsRow
        icon="timer-outline"
        label={t('settings.countdown')}
        below={
          <Segmented
            label={t('settings.countdown')}
            value={reading.countdownSec}
            options={COUNTDOWNS.map((n) => ({
              label: n === 0 ? t('settings.countdownOff') : String(n),
              accessibilityLabel:
                n === 0 ? t('recorder.countdownOff') : t('recorder.countdownSec', { n }),
              value: n,
            }))}
            onChange={(v) => onReading({ countdownSec: v })}
          />
        }
      />
    </SettingsGroup>
  );
}

type LayoutProps = {
  profile: LayoutProfile;
  layout: LayoutSettings;
  onLayout: (p: Partial<LayoutSettings>) => void;
};

function TextSizeRow({ layout, onLayout }: Omit<LayoutProps, 'profile'>) {
  const { t } = useLabels();
  return (
    <SliderRow
      testID="text-size"
      label={t('prompter.fontSize')}
      icon="text-outline"
      value={layout.fontSize}
      min={LIMITS.fontSize.min}
      max={LIMITS.fontSize.max}
      step={2}
      onChange={(v) => onLayout({ fontSize: v })}
      format={(v) => String(v)}
    />
  );
}

/**
 * Layout controls for one profile, only those that apply to it: prompt-only
 * has no text-area height or dimming, and only prompt-only offers mirroring.
 * `order: 'sheet'` leaves out text size (the sheet shows it at the top) and
 * puts the most-changed controls first.
 */
export function LayoutFields({
  profile,
  layout,
  onLayout,
  order = 'settings',
}: LayoutProps & { order?: 'settings' | 'sheet' }) {
  const { t, pct } = useLabels();
  const camera = profile !== 'promptOnly';
  const textArea = camera ? (
    <GroupBlock key="area">
      <SliderRow
        label={t('prompter.textArea')}
        icon="resize-outline"
        value={layout.textAreaHeightPct}
        min={LIMITS.textAreaHeightPct.min}
        max={LIMITS.textAreaHeightPct.max}
        step={5}
        onChange={(v) => onLayout({ textAreaHeightPct: v })}
        format={pct}
      />
    </GroupBlock>
  ) : null;
  const guide = (
    <SettingsRow
      key="guide"
      icon="remove-outline"
      label={t('prompter.guideLine')}
      control={
        <Switch
          value={layout.guideLine}
          onValueChange={(v) => onLayout({ guideLine: v })}
          accessibilityLabel={t('prompter.guideLine')}
          testID="guide-line"
        />
      }
    />
  );
  const guidePos = layout.guideLine ? (
    <GroupBlock key="guidePos">
      <SliderRow
        label={t('prompter.guidePosition')}
        value={layout.guidePositionPct}
        min={LIMITS.guidePositionPct.min}
        max={LIMITS.guidePositionPct.max}
        step={5}
        onChange={(v) => onLayout({ guidePositionPct: v })}
        format={pct}
      />
    </GroupBlock>
  ) : null;
  const dim = camera ? (
    <GroupBlock key="dim">
      <SliderRow
        label={t('prompter.dim')}
        icon="contrast-outline"
        value={Math.round(layout.backgroundDim * 100)}
        min={0}
        max={100}
        step={5}
        onChange={(v) => onLayout({ backgroundDim: v / 100 })}
        format={pct}
      />
    </GroupBlock>
  ) : null;
  const align = (
    <SettingsRow
      key="align"
      icon="reorder-three-outline"
      label={t('prompter.align')}
      below={
        <Segmented
          label={t('prompter.align')}
          value={layout.textAlign}
          onChange={(v) => onLayout({ textAlign: v })}
          options={[
            { label: t('prompter.alignAuto'), value: 'auto' },
            { label: t('prompter.alignCenter'), value: 'center' },
          ]}
        />
      }
    />
  );
  const lineHeight = (
    <GroupBlock key="lh">
      <SliderRow
        label={t('prompter.lineHeight')}
        icon="menu-outline"
        value={layout.lineHeight}
        min={LIMITS.lineHeight.min}
        max={LIMITS.lineHeight.max}
        step={0.1}
        onChange={(v) => onLayout({ lineHeight: Math.round(v * 10) / 10 })}
        format={(v) => v.toFixed(1)}
      />
    </GroupBlock>
  );
  const margins = (
    <GroupBlock key="margins">
      <SliderRow
        label={t('prompter.margins')}
        icon="code-outline"
        value={layout.marginHorizontalPct}
        min={LIMITS.marginHorizontalPct.min}
        max={LIMITS.marginHorizontalPct.max}
        step={2}
        onChange={(v) => onLayout({ marginHorizontalPct: v })}
        format={pct}
      />
    </GroupBlock>
  );
  const anchor =
    profile === 'back' ? (
      <SettingsRow
        key="anchor"
        icon="swap-vertical-outline"
        label={t('prompter.anchor')}
        below={
          <Segmented
            label={t('prompter.anchor')}
            value={layout.textAnchor}
            onChange={(v) => onLayout({ textAnchor: v })}
            options={[
              { label: t('prompter.anchorTop'), value: 'top' },
              { label: t('prompter.anchorBottom'), value: 'bottom' },
            ]}
          />
        }
      />
    ) : null;
  const mirror =
    profile === 'promptOnly' ? (
      <SettingsRow
        key="mirror"
        icon="swap-horizontal-outline"
        label={t('prompter.mirror')}
        control={
          <Switch
            value={layout.mirror}
            onValueChange={(v) => onLayout({ mirror: v })}
            accessibilityLabel={t('prompter.mirror')}
            testID="mirror"
          />
        }
      />
    ) : null;
  const size = (
    <GroupBlock key="size">
      <TextSizeRow layout={layout} onLayout={onLayout} />
    </GroupBlock>
  );

  const rows: ReactNode[] =
    order === 'sheet'
      ? [textArea, guide, guidePos, dim, align, lineHeight, margins, anchor, mirror]
      : [size, lineHeight, margins, textArea, guide, guidePos, dim, align, anchor, mirror];
  return <SettingsGroup>{rows.filter(Boolean)}</SettingsGroup>;
}

type SheetProps = {
  profile: LayoutProfile;
  reading: ReadingSettings;
  layout: LayoutSettings;
  scope: SettingsScope;
  onScope: (s: SettingsScope) => void;
  onReading: (p: Partial<ReadingSettings>) => void;
  onLayout: (p: Partial<LayoutSettings>) => void;
  onClose: () => void;
};

/**
 * Display sheet over the live prompter or recorder. Opens to at most 55% of
 * the screen with a light backdrop, so the text stays visible and updates as
 * settings change. Speed and text size come first.
 */
export function SettingsSheet({
  profile,
  reading,
  layout,
  scope,
  onScope,
  onReading,
  onLayout,
  onClose,
}: SheetProps) {
  const { t } = useLabels();
  return (
    <BottomSheet
      maxHeight={0.55}
      backdrop={0.15}
      onClose={onClose}
      closeLabel={t('common.close')}
      testID="settings-sheet"
    >
      {(close) => (
        <View style={styles.sheet}>
          <View style={styles.header}>
            <AppText variant="sectionTitle" accessibilityRole="header" style={styles.flex}>
              {t('prompter.sheetTitle')}
            </AppText>
            <Button
              label={t('prompter.done')}
              variant="quiet"
              onPress={close}
              testID="settings-done"
            />
          </View>
          <SettingsGroup>
            <GroupBlock>
              <SpeedRow value={reading.speedWpm} onChange={(v) => onReading({ speedWpm: v })} />
            </GroupBlock>
            <GroupBlock>
              <TextSizeRow layout={layout} onLayout={onLayout} />
            </GroupBlock>
          </SettingsGroup>
          <LayoutFields profile={profile} layout={layout} onLayout={onLayout} order="sheet" />
          <Segmented
            showLabel
            label={t('prompter.applyTo')}
            value={scope}
            onChange={onScope}
            options={[
              { label: t('prompter.applyAll'), value: 'all' },
              { label: t('prompter.applyScript'), value: 'script' },
            ]}
          />
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.lg, paddingBottom: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
