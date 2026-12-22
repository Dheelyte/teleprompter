# 0007: Floating prompter over other apps

Date: 2026-12-22 · Status: accepted (Android); iOS waiting on Delight (W38)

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

**iOS:** not possible in the same form, because iOS doesn't let apps draw over other apps. The only route is Picture-in-Picture: render the scrolling text into a video layer and show it in a PiP window. Some teleprompter apps do this. Its drawbacks:

- small, fixed aspect ratio
- no buttons except play/pause
- App Review risk, because PiP is meant for video
- it needs a Mac to build and test

This decision is Delight's (W38).

## Consequences

- Play Store: `SYSTEM_ALERT_WINDOW` doesn't need a declaration form, but the store listing should mention the feature.
- The overlay's text and controls are native, so they're not covered by Jest. `options.ts` (what's sent to the overlay) and the speed saving are tested. Maestro checks the permission prompt. Everything outside the app is in `docs/qa/overlay.md`.
