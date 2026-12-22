# ADR 0005: Visual design ("the script is the star")

- **Status:** accepted (design brief from Delight, 2026-12-21). Logo, app icon and app name are still open (W7, W25).
- **Scope:** look and layout only. Data, behaviour and settings defaults are unchanged, except the brief's UX fixes (section 5) and the analytics default (section 8).

## Context

Until now the app used a neutral, system-like look. The brief sets a visual identity: a dark indigo "studio" where the script text is the brightest thing on screen, with a tungsten accent for actions and red kept for recording.

## Decision

### Colour

Tokens live in `src/ui/tokens.ts`. Screens use semantic tokens, never palette values. The only exceptions are camera overlays, which always sit on video and use `palette` directly.

| Token             | Dark                    | Light                    |
| ----------------- | ----------------------- | ------------------------ |
| `bg`              | Studio indigo `#141933` | Cool paper `#EEF1F8`     |
| `surface`         | Raised indigo `#1E2546` | Paper white `#FFFFFF`    |
| `surfaceHigh`     | Lifted indigo `#2A3260` | Mist `#E3E7F2`           |
| `text`            | Script white `#F4EFE6`  | Studio indigo `#141933`  |
| `textMuted`       | Lavender grey `#A9AECB` | Slate `#565D80`          |
| `accent` (fills)  | Tungsten `#F5A83A`      | Tungsten `#F5A83A`       |
| `onAccent`        | Studio indigo           | Studio indigo            |
| `accentText`      | Tungsten                | Deep tungsten `#8A5300`  |
| `recording`       | On-air red `#FF4F45`    | On-air red               |
| `destructiveText` | On-air red              | Deep red `#C4261C`       |
| `hairline`        | Script white at 8%      | Studio indigo at 10%     |
| `glass`           | Black `#000`            | Black                    |

- Library, editor, settings and recordings follow the system theme. The recorder (with its sheets and review) and prompt-only are always dark (`ForceDark`).
- Tungsten marks only actions and active states. Red is used only for recording and for destructive text. The record button is the only red fill.
- Gradients appear only as camera scrims, the on-air glow and the text-area fades.
- **Contrast:** `src/ui/__tests__/contrast.test.ts` checks every text token on `bg`, `surface` and `surfaceHigh` in both themes against WCAG AA (4.5:1). It also checks `onAccent` on `accent`, Script white and Lavender grey on glass, and the camera icons on their 55% indigo disc over a white scene (≥ 3:1).
- **One rule came out of the test:** in dark mode, red text on `surfaceHigh` measures only 3.75:1. Red therefore appears on Lifted indigo only as an icon (≥ 3:1, tested). The swipe-to-delete action sits on `surface` with red text.

### Type

- **Atkinson Hyperlegible Next** (400/500/600) for reading text: scripts, body, buttons. **Barlow Condensed** (600/700) for titles and numbers (timer, speed, countdown), with tabular figures.
- The scale is in `typeScale` (`tokens.ts`). The prompter uses Atkinson SemiBold at the user's size and ignores the system font size. Everything else respects it.
- Static TTFs are embedded with the `expo-font` config plugin. Android registers them as XML font families with real weights; iOS reads the family name from the files. **Size: 418,168 bytes** for the five files (budget < 1.5 MB).
- **Licences:** both families are under the **SIL Open Font License 1.1**: Atkinson Hyperlegible Next v2.001 (Braille Institute; googlefonts/atkinson-hyperlegible-next) and Barlow Condensed v1.408 (Jeremy Tribby; google/fonts `ofl/barlowcondensed`). The OFL allows bundling in an app. The licence texts are in `assets/fonts/OFL-*.txt`, and both fonts are listed on the licences screen.

#### Glyph coverage (Yoruba, Igbo, Hausa)

`scripts/gen-font-coverage.js` reads each font's cmap at build time and writes `src/ui/fontCoverage.json` (the characters covered by all weights of a family). A unit test fails if the JSON is out of date. Using the brief's test string:

- **Atkinson Hyperlegible Next lacks** the dot-below letters (Ẹ ẹ Ọ ọ Ṣ ṣ Ị ị Ụ ụ and combining U+0323), Ṅ ṅ, Ǹ ǹ and the Hausa hooked letters Ɓ ɓ Ɗ ɗ Ƙ ƙ Ƴ ƴ.
- **Barlow Condensed has** the dot-below vowels and U+0323, but **lacks** Ṣ ṣ, Ṅ ṅ, Ǹ ǹ and the hooked letters.

The brief says: "if a font misses letters, use the system font for that style; uncovered user text uses the system font (never mixed)." I applied it per text element, based on the content:

- `fontFor(family, text)` returns the brand family only if it covers every character of that text. Otherwise the whole element uses the system font, so a word is never drawn in two fonts.
- The prompter decides once per script. Cards, titles and the editor decide per string.
- UI strings (English) always use the brand fonts.
- The Lab UI gallery shows the test string in every style, so the fallback can be checked on a real phone.

**Consequence:** Yoruba scripts (dot-below letters) are shown in the system font throughout. That is legible, but it isn't Atkinson.

