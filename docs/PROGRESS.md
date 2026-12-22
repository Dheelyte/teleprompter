# Progress

_Last updated: 2026-12-21 (session 3)_

## Current stage

**Design refresh done** (branch `design-refresh`, merged locally to `main`; report at the end of this file; ADR 0005). Its device checks are W33–W35. **Back to where I stopped before it:** waiting for W32, Delight's re-test of the recording scroll and alert-card fixes. Any new Android build (preview or development) now includes both those fixes and the refresh.

**All stages (0–7) are done in code.** What remains needs Delight: accounts, device checks, decisions and the releases themselves (Waiting on Delight below). Fixing reported results comes before any new work.

Stages 0–7 are done and merged locally to `main` (see assumption A1). All device checks are waiting on Delight. Voice mode is built and hidden behind its flags until the go/no-go (W22).

## Done / in progress

| Stage                      | State                                                            |
| -------------------------- | ---------------------------------------------------------------- |
| 0. Setup and device spikes | Done (code); device spikes pending (`docs/qa/stage-0-spikes.md`) |
| 1. Scripts                 | Done; device checks pending (`docs/qa/stage-1-scripts.md`)       |
| 2. Prompter engine         | Done; device checks pending (`docs/qa/stage-2-prompter.md`)      |
| 3. Recording and review    | Done (3a + 3b); device checks pending (`docs/qa/stage-3-recording.md`) |
| 4. Internal beta           | Done (code); builds and uploads waiting on W2–W4, W7, W20         |
| 5. Voice-paced scrolling   | Done (code, flags off); go/no-go and real-speaker timelines pending (W22, W23) |
| 6. Polish                  | Done; brand assets (W25) and device checks (W27) pending           |
| 7. Release                 | Done (prepared); measurements, store forms and releases are Delight's (W28–W31) |
| Design refresh             | Done (code); device checks, screenshots and frame numbers pending (W33–W35) |

## Waiting on Delight

