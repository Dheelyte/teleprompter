# Progress

_Last updated: 2026-12-21 (session 1)_

## Current stage

**Stage 5: Voice-paced scrolling** (behind the feature flag), checkpoint 5a next, on branch `stage-5a-voice` from `main`.

Stages 0–2 are done and merged locally to `main` (see assumption A1). Their device checks are waiting on Delight.

## Done / in progress

| Stage                      | State                                                            |
| -------------------------- | ---------------------------------------------------------------- |
| 0. Setup and device spikes | Done (code); device spikes pending (`docs/qa/stage-0-spikes.md`) |
| 1. Scripts                 | Done; device checks pending (`docs/qa/stage-1-scripts.md`)       |
| 2. Prompter engine         | Done; device checks pending (`docs/qa/stage-2-prompter.md`)      |
| 3. Recording and review    | Done (3a + 3b); device checks pending (`docs/qa/stage-3-recording.md`) |
| 4. Internal beta           | Done (code); builds and uploads waiting on W2–W4, W7, W20         |
| 5–7                        | Not started                                                      |

## Waiting on Delight

| #   | Item                                                                 | From                  | Notes                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | GitHub repository                                                    | Stage 0               | No remote and no `gh` CLI on this machine. Work is merged locally to `main`; once a repo exists, add the remote and push `main` and the stage branches yourself (rule 13 keeps pushes to `main` with you). CI is in `.github/workflows/ci.yml`.                      |
| W2  | Expo/EAS account; run `eas init` and the first development build     | Stage 0               | EAS CLI is not signed in here. Commands are in `docs/qa/stage-0-spikes.md` → "Getting the build". `app.json` has an empty `extra.eas.projectId` until then.                                                                                                          |
| W3  | Apple Developer Program membership                                   | Stage 0               | Needed for iOS device builds.                                                                                                                                                                                                                                        |
| W4  | Google Play Console account                                          | Stage 0               | Needed by Stage 4.                                                                                                                                                                                                                                                   |
| W5  | Test phones: iPhone, low-end Android (2–3 GB RAM), mid-range Samsung | Stage 0               | Tell me the models and OS versions.                                                                                                                                                                                                                                  |
| W6  | **Run the Stage 0 device spikes**                                    | Stage 0               | `docs/qa/stage-0-spikes.md`. ADR 0001 stays provisional until then; ADR 0002 waits on Spike D.                                                                                                                                                                       |
| W7  | **Decision:** app name and bundle/package ID                         | Stage 0               | Placeholder `Teleprompter` / `com.placeholder.teleprompter`. Can't change after the first store upload (Stage 4).                                                                                                                                                    |
| W8  | **Decision:** minimum iOS and Android versions                       | Stage 0               | SDK 58 minimums: **iOS 16.4**, **Android 7.0 (API 24)**. Recommendation: keep both. API 24 keeps older low-end Androids in reach at little cost; raising it saves nothing meaningful. Revisit iOS when Stage 5 picks SpeechAnalyzer (iOS 26+) vs SFSpeechRecognizer. |
| W9  | **Decision:** where to host the remote flags JSON                    | Stage 0               | ADR 0004. Until then all flags stay off (compiled defaults).                                                                                                                                                                                                         |
| W10 | **Decision:** remote control for glass rigs (Bluetooth clickers)     | Stage 2 (added early) | Default: not in v1.                                                                                                                                                                                                                                                  |
| W11 | **Run the Stage 1 device checks** (long-script typing on the low-end Android) | Stage 1 | `docs/qa/stage-1-scripts.md`. |
| W13 | **Run the Stage 2 device checks** (smoothness at 60/90/120 Hz, pinch, mirror) | Stage 2 | `docs/qa/stage-2-prompter.md`. |
| W14 | **Run the Stage 3 device checks** (permissions, layouts, interruptions, 10-minute take) | Stage 3a | `docs/qa/stage-3-recording.md`. |
| W15 | **Decision:** front-camera video mirrored when saved? Max length / default quality? | Stage 3 | Defaults: not mirrored; 1080p30, limited only by storage. |
| W16 | **First iOS build check** of the local `modules/exclude-from-backup` Swift module (part of the first dev build, W2) | Stage 3b | If it fails to compile, recordings still work; only the iCloud-backup exclusion is lost. |
| W17 | **Decision (Stage 4):** analytics vendor and consent approach (NDPA, GDPR) | Stage 4 | Default: no tracking. Events are defined and wired to a no-op adapter. |
| W18 | **Decision (Stage 4):** crash-reporting plan. If yes: create a Sentry project, put the DSN in EAS env `EXPO_PUBLIC_SENTRY_DSN` (preview/beta), install a dev build, tap Lab → "Send Sentry test event", and we review the event JSON together | Stage 4 | Default: off. Scrubbing is in place and tested. |
| W19 | **Feedback email address** for "Send feedback" (`expo.extra.feedbackEmail` in `app.json`) | Stage 4 | Button hidden while empty. |
| W20 | **First beta builds and upload** (needs W2–W4, W7): `eas build --profile beta --platform all`, then upload to TestFlight internal and the Play internal track (`eas submit --profile beta` is blocked for me by the deny rules; it's yours). Release notes: `docs/release-notes/0.1.0.md`; tester guide: `docs/tester-guide.md` | Stage 4 | Ready. |
| W21 | **Camera library final pick** from the Stage 0 spikes (W6). The other library must be removed before the first beta: branch `prep/remove-expo-camera` does it for the provisional pick (VisionCamera) | Stage 4 | VisionCamera (ADR 0001, provisional). |
| W12 | Run the Maestro flows (`maestro test .maestro`) on an emulator or USB Android | Stage 1 | No emulator here. Flows: kill mid-edit, delete+undo, delete+restore. |

## Decisions

- [ADR 0001: Camera library](decisions/0001-camera-library.md): VisionCamera 5, **provisional** until device results.
- [ADR 0004: Remote feature flags](decisions/0004-remote-feature-flags.md): proposed; small static JSON, applied on next launch.

## Assumptions you can overturn

- **A1. No GitHub remote:** each stage still gets its own branch and an end-of-stage report; I run CI's exact steps locally (typecheck, lint, format check, tests) and then merge with `--no-ff` into local `main`. The report that would be the PR description is in this file. Nothing has been pushed anywhere.
- **A2. The scaffold's initial commit** (`Initial commit` from `create-expo-app`) is kept as the root of `main` history.
- **A3. Lab on/off** is controlled by `EXPO_PUBLIC_LAB` (set to `1` only in the `development` EAS profile). Production bundles never `require` the Lab code.
- **A4. Expo Router routes** live in `app/` at the root, as in the plan's folder structure (the SDK 58 template suggests `src/app/`; both work).
- **A5. Sentry** is pinned to the SDK-bundled `~8.28.1` and is only `require`d when `EXPO_PUBLIC_SENTRY_DSN` is set. Its config plugin (source-map upload) is added when the DSN and org arrive (Stage 4).
- **A6.** Android `blockedPermissions` strips location and overlay permissions that libraries might pull in.
- **A7. "Paste"** in the library means "Paste as new script" (reads the clipboard, adds `expo-clipboard`). In the editor, Paste and Import replace the text after a confirmation. Normal paste inside the text field also works.
- **A8. Library sort** is by last opened, falling back to created time for scripts never opened. Creating a script counts as opening it.
- **A9. Search folding** also maps letters that don't decompose (Hausa ɓ ɗ ƙ ƴ, ŋ, ø, ß …) to plain Latin, so people without those keys can still find scripts.
- **A10. Word count** uses `Intl.Segmenter` when the JS engine has it; otherwise whitespace tokens plus CJK characters ÷ 1.5. Hermes support for `Intl.Segmenter` is unverified; either path gives a sensible count.
- **A11. "Export all"** produces one human-readable `.txt` (`===== Title =====` blocks) via the share sheet, so users can save it to Drive, email or WhatsApp.
- **A12. Purge** of scripts deleted more than 30 days ago runs at each app launch.
- **A13. Recording button** in the editor was disabled until Stage 3; it is now enabled (disabled only when the script is empty).
- **A14. Steppers, not sliders**, for prompter settings: no extra native dependency, precise, and fully accessible (adjustable role). Easy to swap later.
- **A15. Pinch** shows a live scale on the UI thread and commits the new font size when the fingers lift (one re-render), then puts the same word back on the reading line.
- **A16. Reduce Motion:** the control bar appears and disappears without animation. Scrolling itself is the feature the user starts, so it is not reduced. The 250 ms speed ramps stay, since they reduce motion jolts.
- **A17. "Apply to: All scripts / This script only"** in the prompter settings: switching back to "All scripts" removes this script's overrides for every profile.
- **A19. Auto-stop at the end of the script** is off by default (some people ad-lib a sign-off). It's a recorder setting.
- **A20. Lens side in landscape:** "landscape left" (home side on the left on iPhone) puts the lens on the right. This follows Apple's/Android's orientation definitions but needs a device check (W14 #4).
- **A21. Remaining recording time** is estimated from free space with conservative H.264 bitrates (1080p30 ≈ 2.2 MB/s) and a 150 MB reserve; the recorder also gets a file-size limit so the take is finalised before the disk fills.
- **A22. Leftover takes from a crash:** files that play are kept and listed (with no script) rather than deleted; only unplayable leftovers are removed and logged. This leans toward "never lose the user's work".
- **A23. Countdown choice** cycles 0/3/5/10 s from a button on the recorder and is saved as a reading setting.
- **A24. Gallery permission** is requested write-only for video (`requestPermissionsAsync(true, ['video'])`): the app never reads the user's photos.
- **A25. Gallery album** is named after the app (`expoConfig.name`). A new album is created by copying the file, so the app's copy stays until the user decides.
- **A26. "After saving to the gallery: Ask / Remove app copy / Keep both"** and "Stop 2 s after the script ends" live at the top of the Recordings screen (there's no app Settings screen yet; Stage 6 can move them).
- **A27. App to background** (incl. an incoming call, Control Centre excepted on iOS where the app stays active) stops the take and keeps it; a running countdown is cancelled.
- **A28. Backups:** Android Auto Backup keeps the database and settings and excludes `files/recordings/` (otherwise large videos exceed the 25 MB quota and Android skips the whole backup). iOS marks the recordings folder and each file excluded from iCloud backup through a ~20-line local Expo module (no third-party dependency).
- **A18. Paragraph blocks** are capped at 700 characters (split by sentence, then by space). This is a guess at a safe Text height; device checks will tell.

## Library versions (checked 2026-12-21)

Latest stable Expo SDK: **58** (`expo` 58.1.4; SDK 59 is `next`). React Native 0.88.2, React 19.3.0, TypeScript 6.0.3.

| Package                                                                         | Version                                                                          |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `expo-router`                                                                   | 58.1.1                                                                           |
| `expo-camera`                                                                   | 58.0.15                                                                          |
| `react-native-vision-camera`                                                    | 5.2.5 (+ `react-native-nitro-modules` 0.37.2, `react-native-nitro-image` 0.15.2) |
| `react-native-reanimated` / `react-native-worklets`                             | 4.7.1 / 0.13.3                                                                   |
| `react-native-gesture-handler`                                                  | 3.3.0                                                                            |
| `expo-sqlite`                                                                   | 58.0.19                                                                          |
| `expo-file-system`                                                              | 58.0.18 (new `File`/`Directory`/`Paths` API)                                     |
| `expo-media-library`                                                            | 58.0.15                                                                          |
| `expo-video`                                                                    | 58.0.14                                                                          |
| `expo-sharing` / `expo-document-picker`                                         | 58.0.24 / 58.0.5                                                                 |
| `expo-keep-awake` / `expo-haptics` / `expo-battery` / `expo-screen-orientation` | 58.0.4 / 58.0.8 / 58.0.4 / 58.0.4                                                |
| `expo-speech-recognition`                                                       | 58.2.0                                                                           |
| `expo-localization` / `i18next` / `react-i18next`                               | 58.0.5 / 27.2.16 / 18.0.4                                                        |
| `@sentry/react-native`                                                          | 8.28.1 (SDK-bundled; latest is 8.40.2)                                           |
| `jest-expo` / `jest` / `@testing-library/react-native`                          | 58.0.17 / 30.5.2 / 14.1.1                                                        |
| `eas-cli` (not installed; use `npx eas-cli@latest`)                             | 28.5.0                                                                           |
| Maestro                                                                         | 2.1.1 (not installed here)                                                       |

---

## Stage 0 report: Setup and device spikes

### 1. What was built

- **Project:** Expo SDK 58, New Architecture, development builds (`expo-dev-client`), `expo-router`, strict TypeScript (`noUncheckedIndexedAccess`), ESLint (Expo flat config + Prettier, zero warnings, deep feature imports banned), Prettier, Jest (`jest-expo`).
- **CI:** `.github/workflows/ci.yml`: typecheck, lint, format check, unit tests with coverage on every PR and on `main`.
- **EAS:** `eas.json` with `development` (Lab on, APK), `development-simulator`, `preview` and `production` profiles, remote app versioning and auto-increment.
- **App config:** `app.json` with placeholder name/IDs, `orientation: default`, automatic dark mode, plain-language permission text for camera, microphone, speech recognition and photos, `expo-build-properties` pinning the SDK minimums.
- **Lib:** `src/lib/i18n` (all strings in `locales/en.json`, typed keys), `analytics.ts` (no-op adapter; event union limited to enums/numbers so content can't leak), `crashReporting.ts` (inert without DSN; replay, screenshots and view hierarchy off), `flags.ts` (remote-JSON proposal, ADR 0004), `logger.ts`, `env.ts`.
- **UI:** `src/ui` design tokens (48 dp touch targets, AA contrast pairs), light/dark `ThemeProvider`, `Button`, root `ErrorBoundary`.
- **Camera adapter:** `src/features/recording/camera/` with one interface and two implementations (`visionCameraAdapter.tsx`, `expoCameraAdapter.tsx`).
- **Lab** (`src/features/lab`, dev builds only): camera preview with Reanimated-scrolled text over it, live fps/dropped-frame counter (`src/features/prompter/frameStats.ts`, reusable in Stage 2), toggles for library, camera, resolution, fps, codec, stabilisation and saved-video mirroring; crash-safety marker and next-launch playability check; app-state/interruption event log; flip-during-recording; speech recognition during recording with live transcript and supported-locale list (incl. `en-NG`); log and file export via the share sheet.
- **Claude deny rules:** `.claude/settings.json` blocks `eas update`, `eas submit`, `--auto-submit`, channel/branch/metadata changes (both `eas …` and `npx eas-cli …` forms), pushes to `main`, force pushes, and reading/editing `.env` files.

### 2. Decisions

- ADR 0001 (provisional): VisionCamera. ADR 0004 (proposed): remote flags JSON.

### 3. Tests

- Jest: 1 suite, 6 tests (frame statistics: refresh-rate estimation, the 1.5× drop rule, multi-frame gaps, 120 Hz).
- Maestro: none yet (no UI flows in Stage 0). Maestro is not installed and there is no emulator here.
- `expo-doctor`: 20/20 checks pass.

### 4. Device checks

- `docs/qa/stage-0-spikes.md` (W6).

### 5. Known issues and risks

- **The development build has not been compiled anywhere** (no emulator, Android SDK or EAS login here). Native build problems will first show up in Delight's EAS build. Most likely: VisionCamera 5 + Nitro on RN 0.88.
- VisionCamera's declarative `mirrorMode` mirrors preview and file together (ADR 0001).
- Neither library exposes fragmented MP4.
- Spike E can't show the active microphone: neither camera library nor Expo exposes the audio route. Checking is by ear.
- No CI run on GitHub yet (W1).

### 6. Questions for Delight

- W7, W8, W9 above.

---

## Stage 1 report: Scripts

### 1. What was built
- **Database:** `src/db/`: a small `Db` interface implemented by expo-sqlite (`expoDb.ts`: foreign keys and WAL on every open, exclusive transactions) and by Node's built-in SQLite for tests (`testing/nodeDb.ts`). Append-only migrations with a `schema_migrations` table, each migration in its own transaction (`migrations.ts`). `DbProvider` opens and migrates before the UI renders, with a retry screen on failure.
- **Repository:** `src/features/scripts/repository.ts`: create, update (one statement; recomputes `search_text` and `word_count`), mark opened, list (by last opened, 300-character preview only), accent-insensitive `LIKE` search with escaped wildcards, duplicate, soft delete, restore, delete permanently, purge after 30 days, export all.
- **Text:** `text.ts`: search folding (NFKD, marks stripped, Hausa hooked letters), word counting with `Intl.Segmenter` or a CJK-aware fallback, read time, first line, RTL detection, safe file names.
- **Autosave:** `autosave.ts`: 800 ms debounce, flush on blur, on app background and on leaving the screen; never two saves at once; a failed save keeps the text and retries.
- **Screens:** library (search, swipe to duplicate/delete with accessibility actions, undo snackbar, empty state with a sample, paste as new, import `.txt`, export all, Recently deleted), editor (uncontrolled inputs so long scripts don't re-render per keystroke, Saved indicator, live word count and duration, paste/import/share `.txt`, Prompt only and Record buttons disabled with a message when empty), Recently deleted (days left, restore, delete for good with confirmation).
- **Lab:** buttons to create 5k/10k/20k-word scripts and seed 2,000 scripts with timings.
- **New dependencies:** `expo-clipboard` (paste as new script), `expo-asset` (required peer of `expo-sqlite`).

### 2. Decisions
- No new ADRs. Assumptions A7–A13 above.

### 3. Tests
- Jest: 7 suites, 67 tests (incl. flags 7 and analytics 2, written to close a Stage 0 gap). Repository (14, incl. Yoruba/Igbo/Hausa search, `%`/`_` escaping, 30-day purge, recordings surviving script deletion, 2,000-script list+search under 500 ms on this machine), migrations (6: empty → latest, idempotent, every released version → latest with data kept, failed migration rolls back, foreign keys enforced), text (22), autosave (6), export helpers (3).
- Coverage of logic modules: run `npm run test:ci` for the numbers; repository, migrations, text, autosave and export helpers are covered end to end.
- Maestro: three flows in `.maestro/` written, **not run** (no emulator here; W12).

### 4. Device checks
- `docs/qa/stage-1-scripts.md` (W11): 5k/20k-word typing on the low-end Android, 2,000-script list, languages.

### 5. Known issues and risks
- **Editor performance at 20,000 words is unmeasured.** The editor uses a plain uncontrolled `TextInput`; word count runs 250 ms after typing stops. If the low-end Android lags, options are (a) a paged editor that edits one section at a time, (b) a native text view module. Neither is started without your go-ahead.
- The body input's alignment follows the script's direction when it opens; it doesn't flip live while typing.
- `KeyboardAvoidingView` offset on iOS is a fixed estimate; check the editor toolbar isn't hidden by the keyboard.
- Swipe actions are on the right only (swipe left to reveal), in both LTR and RTL.

### 6. Questions for Delight
- None new.

---

## Stage 2 report: Prompter engine (prompt-only mode)

### 1. What was built
- **Settings** (`src/features/settings/`): typed Reading/Layout/Recorder settings, the profile defaults from the plan, clamping of everything loaded (bad JSON, out-of-range or wrong-type values fall back safely), per-script overrides, and a repository over the `settings` table.
- **Blocks** (`prompter/blocks.ts`): paragraphs, with long ones split by sentence (`Intl.Segmenter` or a punctuation fallback incl. CJK/Arabic marks), then by space.
- **Line index** (`prompter/lineIndex.ts`): from `onLayout` + `onTextLayout`, each line's y and word range; rebuilt 120 ms after any layout change; used to keep the reading word on the guide line across font, spacing, margin, alignment and rotation changes.
- **Scroll engine** (`prompter/scrollEngine.ts`, `usePrompterEngine.ts`): UI-thread frame callback, `px/s = (contentHeight / totalWords) × (wpm / 60)`, exponential ramp reaching ~95% in 250 ms for start, pause and speed changes, stop at the end. JS only sends commands.
- **Renderer** (`PrompterView.tsx`): blocks inside a clipped area of any height/anchor, moved by a Reanimated transform; mirror via `scaleX: -1`; static gradient dimming above the reading line; optional guide band; top/bottom edge fades; optional text shadow for camera use (Stage 3).
- **Gestures** (`usePrompterGestures.ts`, RNGH 3 hook API): tap to pause/resume, vertical drag to scrub, pinch to resize.
- **Screen** (`PrompterScreen.tsx`, route `/prompter/[id]`): full-screen black, keep-awake, control bar that hides after 3 s, speed −/+ with live preview, restart, settings sheet over the live text, "All scripts / This script only", Lab frame counter in development builds.
- **New dependency:** `expo-linear-gradient` (edge fades and the past-text dimmer as static overlays).

### 2. Decisions
- No new ADRs. Assumptions A14–A18.

### 3. Tests
- Jest: 10 suites, 106 tests. New: WPM→px/s (2), scroll engine (7: ramp timing, steady speed, ramp-down, end, dragging, long-gap clamp, zero dt), blocks (7), line index (4), settings model (11) and repository (4) incl. clamping of corrupted values, settings hook (3) incl. the regression below.
- **Bug found by a test and fixed:** two quick settings changes (e.g. speed and text size) could lose one of the saves. Saves now keep one pending write per target.
- Maestro: `.maestro/prompter-play-pause-speed.yaml` (open, play, pause, change speed, open settings, close). Not run here (W12).

### 4. Device checks
- `docs/qa/stage-2-prompter.md` (W13): smoothness at 60 and 90/120 Hz with `dumpsys gfxinfo`, controls, pinch on a long script, mirror.

### 5. Known issues and risks
- **Nothing in this stage has run on a device or emulator.** Reanimated/RNGH behaviour (gesture composition, `transformOrigin`, `modify` on an object shared value each frame) is written against the current type definitions but unverified at runtime.
- Each frame writes a small object shared value; if the low-end Android shows dropped frames, the fallback is separate numeric shared values.
- Very long scripts render every block (no virtualisation). 10,000 words ≈ 60–80 blocks. If memory or first layout is slow on the low-end Android, the next step is rendering only blocks near the viewport, using the line index.
- Pinch commits on release: there may be a one-frame jump while the new font size lays out.
- Glass-rig users can't reach the screen (W10).

### 6. Questions for Delight
- None new.

## Stage 3a report: Permissions, recorder layout and recording flow

### 1. What was built
- **State machine** (`recording/machine.ts`): typed reducer, states `idle → permissions → ready → countdown → recording → stopping → review` plus `error`. Each transition is logged as a breadcrumb with state names only. Flip is allowed only in `ready`; Record needs the camera to be ready; scrolling starts only on the camera's own "recording started" event.
- **Permissions**: the camera adapter interface now has `permissions` (VisionCamera `cameraPermissionStatus`/`requestCameraPermission`, expo-camera `get/request…PermissionsAsync`). `PermissionGate` explains first, then shows what's missing with Open Settings after a refusal. Photo access waits for Save (3b).
- **Recorder** (`RecorderScreen.tsx`, route `/record/[id]`): camera view with the script as a sibling over it; front profile at the lens edge (top band in portrait, a column on the lens side in landscape); back profile as a bottom strip with a dimmer and a drag handle to move it to the top; all inside the safe area. Countdown with a haptic tick each second and Cancel; orientation lock while recording; elapsed time; remaining time from free space; low-storage, no-storage and low-battery warnings; auto-stop 2 s after the end (setting); flip disabled while recording; reading position kept across flips; errors with Retry.
- **Files (started early, used by 3a)**: takes are recorded into the cache, moved to `documents/recordings/<id>.mp4`, then the DB row is added. A launch-time sweep adopts playable orphans and removes unplayable leftovers. Basic review screen (expo-video playback, Re-record, Done).
- Editor's Record button is enabled.
- **API correction found while checking types:** expo-file-system `File.write()`/`move()` are now async in SDK 58; the existing synchronous call sites were switched to `writeSync`/`moveSync`.
- No new dependencies.

### 2. Decisions
- No new ADRs. Assumptions A19–A23.

### 3. Tests
- Jest: 15 suites, 149 tests (all pass). New: state machine (26, every transition including errors and ignored events), storage/battery budget and text-area layout (9), file moves and leftover clean-up incl. a failed DB insert being recovered on the next launch, and the recordings repository (7), recorder settings (1).
- Maestro: `.maestro/record-take.yaml` (permissions → countdown cancel → record → review → re-record). Not run here (W12).

### 4. Device checks
- `docs/qa/stage-3-recording.md` items 1–16 (W14).

### 5. Known issues and risks
- **Nothing has run on a device.** The camera code is written against the VisionCamera 5 / expo-camera 58 type definitions only.
- Lens side in landscape (A20) is unverified.
- The size limit passed to the recorder relies on each library finalising the file at the limit; checked in 3b's device list.

### 6. Questions for Delight
- W15 (mirroring and quality defaults); defaults applied meanwhile.

## Stage 3b report: Files, storage, interruptions and review

### 1. What was built
- **Review** (`ReviewPanel.tsx`): expo-video playback, Save to gallery (photo permission asked only here, new `Asset`/`Album` API, album named after the app), Share (system sheet, `video/mp4`), Delete with confirmation (gallery copies untouched), Re-record. After a confirmed save, offers to remove the app's copy with "Remember my choice".
- **Storage rules** (`takeActions.ts`): the app's copy is removed only if the gallery asset id is recorded *and* the asset still exists; the row is updated before the file is deleted, so a failure leaves a file the launch sweep re-adopts.
- **Recordings screen** (`/recordings`, and `/recordings?scriptId=` per script, linked from the editor as "N recordings"): every take with date, length, size and script (or "Script deleted"), total space used, select + bulk delete, and the storage/auto-stop settings. Detail route `/recording/[id]` reuses the review.
- **Interruptions:** app to background/call → stop and keep, message on the review; camera taken by another app → error with Retry (from 3a); storage running out → stop and keep, plus a recorder file-size limit.
- **Backups:** Android config plugin `plugins/withBackupRules.js` (exclude `recordings/`, keep the DB); iOS local module `modules/exclude-from-backup`.
- Duration is now written with the row when the take is finalised (removed a race with the review screen).
- No new npm dependencies. One local native module (Swift, iOS only).

### 2. Decisions
- No new ADRs. Assumptions A24–A28.

### 3. Tests
- Jest: 17 suites, 161 tests (all pass). New: gallery save (permission only on save, no double save, re-save after the gallery copy is gone, refusal/failure leave the row unchanged), app-copy removal (never before a confirmed save, not if the asset vanished), delete and bulk delete, sizes (10); Android backup rules (2).
- `expo config --type introspect` shows the manifest attributes; `expo-doctor` 20/20; autolinking finds the local module.
- Maestro: `.maestro/recordings-save-delete.yaml`. Not run here (W12).

### 4. Device checks
- `docs/qa/stage-3-recording.md` items 17–25 (W14), including the 10-minute recording.

### 5. Known issues and risks
- **Nothing has run on a device.** Gallery save on Android (album creation via `Album.create(name, [fileUri], false)`) and the iOS module are unverified until the first dev build (W2, W16).
- If the user deletes the take in the gallery app *after* removing the app's copy, the row stays with "Only in gallery" and no playable file. The Recordings list still shows it so they can delete it; we don't poll the gallery.
- ADR 0001's provisional choice (VisionCamera) still stands; the expo-camera adapter is kept until the Stage 0 spikes (W6) confirm, and must be removed before the first beta (Stage 4).

### 6. Questions for Delight
- None new (W15 still open).

## Stage 4 report: Internal beta

### 1. What was built
- **Builds:** new `beta` EAS profile (store-signed, channel `beta`, remote auto-incremented build numbers, LAB off) and a `beta` submit profile (Play internal track as a draft; TestFlight). Release notes `docs/release-notes/0.1.0.md` and tester guide `docs/tester-guide.md`.
- **Crash reporting** (still off until W18): an allowlist scrubber (`src/lib/crashScrub.ts`) used by both `beforeBreadcrumb` and `beforeSend`. It keeps only our own state-name breadcrumbs and route patterns, removes file URIs and paths from error messages, drops `extra` values that aren't short codes, numbers or booleans, and removes user, request, server name and the device's personal name. It also turns off user-interaction tracing and iOS accessibility identifiers. **Why this matters:** Sentry's default touch breadcrumbs include accessibility labels, and in the library those are script titles. Lab has a "Send Sentry test event" button for the field review.
- **Analytics:** all nine plan events are wired (`script_created`, `recorder_opened`, `prompt_only_opened`, `recording_started` with camera, `recording_completed` with duration bucket, `recording_failed` with code, `saved_to_gallery`, `app_copy_removed`, `shared`) into the no-op adapter (default: no tracking, W17).
- **Send feedback:** a mailto with the app version/build, device make and model, and OS version only. Hidden until an address is set (W19).
- **New dependency:** `expo-device` (device model name for the feedback email; iOS has no other source).

### 2. Decisions
- The camera library removal is prepared on branch `prep/remove-expo-camera` and not merged: the plan's Stage 0 spikes (W6) are meant to decide, and they haven't run. It must be merged (or the opposite done) before the first beta build (W21).

### 3. Tests
- Jest: 20 suites, 168 tests (all pass). New: scrubber (5, incl. a leak found by its own test: file names with spaces were only partly removed; scrubbing now runs to the closing quote or end of line), feedback email (2).

### 4. Device checks
- The tester guide doubles as the beta checklist. The Sentry field review needs W18.

### 5. Known issues and risks
- No source maps upload is configured for Sentry (needs an auth token as an EAS secret); stack traces will be minified until then. I'll add the Sentry Expo plugin when W18 is decided.
- I can't run `eas build`/`submit` here (no EAS login, and submit is yours by rule 13).

### 6. Questions for Delight
- W17–W21.