**Recommendation for Delight:** if Yoruba, Igbo and Hausa scripts matter at launch, consider a reading face that covers them. Andika (SIL, OFL) was designed for exactly these orthographies; Noto Sans also covers them. Either would replace Atkinson only for user text. This is a decision for you, not something I changed.

### Shape, space, icons, motion

- **Shapes:** cards 22 radius on `surface` (no border or shadow); settings groups 18 with hairline separators; pill buttons 52 tall; inputs 14; chips 10; sheets 28 with a handle.
- **Camera buttons:** 48 dp circles on Studio indigo at 55%.
- **Shadows:** none in dark mode. In light mode only the FAB and sheets get a soft shadow.
- **Spacing:** 4-pt grid, 20 edge, 28 between groups, rows ≥ 56.
- **Icons:** Ionicons from `@expo/vector-icons`. Outline at 24, filled for the active tab. Every icon-only button has a spoken label (`IconButton` requires one).
- **Motion:**
  - Press scales to 97%, with a light haptic on primary actions.
  - Sheets spring in over a fading backdrop.
  - The record button morphs from a circle to a rounded square.
  - Lists animate only on add and remove.
  - "Saved ✓" fades in.
  - The countdown numbers shrink in with a haptic each.
  - The recording dot pulses once a second.
  - Everything runs on the UI thread (Reanimated). Under Reduce Motion, movement becomes fades and the dot doesn't pulse.

### Components

All in `src/ui`:

- Buttons: primary, secondary, quiet, destructive (at most one primary per screen).
- `IconButton` (plain and camera).
- Sliding `Segmented` (selected fill `text`, label `bg`).
- `Switch` (accent track).
- `Slider`/`SliderRow` (UI-thread gesture, Barlow tabular value; fine −/+ only for speed).
- `SettingsGroup`/`SettingsRow`, `ScriptCard`, `SearchField`, `Chip`, `BottomSheet`, `TabBar`, `Fab`, `Snackbar` (with Undo), `EmptyState`, `ActionList`.
- Tab headers: the large Barlow title sits on the same row as the screen's actions (⋯). Changed at Delight's request on 2026-12-22; it used to be a large title that collapsed into a small header when scrolled.

The dev-only Lab → UI gallery shows them all in both themes at 100% and 200% text.

### The prompter text area

- **Reading line:** a short tungsten bar in the margin and a faint band, instead of a full-width line.
- **The text area fades out over its last 15%.**
  - Over the camera, the text and the dimmer fade together through `@react-native-masked-view/masked-view` (`androidRenderingMode="hardware"`).
  - In prompt-only, the background is opaque black, so plain gradient bands do the same job without a mask.
  - A **gradient-band fallback** for the camera can be switched on in the Lab ("Text area fade"). If the mask drops frames on the low-end Android, it becomes the default.
  - Frame numbers have to come from a device (W34); this machine has no emulator.
- **Back camera:** a lighter dimmer and a soft text shadow.
- **Control animations never re-render the script text.** The engine, the text blocks and the line index are unchanged. Only the wrapper and overlays are new, and they are static while scrolling.

### Dependencies added

| Package                                 | Why                                                                                                                                         | Size note                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `@react-native-masked-view/masked-view` | The brief's text-area fade over live camera video. A gradient can't make the text itself transparent.                                        | Small native view.                                                                                |
| `@expo/vector-icons`                    | The brief chose Ionicons. It isn't part of the SDK 58 `expo` package, so it has to be added. **This is a third dependency beyond the two the brief allowed; flagged in the report.** | Ionicons TTF 389,724 B, loaded at launch from the bundle (not embedded twice). Glyph map in JS.   |
| `expo-font` (made direct)               | Already present through `expo`. It's the config plugin that embeds the fonts and a required peer of `@expo/vector-icons` (expo-doctor).      | None.                                                                                             |

`expo-linear-gradient` was already a dependency. No blur library.

### Splash

**Updated 2026-12-22:** Delight supplied the logo. `expo-splash-screen` now draws the splash on both platforms: the logo (`assets/splash-icon.png`, 200 dp wide) on Studio indigo. It replaced the earlier `plugins/withSplashBackground.js`. The Android adaptive icon background is Studio indigo too. The icon preview is in `docs/design/icon-preview.png`.

### Thumbnails

`expo-video` can generate thumbnails, but they come back as an image `SharedRef` that only `expo-image` can display, and `expo-image` is not installed. Recordings therefore show a camera-icon tile, which the brief allows as a fallback. Adding `expo-image` later would bring real thumbnails.

## Consequences

- The app grows by about 1 MB:
  - JS bundle (Android Hermes): 6,878,187 → 7,041,595 B (+163 KB).
  - Bundled assets: 22,750 → 412,474 B (+390 KB, the Ionicons font).
  - Embedded fonts: +418 KB.
  - masked-view native code: not measured here.
- Any new colour has to pass the contrast test. Any new user-text style has to go through `AppText content=` or `contentTextStyle` to get the fallback.
- The Lab fade toggle stays until the frame numbers are in.
