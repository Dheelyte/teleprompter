/**
 * "Send feedback": an email with the app version, device model and OS version,
 * and nothing else (no script text, ids, file names or settings).
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Linking } from 'react-native';

export type FeedbackInfo = { appVersion: string; build: string | null; model: string; os: string };

export function feedbackInfo(): FeedbackInfo {
  return {
    appVersion: Constants.expoConfig?.version ?? 'unknown',
    build: Constants.nativeBuildVersion ?? null,
    model: [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || 'unknown',
    os: `${Device.osName ?? 'unknown'} ${Device.osVersion ?? ''}`.trim(),
  };
}

export function feedbackMailto(
  to: string,
  subject: string,
  info: FeedbackInfo,
  intro: string,
): string {
  const lines = [
    intro,
    '',
    '',
    '—',
    `App: ${info.appVersion}${info.build ? ` (${info.build})` : ''}`,
    `Device: ${info.model}`,
    `OS: ${info.os}`,
  ];
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
}

/** The address comes from app config (`extra.feedbackEmail`); empty → no button. */
export function feedbackEmail(): string {
  const extra = Constants.expoConfig?.extra as { feedbackEmail?: unknown } | undefined;
  return typeof extra?.feedbackEmail === 'string' ? extra.feedbackEmail : '';
}

export async function openFeedbackEmail(subject: string, intro: string): Promise<boolean> {
  const to = feedbackEmail();
  if (!to) return false;
  const url = feedbackMailto(to, subject, feedbackInfo(), intro);
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