| #   | Item                                                                 | From                  | Notes                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | GitHub repository                                                    | Stage 0               | No remote and no `gh` CLI on this machine. Work is merged locally to `main`; once a repo exists, add the remote and push `main` and the stage branches yourself (rule 13 keeps pushes to `main` with you). CI is in `.github/workflows/ci.yml`.                      |
| W2  | Expo/EAS account; run `eas init` and the first development build     | Stage 0               | **Done 2026-12-21:** account `dheelyte`, project linked (`extra.eas.projectId` set), Android keystore on EAS. The first development build from this machine is W35. |
| W3  | Apple Developer Program membership | Stage 0 | **2026-12-21: Delight doesn't want to pay for it for now.** Meanwhile iOS testing needs a Mac + Xcode + a free Apple ID (7-day installs), or testing happens on Android first. The paid membership is still required for TestFlight and the App Store, so the iOS beta (W20) and iOS release wait on it. |
| W4  | Google Play Console account                                          | Stage 0               | Needed by Stage 4.                                                                                                                                                                                                                                                   |
| W5  | Test phones: iPhone, low-end Android (2–3 GB RAM), mid-range Samsung | Stage 0               | Tell me the models and OS versions.                                                                                                                                                                                                                                  |
| W6  | **Run the Stage 0 device spikes**                                    | Stage 0               | `docs/qa/stage-0-spikes.md`. ADR 0001 stays provisional until then; ADR 0002 waits on Spike D.                                                                                                                                                                       |
| W7  | **Decision:** app name (bundle/package ID **decided 2026-12-21: `com.primerly.teleprompter`**, used for both iOS and Android) | Stage 0 | Name still the placeholder `Teleprompter`. The ID can't change after the first store upload. |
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
| W22 | **Voice go/no-go** on every test phone, plus the Option A check while recording (ADR 0003) | Stage 5 | `docs/qa/stage-5-voice.md`. Flags stay off until you decide. |
| W23 | **Real readings for the replay harness**: Lab → Voice timeline, several speakers incl. Nigerian English | Stage 5 | Send the exported JSON files; I add them to `__fixtures__` and tune. |
| W24 | **Decisions (Stage 5):** on-device only or allow cloud recognition with disclosure; voice languages at launch; a **legal check on patents** covering voice-tracked teleprompters before any public release | Stage 5 | Defaults: on-device only, English, flags off. |
| W25 | **Decision: app name** (logo and app icon **done 2026-12-22**: Delight's icon set is in `assets/`, with the splash on both platforms via `expo-splash-screen`. The rest of the visual identity was decided 2026-12-21, ADR 0005) | Stage 6 | The icon preview file is named "Cue". If that's the name, tell me and I'll set it (app name, permission texts, gallery album). The name is still `Teleprompter` until then. |
| W26 | **Privacy policy URL** (`expo.extra.privacyPolicyUrl`): I'll draft the policy in Stage 7; you review and host it | Stage 6 | The Settings link is hidden while empty. |
| W27 | **Run the Stage 6 checks**: VoiceOver/TalkBack on every screen, large text, dark mode, RTL scripts | Stage 6 | `docs/qa/stage-6-accessibility.md`. |
| W28 | **EAS Update setup** after `eas init` (W2): run `eas update:configure` to add the updates URL (blocked for me by the deny rules, and it needs a login). The runtime policy (`fingerprint`) is already set | Stage 7 | `docs/release/release-process.md`. |
| W29 | **Measure the budgets**: cold start on the low-end Android, download sizes, memory over 20 record/review cycles | Stage 7 | `docs/release/budgets.md`; record sizes with `scripts/size-report.js`. |
| W30 | **Review and submit the store forms**: App Store privacy labels, Play Data Safety, age ratings; **review and host the privacy policy** (then fill W26). Open question: whether the EAS Update client ID must be declared | Stage 7 | `docs/release/store-privacy.md`, `privacy-policy-draft.md`, `age-rating-and-screenshots.md`. |
| W31 | **Decision: business model and paid features** (before Stage 7) | Stage 7 | Default: everything free. |
| W32 | **Re-test recording scroll and the alert card** on a new Android preview build (`npx eas-cli build --profile preview --platform android`), and tell me which card wouldn't go away and what it said | 2026-12-21 | Fixes on `main`. |
| W33 | **Run the design-refresh device checks**: smoothness on the low-end Android (masked fade vs gradient band, with the Lab frame counter), recorder outdoors with both cameras, the glyph string on a real phone, large text | Design refresh | `docs/qa/design-refresh.md`. Use the development build (W35). |
| W34 | **Before/after screenshots** (360×640 and a large emulator, both themes, recorder front/back/recording) | Design refresh | No emulator here. `docs/design/README.md` explains how; `.maestro/screenshots.yaml` takes the "after" set. |
| W35 | **Install the new development build** (Android) | Design refresh | https://expo.dev/accounts/dheelyte/projects/teleprompter/builds/d961534e-1cb3-4a5b-946b-8eed9ad70bca (**finished 2026-12-22**; APK: https://expo.dev/artifacts/eas/SZOXu7MhtSX6r7c0ZK_dvLkdUsj5WjL8RDcR-Ix-xnM.apk). It's a dev client: run `npx expo start` and open the project from it. |
| W36 | **Decision: reading font for Yoruba, Igbo and Hausa scripts** | Design refresh | Atkinson Hyperlegible Next lacks the dot-below letters (ẹ ọ ṣ ị ụ) and the hooked letters, so those scripts are drawn in the system font (never mixed). Option: add Andika or Noto Sans (both OFL) for user text. ADR 0005. |
| W37 | **Smoke test the first build with R8 enabled** | App size (ADR 0006) | Open every screen, record a take, play it, save it to the gallery, share it, and try voice scrolling. R8 can strip classes that only fail at runtime. Report any crash with what you tapped. |
| W38 | ~~Decision: floating prompter on iPhone~~ **Decided 2026-12-22: build it** (Picture in Picture, ADR 0007). | Floating prompter | Built. To test it on an iPhone you need the Apple Developer membership or a Mac with Xcode (W3). |
| W39 | **Device checks: floating prompter** | Floating prompter | `docs/qa/overlay.md`: permission, use over a camera app, closing and speed, languages, a 10-minute session. Maestro: `.maestro/overlay-permission.yaml` (Android only; on iOS run Maestro with `--exclude-tags android`). |
| W21 | **Camera library final pick** from the Stage 0 spikes (W6) | Stage 4 | expo-camera was removed in Stage 4 as the plan requires before the first beta (VisionCamera, ADR 0001). To run the Stage 0 spikes with both libraries, build the `spikes-both-cameras` git tag. If the spikes favour expo-camera, I'll swap the adapter back. |
| W12 | Run the Maestro flows (`maestro test .maestro`) on an emulator or USB Android | Stage 1 | No emulator here. Updated for the design refresh (tabs, New script sheet, testIDs instead of visible text; the sample script now comes through onboarding). 8 flows: onboarding, scripts (kill mid-edit, delete+undo, delete+restore), prompter (play/pause/speed, modes), recording (record-take, save+delete). Install a preview or dev build, then `maestro test .maestro`. Recording flows need a camera (the emulator’s virtual camera works). |

## Decisions

- [ADR 0001: Camera library](decisions/0001-camera-library.md): VisionCamera 5, **provisional** until device results.
- [ADR 0004: Remote feature flags](decisions/0004-remote-feature-flags.md): proposed; small static JSON, applied on next launch.
- [ADR 0005: Visual design](decisions/0005-visual-design.md): accepted (Delight's brief); logo, icon and name still open.

## Assumptions you can overturn

- **A1. No GitHub remote:** each stage still gets its own branch and an end-of-stage report; I run CI's exact steps locally (typecheck, lint, format check, tests) and then merge with `--no-ff` into local `main`. The report that would be the PR description is in this file. Nothing has been pushed anywhere.
- **A2. The scaffold's initial commit** (`Initial commit` from `create-expo-app`) is kept as the root of `main` history.
- **A3. Lab on/off** is controlled by `EXPO_PUBLIC_LAB` (set to `1` only in the `development` EAS profile). Production bundles never `require` the Lab code.
- **A4. Expo Router routes** live in `app/` at the root, as in the plan's folder structure (the SDK 58 template suggests `src/app/`; both work).
- **A5. Sentry** is pinned to the SDK-bundled `~8.28.1` and is only `require`d when `EXPO_PUBLIC_SENTRY_DSN` is set. Its config plugin (source-map upload) is added when the DSN and org arrive (Stage 4).
- **A6.** Android `blockedPermissions` strips location and overlay permissions that libraries might pull in.
- **A7 (superseded by the design refresh). "Paste"** in the library means "Paste as new script" (reads the clipboard, adds `expo-clipboard`). In the editor, Paste and Import replace the text after a confirmation. Normal paste inside the text field also works.
- **A8. Library sort** is by last opened, falling back to created time for scripts never opened. Creating a script counts as opening it.
- **A9. Search folding** also maps letters that don't decompose (Hausa ɓ ɗ ƙ ƴ, ŋ, ø, ß …) to plain Latin, so people without those keys can still find scripts.
- **A10. Word count** uses `Intl.Segmenter` when the JS engine has it; otherwise whitespace tokens plus CJK characters ÷ 1.5. Hermes support for `Intl.Segmenter` is unverified; either path gives a sensible count.
- **A11. "Export all"** produces one human-readable `.txt` (`===== Title =====` blocks) via the share sheet, so users can save it to Drive, email or WhatsApp.
- **A12. Purge** of scripts deleted more than 30 days ago runs at each app launch.
- **A13. Recording button** in the editor was disabled until Stage 3; it is now enabled (disabled only when the script is empty).
- **A14 (superseded by the design refresh: sliders, with fine −/+ for speed only). Steppers, not sliders**, for prompter settings: no extra native dependency, precise, and fully accessible (adjustable role). Easy to swap later.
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
- **A29. Voice mode audio is Option A** (system recogniser next to the camera, on-device only), per ADR 0003, until the device results say otherwise.
- **A30. Voice in the recorder** offers Auto and Voice only (no Manual: the recorder has no drag-to-scroll). A saved "Manual" means Auto there.
- **A31. Voice fallback** switches to Auto for the rest of that screen visit and keeps the saved choice, so Voice is tried again next time. Mid-recording, Auto scrolling takes over from the current position; the take continues.
- **A32. Voice locale:** the device's own English variant if its on-device model is installed (e.g. en-NG), else en-US, en-GB or any English. Without an on-device English model, Voice explains how to download one and falls back to Auto. We never fall back to cloud recognition.
- **A33. Matcher fixtures are synthetic** until real readings arrive (W23); they are labelled `"synthetic": true` and their ground truth comes from how they were generated.
- **A34. Onboarding** shows once (stored in the `app` settings key); "Show the introduction again" is in Settings. Existing beta testers will see it once after updating.
- **A35. Settings screen** holds reading/layout defaults per profile, recording options, analytics opt-out and About. The storage and auto-stop options moved there from the Recordings screen (A26 superseded).
- **A36 (changed by the design brief, section 8: the switch is now an opt-in that defaults to off, and everyone, including people who never touched it, starts opted out). Analytics opt-out** is stored and applied at launch even though no vendor is chosen (W17), so the switch already works when one is added.
- **A37. Android package** uses the same ID as iOS (`com.primerly.teleprompter`); Delight gave one ID.
- **A38. Android first:** with no Apple membership (W3), device testing and the first beta start on Android (no paid account needed to build and install APKs). iOS is tested only when a Mac is available.
- **A39. Font fallback is per text element:** if the brand font can't draw every character of a title, card preview, editor text or script, that element uses the system font as a whole. The prompter decides once per script (ADR 0005).
- **A40. Empty new scripts:** a script is discarded when you leave the editor only if its title and text are blank (spaces and line breaks count as blank) and it has no recordings. It is deleted outright, not sent to Recently deleted.
- **A41. Recordings tab summary** counts only takes whose file is still in the app ("5 recordings use 1.2 GB"); gallery-only takes are listed but don't count towards the space used.
- **A42. Review screen** follows the recorder and is always dark there. Opened from the Recordings tab, it follows the system theme.
- **A43. Recorder speed pill** shows in Auto mode while ready and while recording. During a take it changes the speed but doesn't open the Display sheet, which is closed while recording.
- **A44. "Add the sample script"** is no longer a library button. The sample comes from onboarding ("Try the sample script", which can be replayed from Settings).
- **A45. "Done" in the review screen** is the ✕ in its header (label "Done"), so the four actions the brief lists stay at the bottom.
- **A46. "Reset all settings"** (Settings, at the bottom, after a confirmation) resets reading, all layouts, recorder options and per-script overrides, and turns usage statistics off. It keeps scripts, recordings, onboarding state and the flags cache. It runs in one transaction.
- **A47. Tab headers** show the large title on the same row as the ⋯ and don't collapse (Delight, 2026-12-22).
- **A48. App size, no rewrite:** Delight asked for a Swift/Kotlin rewrite because of app size. I recommended fixing the Android packaging instead (ADR 0006): ARM-only builds, R8, compressed libraries in the preview APK. Delight can overturn this.
- **A49. Floating prompter (Android):** opened from the editor's ⋯ menu ("Show over other apps"). It uses the front-camera layout and the script's overrides. A speed change made in it is saved when it closes, to the script's own speed if it has one, otherwise to the shared speed. No foreground service, and no voice scrolling in the overlay (ADR 0007). A6 is changed: `SYSTEM_ALERT_WINDOW` is no longer blocked.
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

## Stage 4 follow-up: camera library removed

The plan says to remove the unused camera library before the first beta "using whatever evidence exists by then". Leaving it on an unmerged branch risked a beta shipping both, so I merged the removal of expo-camera (VisionCamera stays, ADR 0001). The commit before it is tagged `spikes-both-cameras`, so the Stage 0 spikes can still compare both libraries (W21).

## Stage 5 report: Voice-paced scrolling (behind the flags)

### 1. What was built
- **5a. Audio design:** ADR `0003-voice-audio`: Option A (system recogniser alongside the camera, on-device only), with effort, size, licence and older-OS comparisons against Option B. Option B is not built (plan: only if the device results show A failing while recording). The two flags (`voicePromptOnly`, `voiceRecording`) were already separate.
- **Speech adapter** (`voice/speech/`): `expo-speech-recognition` with `requiresOnDeviceRecognition`, continuous interim results, contextual strings from the script, and an iOS audio session shared with the camera (`playAndRecord` + `mixWithOthers`, `videoRecording` mode while recording). A session manager restarts the recogniser on silence or time limits (numbered sessions) and ends voice mode on errors a restart can't fix (permission, language, busy microphone, repeated errors).
- **5b. Matcher** (`voice/matcher.ts`, `voice/normalize.ts`): plain TypeScript.
  - Normalisation, the same on both sides: lowercase, NFKD without accents, punctuation stripped, contractions expanded, numbers as digits whether written or spoken ("2026" = "twenty twenty six" = "two thousand and twenty six"), and a short homophone table.
  - Tokens keep their display word index, consistent with the prompter's line index (new `splitWords`, same segmenter as `countWords`).
  - Search: the newest partial's last 3–6 tokens are aligned (Levenshtein ratio + phonetic key, gap costs) against positions in a window 5 back / 40 ahead, with a distance penalty. If nothing matches, a wider window is searched with a stricter threshold, for skips and re-reads.
  - Advance only above the threshold; position held during ad-libs, with `lost` after 4 s ("Listening…"), and `silent` holds still. Every threshold is a named constant.
- **Replay harness** (`voice/replay.ts`) with five synthetic fixtures (steady reading, restarts every 12 words, misrecognitions and spoken numbers, a 16-word ad-lib, a 35-word skip). **Lab → Voice timeline** records real readings and exports them in the same format (W23).
- **Scroll engine follow mode:** a critically damped spring on the UI thread (~99% settled in 600 ms, no overshoot, stable at 30–120 Hz). Only the target offset crosses from JS. A drag in voice mode re-syncs the matcher.
- **5c. Interface:** Manual / Auto / Voice toggle in prompt-only mode (Auto / Voice in the recorder); "Following your voice" / "Listening…" badge, which re-renders on its own and never re-renders the text; fallback to Auto with a clear message for each failure, never blocking recording; `voice_session_ended` analytics with the duration bucket and the lost-tracking count only, never transcripts. Lab → Flags turns the flags on for testing.
- **Found and fixed on the way:** `initFlags` was never called at launch, so cached remote flags would never have applied. Flags now load from a file cache at startup (URL from `EXPO_PUBLIC_FLAGS_URL`, W9). `scrollMode` existed in settings since Stage 2 but no screen used it.
- No new dependencies.

### 2. Decisions
- ADR 0003 (provisional). **Disagreement with the plan:** it asks for a preliminary ADR `0002-voice-audio` after the Stage 0 results and an ADR `0003-voice-audio` in Stage 5, both on the same subject. I wrote only 0003 and will update it when the results arrive, to avoid two ADRs that could disagree. Number 0002 stays unused.
- Assumptions A29–A33.

### 3. Tests
- Jest: 23 suites, 250 tests (all pass). Voice: 77 (normaliser 13; matcher 44 covering skipped words, repeated phrases, re-reading, ad-libs, numbers, homophones, contractions, accents, restarts, partial revisions, very short and 10,000-word scripts; replay 8, including ≥90% accuracy on every fixture and recovery after the ad-lib; session manager 8; locale choice 3; timeline recorder 1). Follow mode: 5 engine tests.
- Tests caught two real bugs: "nineteen oh five" folded to 190005, and the follow spring settled too slowly at real frame rates. Both are fixed.
- Coverage of the voice logic: 98% statements.
- Maestro: `.maestro/prompter-modes.yaml` (Manual hides the speed controls; Voice hidden while its flag is off). Not run here (W12).

### 4. Device checks
- `docs/qa/stage-5-voice.md`: go/no-go criteria (W22), real-speaker timelines (W23), and the Option A check while recording.

### 5. Known issues and risks
- **Accuracy on real speech is unmeasured.** The fixtures are synthetic. Thresholds will need tuning on real timelines, especially for Nigerian English accents and recogniser behaviour on each phone.
- Android phones below API 31 have no on-device recogniser API, so Voice falls back there (ADR 0003).
- Many Android phones may not let the camera and the recogniser share the microphone. If so, Voice ships in prompt-only mode first (flag `voiceRecording` stays off).
- iOS recogniser sessions have time limits; restarts may lose a word or two at each boundary. The matcher tolerates this, but it's unverified on devices.

### 6. Questions for Delight
- W22–W24.

## Stage 6 report: Polish

### 1. What was built
- **Onboarding** (`/onboarding`): three skippable screens: what the app does, the two recording tips (front: look near the lens; back: the script is for whoever holds the phone), and privacy. It ends with "Try the sample script" or "Start writing". Shown once.
- **Settings** (`/settings`): reading and layout defaults for Prompt only / Front / Back, using the same controls as the live sheet (`SettingsFields` extracted from `SettingsSheet`); starting camera, quality, fps, mirroring of saved video, stop at the end, what to do after a gallery save; the analytics opt-out; About (version, privacy policy link, support email, open-source licences generated by `scripts/gen-licenses.js`, all 38 runtime packages MIT; replay the introduction).
- **Polish:** haptics on record start/stop, gallery save and mode change; empty states were already in place (library, search, deleted, recordings); dark mode checked by an automated WCAG AA test over every themed text pair in both themes.
- **The contrast test found a real failure:** the voice "Listening…" badge was 4.0:1 (white on amber). Now 5.6:1.
- **Wording review:** consistent terms ("recording", not "take"), British spelling, curly apostrophes, a corrected low-battery warning, a microphone-busy message that no longer mentions recording in prompt-only mode, and the obsolete "Recording arrives later" string removed.
- **RTL:** each paragraph block sets its own writing direction (Stage 2); device steps added to the checklist.
- Maestro flows now skip onboarding after `clearState`; new `.maestro/onboarding.yaml`.
- No new dependencies.

### 2. Decisions
- Assumptions A34–A36.
- **Visual design** is waiting on the brand (W25).

### 3. Tests
- Jest: 24 suites, 280 tests (all pass). New: WCAG contrast (29), app prefs model (1).

### 4. Device checks
- `docs/qa/stage-6-accessibility.md` (W27).

### 5. Known issues and risks
- The Settings screen writes each change immediately (a few small writes). That's fine for a settings screen, but it is not debounced like the live sheet.
- The licences screen lists direct runtime dependencies with their licence names, not full licence texts or transitive packages. A full notice file can be generated at release time if the stores or legal review require it.

### 6. Questions for Delight
- W25–W27.

## Stage 7 report: Release (prepared)

### 1. What was built
- **EAS Update:** `expo-updates` added; runtime version policy **`fingerprint`**, so an update can only reach binaries with identical native code. Updates are checked on launch and applied on the next launch, never mid-session. The updates URL needs `eas update:configure` after `eas init` (W28).
- **Budgets:** `docs/release/budgets.md`, with step-by-step measurement of cold start (`am start -W`, median of 10), download size (`bundletool get-size`, App Store Connect) and memory over 20 record/review cycles (Android Studio). `scripts/size-report.js` logs sizes to `docs/release/sizes.csv` and flags growth over 2 MB.
- **Store drafts:** privacy labels and Data Safety from an audit of every network path (`docs/release/store-privacy.md`); privacy policy draft; age-rating answers (4+ / Everyone) and an 8-screen screenshot plan.
- **Release process:** channels, versioning, Play staged rollout 5→20→50→100%, App Store phased release, a 99.8% crash-free gate at each step (`docs/release/release-process.md`).
- **Runbook:** halting rollouts, hotfix paths (JS update vs store build), EAS Update rollback (republish / roll back to embedded), Sentry triage table (`docs/runbook.md`).
- **New dependency:** `expo-updates` (required for EAS Update and its runtime-version policy).

### 2. Decisions
- Fingerprint runtime policy rather than `appVersion`: it's automatic, so a forgotten version bump can't ship an incompatible update.

### 3. Tests
- Jest: 25 suites, 283 tests (all pass). New: size report (3). `expo-doctor` 20/20 with `expo-updates`.

### 4. Device checks
- W29 (budgets). The beta itself (W20) exercises the update channel once W28 is done.

### 5. Known issues and risks
- **Open privacy question:** whether the EAS Update `EAS-Client-ID` (random, per install) needs declaring as a Device ID on the App Store label and Play Data Safety. The draft covers both answers. It must be confirmed against Expo's documentation at submission time.
- The bundle identifier and package are now final (`com.primerly.teleprompter`); the app name is still a placeholder (W7).
- No production build has been made from this machine (no EAS login), so the native build of the whole app (including `modules/exclude-from-backup` and every config plugin) is unverified until W2.

### 6. Questions for Delight
- W28–W31, plus the earlier open items.

## Device results from Delight, 2026-12-21 (Android preview build): fixed

| Report | Cause | Fix |
|---|---|---|
| Script doesn't scroll while recording; it keeps jumping back to the top ("glitching") | The recorder re-renders every 500 ms for its timer. `usePrompterEngine` returned a new object each render, which re-ran PrompterView's re-anchor effect: every 500 ms the text snapped back to the start of the line on the reading line, so at reading speed it never got past the first line. Prompt-only mode doesn't re-render periodically, so it was fine there. | Engine object is memoised; PrompterView re-anchors only when the layout string actually changes; `onIndex` is read through a ref; the timer is its own component, so the recorder no longer re-renders twice a second. |
| An alert card can't be removed and doesn't go away | The snackbar restarted its 6 s timer whenever `onDismiss` changed identity; the recorder passed an inline one and re-rendered every 500 ms, so it never expired. The red storage/battery warning card had no close button at all. | The snackbar timer no longer depends on `onDismiss`; every snackbar and the recorder warning card now have a close (✕) button (48 dp). |

Regression tests: `engineIdentity.test.tsx` and `Snackbar.test.tsx`, both confirmed to fail on the old code. Needs a new preview build to re-check on the phone (W32).

**Open question:** which card was it? If it was the red card saying storage or battery is low when the phone has plenty of space or charge, that's a separate bug in the reading on Android, and I need the card's exact wording.

## Design refresh report

This would be the PR description. Branch `design-refresh`, merged locally with `--no-ff` after typecheck, lint, format check and tests (assumption A1).

### 1. What was built

- **Tokens and theme:**
  - Palette and semantic tokens per the brief, in both themes (`src/ui/tokens.ts`).
  - `ThemeProvider` follows the system. `ForceDark` covers the recorder and prompt-only. `SchemeProvider` is used by the gallery.
  - The navigation theme matches, with no white bars. Status bar icons follow the theme.
- **Type:**
  - Atkinson Hyperlegible Next and Barlow Condensed are embedded with the `expo-font` plugin (418 KB) and listed on the licences screen.
  - Coverage is computed at build time from the font files, with content-aware fallback to the system font (ADR 0005).
- **Components** (`src/ui`): AppText, Icon, PressableScale, Button (4 variants), IconButton (plain and camera), sliding Segmented, Switch, Slider/SliderRow, SettingsGroup/Row, ScriptCard, SearchField, Chip, BottomSheet, ActionList, TabBar, Fab, Snackbar with Undo, EmptyState, large titles that collapse into the header.
- **Screens:**
  - Bottom tabs: Scripts, Recordings, Settings.
  - **Scripts:**
    - Cards lead with the opening line, then the title, then details and a recordings count.
    - A ⋯ menu holds Recently deleted and Export all scripts.
    - A floating New script button opens a sheet: Blank script, Paste from clipboard, Import a text file.
    - Swiping reveals Duplicate and Delete. The empty state reads "Write or paste your first script".
  - **Editor:**
    - The header has ‹, a "Saved ✓" that fades in, and ⋯ (or Done while typing).
    - Barlow title with "Untitled script" placeholder, details, and a recordings chip.
    - The bottom bar has Prompt only and Record, and is hidden while the keyboard is open.
  - **Settings:**
    - Groups in this order: Reading, Layout, Recording, Storage, Privacy, About.
    - Layout has a one-line description per layout and a live preview, and shows only the controls that apply.
  - **Recordings:**
    - A storage summary with "Free up space" (multi-select).
    - Rows show a camera tile, the script title, length, size, date and gallery status.
    - The per-script list opens from the editor chip.
  - **Review:** the video sits in a 22-radius frame, with Save to gallery, Share, Record again and Delete.
  - **Prompt-only:**
    - True black with Script white text, the new reading line and fades.
    - Camera-style buttons, a speed pill and a tungsten play button. Controls still hide after 3 s.
  - **Recorder:**
    - Scrims, 48 dp camera buttons, `camera-reverse-outline` for flip, a speed pill above record, and a countdown chip ("3 s" with a timer icon).
    - The countdown uses large Barlow numbers that shrink in with a haptic each.
    - While recording: an on-air red line with a glow, a pulsing-dot timer pill, and the record button morphing into a rounded square.
    - The text area fades out over its last 15% (masked fade, with a Lab toggle for the gradient band).
    - The back camera gets a lighter dimmer and a text shadow. The Display sheet is ≤ 55% tall and starts with Speed and Text size.
  - Onboarding, Recently deleted, licences and the permission screen are rebuilt from the same parts.
- **UX fixes (brief section 5):**
  - Empty new scripts are discarded when you leave the editor.
  - The recorder has a speed pill, and the Display sheet is reordered.
  - Settings are separated into groups; switches replace On/Off segments.
  - Tabs replace header buttons, and the brief's wording changes are applied.
- **Section 8:** "Share anonymous usage statistics" now defaults to **off** for everyone (`analyticsOptIn`).
- **Lab:** a UI gallery (every component, both themes, 100%/200% text, the glyph string in every style) and the fade toggle.
- **Splash:** Android splash and window background are Studio indigo (`plugins/withSplashBackground.js`).

### 2. Decisions

ADR 0005. Things worth your attention:

- **Three dependencies, not two.** `@react-native-masked-view/masked-view` (the brief's fade), `@expo/vector-icons` and `expo-font` (made direct).
  - Ionicons is not in SDK 58's `expo` package, so using it needs `@expo/vector-icons`.
  - expo-doctor requires `expo-font` as its peer. It was already installed through `expo` and is the plugin that embeds the fonts.
  - `expo-linear-gradient` was already there. No blur library.
- **Glyph coverage.** Atkinson misses the dot-below and hooked letters, and Barlow misses Ṣ, Ṅ, Ǹ and the hooked letters. Text containing them uses the system font, a whole element at a time (W36 has the Andika/Noto option).
- **Red on Lifted indigo:** in dark mode it measures 3.75:1, so red is used there only for icons. Swipe-to-delete sits on `surface`.
- **Thumbnails:** camera-icon tiles, because expo-video thumbnails need `expo-image`, which isn't installed.
- **iOS splash** stays default until the icon exists (W25).

### 3. Tests

- 30 suites, 303 tests, all passing. typecheck, lint (zero warnings) and the format check are clean, and expo-doctor passes 20/20.
- New tests:
  - Contrast for every token pair in both themes, plus camera overlays.
  - Font coverage: the JSON must match the font files, plus the fallback rules.
  - Script details wording ("82 words, about 35 seconds", "Empty script").
  - `approxReadTime`.
  - Empty-script discard (spaces and line breaks count as blank; scripts with recordings are kept).
  - The analytics default being off, and old opt-out values being ignored.
  - Layout controls per profile.
- The Jest mocks for Reanimated and Worklets are custom (`test/`), because the official 4.7 mock crashes under jest-expo.
- **Maestro:** all 8 flows are updated (tabs, New script sheet, testIDs, and the sample script via onboarding). There is a new `screenshots.yaml`, excluded from the normal run. They have not been run here (no emulator, W12).

### 4. Device checks

None run (no emulator or phone here). Waiting: W33 (`docs/qa/design-refresh.md`), W34 (screenshots), W35 (development build).

**Frame budget:** before and after numbers can't be measured here. W33 #1 lists exactly what to measure, for both the masked fade and the gradient band.

### 5. Known issues and risks

- **App size grows by about 1 MB:**
  - JS bundle: 6,878,187 → 7,041,595 B.
  - Bundled assets: 22,750 → 412,474 B (Ionicons font).
  - Embedded fonts: +418,168 B.
  - masked-view native: not measured.
- **Masked fade over live video** is the main performance risk on the low-end Android. The band fallback is one toggle away.
- **Screenshots:** the before/after screenshots aren't in the PR, because there's no emulator here (W34).
- **iOS:** no iOS run at all (W3). The fonts are registered by file. Family names were checked from the font files (nameID 16), not on a device.
- **Theme:** the system theme is read through `useColorScheme`. Expo warns that `userInterfaceStyle` on Android wants `expo-system-ui` for the native side. It isn't installed, so the JS theme switches but the Android window background stays Studio indigo in light mode. This shows only during launch.

### 6. Questions for Delight

- W36: should the reading font cover Yoruba, Igbo and Hausa (Andika or Noto Sans), or is the system font fallback fine for those scripts?
- Is the third dependency (`@expo/vector-icons` for Ionicons) acceptable? The alternative is drawing the ~40 icons as our own SVGs, which needs `react-native-svg`: also a dependency, and more work.

### Development build

Started 2026-12-21 from branch `design-refresh` (commit after `5e4b79a`): `npx eas-cli build --profile development --platform android` (an APK, Lab on, remote keystore). Logs and download: https://expo.dev/accounts/dheelyte/projects/teleprompter/builds/d961534e-1cb3-4a5b-946b-8eed9ad70bca

**Finished successfully 2026-12-22.** APK: https://expo.dev/artifacts/eas/SZOXu7MhtSX6r7c0ZK_dvLkdUsj5WjL8RDcR-Ix-xnM.apk

It's a development client, so it needs `npx expo start` on the same network to load the JS. For a standalone phone build that includes the refresh and the W32 fixes, run `npx eas-cli build --profile preview --platform android`.

## 2026-12-22: logo, tab headers, reset all settings

- **Logo and icons:** Delight's icon set, with the splash via `expo-splash-screen` (an SDK module, added to show the logo on the launch screen). I checked the files: the logo sits inside Android's adaptive-icon safe zone, and the monochrome icon is a white silhouette. I also confirmed the generated Android resources with a local prebuild.
- **Tab headers:** "Scripts", "Recordings" and "Settings" are on the same row as the ⋯ (A47).
- **Reset all settings:** a button at the bottom of Settings, behind a confirmation (A46). Tested in the settings repository tests.
- **Build:** `npx eas-cli build --profile preview --platform android` **finished 2026-12-22**. APK: https://expo.dev/artifacts/eas/oyriQXjhLpRn_oBhIdQqi3927P2gwg6s4-l2qnAHbT4.apk (logs: https://expo.dev/accounts/dheelyte/projects/teleprompter/builds/74a69b41-3819-49fc-9902-866b8fc076a8). It's standalone, and also covers the W32 re-test and the W33 checks that don't need the Lab.

## 2026-12-22: Android app size (ADR 0006)

The preview APK was 140 MB, and 68 MB of that was emulator-only x86 code. The rest was mainly uncompressed native libraries. Preview, beta and production now build ARM only, with R8 and resource shrinking, and the preview APK compresses its libraries. Development builds keep x86 for emulators. I checked the generated Gradle settings with a local prebuild. No rewrite (A48). The first R8 build needs a smoke test (W37).

- **Build:** preview build 8e909eac **finished 2026-12-22**. The APK is **32 MB, down from 140 MB**. APK: https://expo.dev/artifacts/eas/-6YL3ONL2GatW-zwgHOhRaWN1Wv0u837PUCCJIi_wpE.apk (logs: https://expo.dev/accounts/dheelyte/projects/teleprompter/builds/8e909eac-6ce1-4502-a525-a190dc6c21ba). Inside: arm64 libraries 10.3 MB, 32-bit ARM libraries 9.0 MB, JS bundle 5.8 MB, dex 4.8 MB. The R8 smoke test (W37) is still to do on a phone.

## 2026-12-22: floating prompter over other apps (ADR 0007)

Delight asked for it, so it moves out of "not in v1".
- **Android:** a local Kotlin module (`modules/prompt-overlay`, no new dependency) draws a draggable, resizable panel over other apps. It has play/pause, − and +, close, tap-to-play and hand scrolling. The script scrolls on the main thread's Choreographer.
- **Where:** the editor's ⋯ menu → Show over other apps. It asks for "Display over other apps" first, then opens by itself when the user comes back.
- **Tests:** unit tests for the options and the speed saving, plus a Maestro flow for the permission prompt. I checked autolinking and the merged manifest with a local prebuild.
- **Not checked:** the Kotlin compiles only on EAS (this machine has no Android SDK), and nothing has run on a device (W39).
- **iPhone:** built as a Picture-in-Picture window (W38 decided: build it). See the next section.
- **Build:** preview build c43ef065 **finished 2026-12-22**, so the Kotlin module compiles. APK: https://expo.dev/artifacts/eas/6rjaN2INNuar9Fi2ycTtCjor36TTfFkPjbp3ah8XV6c.apk (logs: https://expo.dev/accounts/dheelyte/projects/teleprompter/builds/c43ef065-4751-451b-886b-00d34de4d5e9). It covers W32, W37 and W39.

## 2026-12-22: floating prompter on iPhone (Picture in Picture)

Delight: "Build it for iPhone too". `modules/prompt-overlay/ios`:
- The script is drawn into video frames and shown in a Picture-in-Picture window.
- The window's buttons: ▶/⏸, and skip, which jumps by seconds of reading.
- Adds the `audio` background mode, which PiP needs. This carries an App Review risk (ADR 0007).
- The JS side shows a message if the window doesn't open.
- I compile-checked it with an EAS iOS simulator build. Nothing has run on an iPhone (W39; needs W3).
- **Build:** iOS simulator build ab13fa29 **finished 2026-12-22**, so the Swift compiles. Simulator app: https://expo.dev/artifacts/eas/P33PrzOgTrnKv3qeVrOcA2bMOudM355naUpgw3j64l8.tar.gz (logs: https://expo.dev/accounts/dheelyte/projects/teleprompter/builds/ab13fa29-5bb6-44eb-af91-ef6f26cae351).
