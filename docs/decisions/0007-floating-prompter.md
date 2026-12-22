# 0007: Floating prompter over other apps

Date: 2026-12-22 · Status: accepted (Android and iOS)

## Context

Delight asked for the prompter to float over other apps: camera apps, social video apps and video calls. PLAN.md had listed this as "not in v1". Delight's request overrides that.

## Decision

**Android:** a local Expo module, `modules/prompt-overlay` (Kotlin, no new dependency).

- It draws a `TYPE_APPLICATION_OVERLAY` window from the application context, after the user grants **Display over other apps** (`SYSTEM_ALERT_WINDOW`). The permission was in `blockedPermissions` (A6) and is now requested on purpose.
- The panel is native Android views: a toolbar (play/pause, − and +, the speed, a drag area and close), a scrolling `TextView`, and a resize grip. It's not React Native, because the overlay lives outside the app's activity.
- Scrolling runs on the main thread's `Choreographer`, using the same speed rule as the in-app engine (content height ÷ words × wpm ÷ 60). Tapping the text plays or pauses. Dragging scrolls by hand.
- Text size and line spacing come from the front-camera layout, plus the script's overrides. The reading font follows the same coverage rule as the app (`fontFor`). The text size is in dp, so it ignores the system font scale like the in-app prompter. The controls use sp, so they follow it.
- The window doesn't take focus. Touches outside it go to the app underneath. It keeps the screen on.
- No foreground service: an app with a visible overlay window counts as perceptible, so the system doesn't kill it as a background app. This avoids a `specialUse` foreground-service declaration in Play Console. If device checks show it getting killed, add a foreground service (that would need a Play Console declaration, which is Delight's call).
- A speed change made in the overlay is saved when it closes: to the script if the script has its own speed, otherwise to the shared reading speed.
- Voice scrolling isn't offered in the overlay. The other app usually holds the microphone while it records.

**iOS (Delight, 2026-12-22: "Build it for iPhone too"):** iOS doesn't let apps draw over other apps, so the floating prompter is a Picture-in-Picture window. The code is in `modules/prompt-overlay/ios`, with no new dependency.

- `PipPrompter` draws the visible slice of the script with TextKit into 960×640 BGRA pixel buffers (3:2, 2× scale). It sends them to an `AVSampleBufferDisplayLayer` that backs `AVPictureInPictureController(contentSource:)`. A frame is drawn only when the text has moved.
- A 30 Hz `DispatchSourceTimer` on the main queue moves the scroll position. Display links stop in the background; this timer keeps running.
- The window's ▶/⏸ plays and pauses. Its skip buttons jump by that many seconds of reading. Speed and text size come from the app's settings, because PiP allows no other buttons.
- Picture in Picture needs a playback audio session (`.playback` with `.mixWithOthers`, so other audio keeps playing) and the `audio` background mode (`UIBackgroundModes`). The layer sits in the key window, behind the app's views.
- If the window never opens (PiP turned off in Settings, or not possible within 3 s), the app shows a message.
- **App Review risk:** PiP and the audio background mode are meant for video and audio playback. Apple may question a text prompter that uses them. A rejection would mean dropping the feature on iOS or arguing the case; it doesn't affect the rest of the app.
- **Not tested on an iPhone:** the Swift compiles on EAS (simulator build), but there's no Mac or Apple membership (W3/A38). Behaviour needs a real iPhone (W39).

## Consequences

- Play Store: `SYSTEM_ALERT_WINDOW` doesn't need a declaration form, but the store listing should mention the feature.
- The overlay's text and controls are native, so they're not covered by Jest. `options.ts` (what's sent to the overlay) and the speed saving are tested. Maestro checks the permission prompt. Everything outside the app is in `docs/qa/overlay.md`.
