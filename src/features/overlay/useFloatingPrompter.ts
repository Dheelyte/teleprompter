import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AppState } from 'react-native';

import { overlayKind, promptOverlay } from '../../../modules/prompt-overlay';
import { useDb } from '@/db';
import {
  createSettingsRepository,
  resolveSettings,
  type ScriptOverrides,
} from '@/features/settings';
import { logger } from '@/lib/logger';

import { buildOverlayOptions, OVERLAY_PROFILE, speedSaveTarget } from './options';

/**
 * "Show over other apps": shows the script in a floating prompter window.
 * Android asks for the "Display over other apps" permission first, with an
 * explanation, and opens the overlay once the user comes back with it granted.
 * iOS uses Picture in Picture, which needs no permission (ADR 0007).
 */
export function useFloatingPrompter() {
  const { t } = useTranslation();
  const db = useDb();
  const repo = useMemo(() => createSettingsRepository(db), [db]);
  const session = useRef<{ scriptId: string; overrides: ScriptOverrides } | null>(null);

  // Save a speed change made in the overlay, the same way the speed pill does.
  useEffect(() => {
    const sub = promptOverlay.onClose((wpm, failed) => {
      const s = session.current;
      session.current = null;
      if (failed) {
        logger.warn('overlay_failed');
        Alert.alert(t('overlay.pipFailed'));
        return;
      }
      if (!s) return;
      void (async () => {
        const reading = await repo.getReading();
        const resolved = resolveSettings(
          OVERLAY_PROFILE,
          { reading, layout: await repo.getLayout(OVERLAY_PROFILE) },
          s.overrides,
        ).reading;
        const target = speedSaveTarget(wpm, resolved, s.overrides);
        if (target === 'all') await repo.setReading({ ...reading, speedWpm: wpm });
        if (target === 'script')
          await repo.setScriptOverrides(s.scriptId, {
            ...s.overrides,
            reading: { ...s.overrides.reading, speedWpm: wpm },
          });
      })().catch(() => logger.warn('overlay_speed_save_failed'));
    });
    return () => sub?.remove();
  }, [repo, t]);

  const open = useCallback(
    async (scriptId: string, body: string) => {
      const [reading, layout, overrides] = await Promise.all([
        repo.getReading(),
        repo.getLayout(OVERLAY_PROFILE),
        repo.getScriptOverrides(scriptId),
      ]);
      const settings = resolveSettings(OVERLAY_PROFILE, { reading, layout }, overrides);
      const options = buildOverlayOptions(body, settings, {
        play: t('overlay.play'),
        pause: t('overlay.pause'),
        slower: t('overlay.slower'),
        faster: t('overlay.faster'),
        close: t('overlay.close'),
        move: t('overlay.move'),
        resize: t('overlay.resize'),
        wpmUnit: t('overlay.wpmUnit'),
      });
      if (promptOverlay.show(options)) {
        session.current = { scriptId, overrides };
        logger.info('overlay_shown');
        return true;
      }
      return false;
    },
    [repo, t],
  );

  const start = useCallback(
    async (scriptId: string, body: string) => {
      const pip = overlayKind === 'pip';
      if (promptOverlay.canDrawOverlays()) {
        if (!(await open(scriptId, body)))
          Alert.alert(pip ? t('overlay.pipFailed') : t('overlay.failed'));
        return;
      }
      // iOS: no permission to ask for; the device lacks Picture in Picture.
      if (pip) {
        Alert.alert(t('overlay.pipUnsupported'));
        return;
      }
      Alert.alert(t('overlay.permissionTitle'), t('overlay.permissionBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('overlay.openSettings'),
          onPress: () => {
            // Open the overlay when the user returns with the permission granted.
            const sub = AppState.addEventListener('change', (state) => {
              if (state !== 'active') return;
              sub.remove();
              if (promptOverlay.canDrawOverlays()) void open(scriptId, body);
            });
            promptOverlay.openPermissionSettings();
          },
        },
      ]);
    },
    [open, t],
  );

  return { available: promptOverlay.isAvailable(), start };
}
