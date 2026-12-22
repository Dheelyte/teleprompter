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

/** `failed`: iOS only, the Picture-in-Picture window never opened. */
type Events = { onClose: (e: { wpm: number; failed?: boolean }) => void };

declare class PromptOverlayNative extends NativeModule<Events> {
  canDrawOverlays(): boolean;
  isShowing(): boolean;
  openPermissionSettings(): void;
  show(options: OverlayOptions, leaveApp: boolean): boolean;
  hide(): void;
}

const native =
  Platform.OS === 'android' || Platform.OS === 'ios'
    ? requireOptionalNativeModule<PromptOverlayNative>('PromptOverlay')
    : null;

/** Which kind of floating window this platform uses. */
export const overlayKind: 'window' | 'pip' = Platform.OS === 'ios' ? 'pip' : 'window';

/**
 * Floating prompter over other apps.
 * - Android: a panel drawn over other apps ("Display over other apps" permission).
 * - iOS: apps can't draw over other apps, so it's a Picture-in-Picture window
 *   showing the script as live video. No permission; canDrawOverlays() reports
 *   whether the device supports Picture in Picture.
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
  onClose: (cb: (wpm: number, failed: boolean) => void): EventSubscription | null =>
    native?.addListener('onClose', (e) => cb(e.wpm, e.failed === true)) ?? null,
};
