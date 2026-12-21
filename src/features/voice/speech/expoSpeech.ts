/**
 * Option A (ADR 0003): the system recogniser via expo-speech-recognition,
 * on-device only. On iOS the audio session is shared with the camera
 * (playAndRecord + mixWithOthers, mode videoRecording) instead of taking it over.
 */
import {
  ExpoSpeechRecognitionModule,
  type ExpoSpeechRecognitionOptions,
} from 'expo-speech-recognition';
import { Platform } from 'react-native';

import type { EngineEvents, SpeechEngine } from './session';

export type SpeechAvailability =
  | { ok: true; locale: string }
  | { ok: false; reason: 'unavailable' | 'no_on_device' | 'locale_missing' };

/** Picks an installed on-device English locale, preferring the device's own region (e.g. en-NG). */
export function pickLocale(
  installed: readonly string[],
  preferred: readonly string[],
): string | null {
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  const set = installed.map(norm);
  for (const p of preferred.map(norm)) {
    const i = set.indexOf(p);
    if (i >= 0 && p.startsWith('en')) return installed[i]!;
  }
  for (const fallback of ['en-us', 'en-gb']) {
    const i = set.indexOf(fallback);
    if (i >= 0) return installed[i]!;
  }
  const anyEn = set.findIndex((l) => l.startsWith('en'));
  return anyEn >= 0 ? installed[anyEn]! : null;
}

export async function checkSpeechAvailability(
  preferred: readonly string[],
): Promise<SpeechAvailability> {
  try {
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable())
      return { ok: false, reason: 'unavailable' };
    if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition())
      return { ok: false, reason: 'no_on_device' };
    const { installedLocales, locales } = await ExpoSpeechRecognitionModule.getSupportedLocales({});
    // iOS reports on-device locales in `installedLocales` too; Android may list none until a model is downloaded.
    const locale = pickLocale(
      installedLocales.length ? installedLocales : Platform.OS === 'ios' ? locales : [],
      preferred,
    );
    return locale ? { ok: true, locale } : { ok: false, reason: 'locale_missing' };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

export async function requestSpeechPermission(): Promise<boolean> {
  const r = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
  return r.granted;
}

export function createExpoSpeechEngine(
  opts: { locale: string; contextualStrings: string[]; recording: boolean },
  events: () => EngineEvents,
): SpeechEngine & { dispose(): void } {
  const options: ExpoSpeechRecognitionOptions = {
    lang: opts.locale,
    interimResults: true,
    continuous: true,
    requiresOnDeviceRecognition: true,
    addsPunctuation: false,
    contextualStrings: opts.contextualStrings.slice(0, 100),
    iosTaskHint: 'dictation',
    iosCategory: {
      category: 'playAndRecord',
      categoryOptions: ['mixWithOthers', 'allowBluetooth', 'defaultToSpeaker'],
      mode: opts.recording ? 'videoRecording' : 'default',
    },
  };
  const subs = [
    ExpoSpeechRecognitionModule.addListener('result', (e) => {
      const text = e.results[0]?.transcript ?? '';
      events().onResult(text, e.isFinal);
    }),
    ExpoSpeechRecognitionModule.addListener('error', (e) => events().onError(e.error)),
    ExpoSpeechRecognitionModule.addListener('end', () => events().onEnd()),
  ];
  return {
    start: () => ExpoSpeechRecognitionModule.start(options),
    stop: () => ExpoSpeechRecognitionModule.stop(),
    abort: () => ExpoSpeechRecognitionModule.abort(),
    dispose: () => subs.forEach((s) => s.remove()),
  };
}
