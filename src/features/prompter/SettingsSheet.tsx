import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  LIMITS,
  type LayoutProfile,
  type LayoutSettings,
  type ReadingSettings,
} from '@/features/settings';
import { Button, Segmented, Stepper, radius, spacing, useTheme } from '@/ui';

import type { SettingsScope } from './usePrompterSettings';

type Props = {
  profile: LayoutProfile;
  reading: ReadingSettings;
  layout: LayoutSettings;
  scope: SettingsScope;
  onScope: (s: SettingsScope) => void;
  onReading: (p: Partial<ReadingSettings>) => void;
  onLayout: (p: Partial<LayoutSettings>) => void;
  onClose: () => void;
};

/** Bottom sheet over the live prompter, so every change previews immediately. */
export function SettingsSheet({
  profile,
  reading,
  layout,
  scope,
  onScope,
  onReading,
  onLayout,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.sheet,
        { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.md },
      ]}
      testID="settings-sheet"
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {t('prompter.sheetTitle')}
        </Text>
        <Button
          label={t('prompter.done')}
          variant="secondary"
          onPress={onClose}
          testID="settings-done"
        />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Segmented
          label={t('prompter.applyTo')}
          value={scope}
          onChange={onScope}
          options={[
            { label: t('prompter.applyAll'), value: 'all' },
            { label: t('prompter.applyScript'), value: 'script' },
          ]}
        />
        <SettingsFields
          profile={profile}
          reading={reading}
          layout={layout}
          onReading={onReading}
          onLayout={onLayout}
        />
      </ScrollView>
    </View>
  );
}

/** The reading and layout controls, shared by the live sheet and the Settings screen. */
export function SettingsFields({
  profile,
  reading,
  layout,
  onReading,
  onLayout,
}: Pick<Props, 'profile' | 'reading' | 'layout' | 'onReading' | 'onLayout'>) {
  const { t } = useTranslation();
  const step = (name: string) => ({
    decreaseLabel: t('prompter.decrease', { name }),
    increaseLabel: t('prompter.increase', { name }),
  });
  const onOff = [
    { label: t('prompter.on'), value: true },
    { label: t('prompter.off'), value: false },
  ];
  return (
    <>
      <Stepper
        testID="speed"
        label={t('prompter.speedLabel')}
        value={reading.speedWpm}
        display={t('prompter.speedValue', { wpm: reading.speedWpm })}
        step={10}
        min={LIMITS.speedWpm.min}
        max={LIMITS.speedWpm.max}
        onChange={(v) => onReading({ speedWpm: v })}
        {...step(t('prompter.speedLabel'))}
      />
      <Stepper
        label={t('prompter.fontSize')}
        value={layout.fontSize}
        display={String(layout.fontSize)}
        step={2}
        min={LIMITS.fontSize.min}
        max={LIMITS.fontSize.max}
        onChange={(v) => onLayout({ fontSize: v })}
        {...step(t('prompter.fontSize'))}
      />
      <Stepper
        label={t('prompter.lineHeight')}
        value={layout.lineHeight}
        display={layout.lineHeight.toFixed(1)}
        step={0.1}
        min={LIMITS.lineHeight.min}
        max={LIMITS.lineHeight.max}
        onChange={(v) => onLayout({ lineHeight: Math.round(v * 10) / 10 })}
        {...step(t('prompter.lineHeight'))}
      />
      <Stepper
        label={t('prompter.margins')}
        value={layout.marginHorizontalPct}
        display={`${layout.marginHorizontalPct}%`}
        step={2}
        min={LIMITS.marginHorizontalPct.min}
        max={LIMITS.marginHorizontalPct.max}
        onChange={(v) => onLayout({ marginHorizontalPct: v })}
        {...step(t('prompter.margins'))}
      />
      {profile !== 'promptOnly' ? (
        <Stepper
          label={t('prompter.textArea')}
          value={layout.textAreaHeightPct}
          display={`${layout.textAreaHeightPct}%`}
          step={5}
          min={LIMITS.textAreaHeightPct.min}
          max={LIMITS.textAreaHeightPct.max}
          onChange={(v) => onLayout({ textAreaHeightPct: v })}
          {...step(t('prompter.textArea'))}
        />
      ) : null}
      <Stepper
        label={t('prompter.guidePosition')}
        value={layout.guidePositionPct}
        display={`${layout.guidePositionPct}%`}
        step={5}
        min={LIMITS.guidePositionPct.min}
        max={LIMITS.guidePositionPct.max}
        onChange={(v) => onLayout({ guidePositionPct: v })}
        {...step(t('prompter.guidePosition'))}
      />
      <Segmented
        label={t('prompter.guideLine')}
        value={layout.guideLine}
        options={onOff}
        onChange={(v) => onLayout({ guideLine: v })}
      />
      {profile !== 'promptOnly' ? (
        <Stepper
          label={t('prompter.dim')}
          value={Math.round(layout.backgroundDim * 100)}
          display={`${Math.round(layout.backgroundDim * 100)}%`}
          step={5}
          min={0}
          max={100}
          onChange={(v) => onLayout({ backgroundDim: v / 100 })}
          {...step(t('prompter.dim'))}
        />
      ) : null}
      {profile === 'back' ? (
        <Segmented
          label={t('prompter.anchor')}
          value={layout.textAnchor}
          onChange={(v) => onLayout({ textAnchor: v })}
          options={[
            { label: t('prompter.anchorTop'), value: 'top' },
            { label: t('prompter.anchorBottom'), value: 'bottom' },
          ]}
        />
      ) : null}
      <Segmented
        label={t('prompter.align')}
        value={layout.textAlign}
        onChange={(v) => onLayout({ textAlign: v })}
        options={[
          { label: t('prompter.alignAuto'), value: 'auto' },
          { label: t('prompter.alignCenter'), value: 'center' },
        ]}
      />
      {profile === 'promptOnly' ? (
        <Segmented
          testID="mirror"
          label={t('prompter.mirror')}
          value={layout.mirror}
          options={onOff}
          onChange={(v) => onLayout({ mirror: v })}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '55%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  title: { fontSize: 18, fontWeight: '700' },
  body: { padding: spacing.lg, gap: spacing.lg },
});
