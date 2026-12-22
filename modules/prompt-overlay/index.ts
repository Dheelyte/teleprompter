import { NativeModule, requireOptionalNativeModule, type EventSubscription } from 'expo';
import { Platform } from 'react-native';

export type OverlayLabels = {
  play: string;
  pause: string;
  slower: string;
  faster: string;
  close: string;
  move: string;
  resize: string;
  wpmUnit: string;
};

export type OverlayOptions = {
  text: string;
  wordCount: number;
  /** Registered font family, or null for the system font. */
  fontFamily: string | null;
  /** dp; ignores the system font scale, like the in-app prompter. */
  fontSize: number;
  lineHeight: number;
  wpm: number;
  minWpm: number;
  maxWpm: number;
  rtl: boolean;
  /** Panel background opacity, 0.3–1. */
  opacity: number;
  labels: OverlayLabels;
};

type Events = { onClose: (e: { wpm: number }) => void };

declare class PromptOverlayNative extends NativeModule<Events> {
  canDrawOverlays(): boolean;
  isShowing(): boolean;
  openPermissionSettings(): void;
  show(options: OverlayOptions, leaveApp: boolean): boolean;
  hide(): void;
}

const native =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<PromptOverlayNative>('PromptOverlay')
    : null;

/**
 * Floating prompter over other apps. Android only ("Display over other apps");
 * iOS doesn't allow drawing over other apps, so everything here is a no-op there.
 */
export const promptOverlay = {
  isAvailable: (): boolean => native !== null,
  canDrawOverlays: (): boolean => native?.canDrawOverlays() ?? false,
  isShowing: (): boolean => native?.isShowing() ?? false,
  openPermissionSettings: (): void => native?.openPermissionSettings(),
  /** Returns false if the permission is missing or the module is unavailable. */
  show: (options: OverlayOptions, leaveApp = true): boolean =>
    native?.show(options, leaveApp) ?? false,
  hide: (): void => native?.hide(),
  onClose: (cb: (wpm: number) => void): EventSubscription | null =>
    native?.addListener('onClose', (e) => cb(e.wpm)) ?? null,
};
