# Progress

_Last updated: 2026-12-21 (session 1)_

## Current stage

**Stage 1: Scripts**, about to start, on branch `stage-1-scripts` from `main`.

Stage 0 code is done and merged locally to `main` (see the assumption about the missing GitHub remote). Its device spikes are waiting on Delight.

## Done / in progress

| Stage                      | State                                                            |
| -------------------------- | ---------------------------------------------------------------- |
| 0. Setup and device spikes | Done (code); device spikes pending (`docs/qa/stage-0-spikes.md`) |
| 1. Scripts                 | Next                                                             |
| 2–7                        | Not started                                                      |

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
