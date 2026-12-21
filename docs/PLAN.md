# Teleprompter App: Build Plan

You're building a production teleprompter app for iOS and Android with React Native and Expo. I'm Delight, the product owner. Millions of people are expected to use it, and many of them will be on low-end Android phones with little storage and expensive mobile data.

Work through all the stages in order without waiting for my approval between them. When a stage or checkpoint is finished, write its report (section 6), merge it and go straight on to the next. When something needs me, add it to the "Waiting on Delight" list in `docs/PROGRESS.md` and carry on with everything that doesn't. The work will span several sessions.

---

## 0. Keep the plan and progress in the repo

Sessions end and context is lost, so the repo has to hold the plan and the state of the work.

- **In your first session:**
  - Save this file as `docs/PLAN.md`.
  - Create a short `CLAUDE.md` (under about 150 lines). Move section 2 (standing rules) and the conventions in section 4 into it, and leave a pointer in their place in `docs/PLAN.md`, so each rule lives in one place. Add pointers to `docs/PLAN.md` and `docs/PROGRESS.md`. Don't copy stage details into it.
- **Keep `docs/PROGRESS.md` current.** It should show:
  - the current stage;
  - what's done and what's in progress;
  - decisions taken, with links to ADRs in `docs/decisions/`;
  - assumptions you've made that I can overturn;
  - a "Waiting on Delight" list: device checks, decisions, accounts, keys and release steps, each with the stage it came from.

  Update it before you stop for any reason.
- **At the start of every session, and after the conversation is compacted,** read `docs/PROGRESS.md` and the current stage in `docs/PLAN.md` before you do anything else, then carry on from where the work stopped. `CLAUDE.md` reloads by itself after compaction but the plan and progress files don't, so put this instruction at the top of `CLAUDE.md`.

---

## 1. Who does what

**What you can do:** write code, run commands, typecheck, lint, run unit tests, and use whatever this machine has (an Android emulator, or an iOS simulator if it's a Mac).

**What you can't do:** hold a real phone, judge smoothness on real hardware, test different voices and accents, create or pay for accounts, use the store consoles, supply keys, or make legal and business decisions.

So:
- **Device testing.** When something needs a real phone, build a way to test it: a debug screen, an on-screen metrics overlay, or exportable logs. Then write a short checklist in `docs/qa/` that tells me exactly what to do and what to report back, add it to the "Waiting on Delight" list, mark the work "done, pending device check" and carry on. Never report a device result that didn't come from me. When my results arrive, fixing what they show comes before new work.
- **Things you need from me.** When you need an account, a key or a decision, add it to the "Waiting on Delight" list, use the default from section 7, a placeholder or an environment variable, and carry on.
- **New builds.** Any change to native code, config plugins or native `app.json` settings needs a new development build; JS-only changes don't. If the EAS CLI is signed in on this machine, start the development build yourself. Otherwise, add it to the "Waiting on Delight" list.

**What I'll set up** (track each one on the "Waiting on Delight" list):
- A GitHub repository, for pull requests and CI
- An Expo/EAS account
- Apple Developer Program membership
- A Google Play Console account
- Test phones: one iPhone, one low-end Android (2–3 GB RAM, for example Tecno, Infinix or itel) and one mid-range Samsung

A Mac isn't required, because EAS builds iOS apps in the cloud.

---

## 2. Standing rules

Moved to [`CLAUDE.md`](../CLAUDE.md#standing-rules) so each rule lives in one place.

---

## 3. Product

**What it does:** the user writes or pastes a script, then opens the recorder. The camera preview fills the screen and the script scrolls on top of it, close to the lens, so their eyes stay near the camera. They record, review the video, then save it to the gallery or share it.

**Version 1 features:**
1. **Script library:** create, edit, rename, duplicate, delete (with undo and a "Recently deleted" list), search, import from paste or `.txt` files, and export as `.txt`.
2. **Prompter:** scroll speed, font size, line spacing, side margins, how much of the screen the text covers, background dimming, and a reading guide line.
3. **Mirror:** flip the text horizontally for teleprompter glass rigs (used with prompt-only mode).
4. **Countdown:** 3, 5 or 10 seconds, or off.
5. **Recording:** front or back camera, with audio, in portrait or landscape. With the front camera, the script sits next to the lens so the speaker keeps eye contact. With the back camera, the script is for the person holding the phone, such as someone narrating a property tour or a product demo. It shows as a see-through strip at the bottom of the screen, so they can still frame the shot. If the person being filmed with the back camera needs the script, they need a second device in prompt-only mode.
6. **Review:** play back, save to gallery, share, re-record or delete.
7. **Prompt-only mode:** full-screen scrolling text with no camera. Glass teleprompter rigs work this way: a separate camera films through the glass while the phone or tablet shows mirrored text. It's also useful for rehearsing.
8. **Recordings and storage:** one screen listing every take with its size and the total space used, so users can delete old takes in bulk.
9. **Voice-paced scrolling:** built behind a feature flag. It ships only if it passes its go/no-go test in Stage 5.

**Not in version 1** (don't build these; list them in `docs/roadmap.md`):
- Accounts and cloud sync
- Rich text and cue markers
- Imports from Word, PDF or Google Docs
- Bluetooth clickers and keyboard shortcuts
- Two-device control: devices can't find, control or sync with each other. A second device in prompt-only mode works on its own.
- Tablet-specific layouts (tablets use the phone layout)
- Overlay on top of other camera apps
- AI script tools
- Subscriptions and paywalls
- Vertical mirroring
- Video trimming and captions
- A microphone picker and an audio level meter

---

## 4. Architecture

### Stack

| Area | Choice |
|---|---|
| Framework | Latest stable Expo SDK, New Architecture, development builds (not Expo Go) |
| Language | TypeScript, strict mode |
| Navigation | `expo-router` |
| Camera | Chosen in Stage 0: `react-native-vision-camera` or `expo-camera` |
| Animation and gestures | `react-native-reanimated`, `react-native-gesture-handler` |
| Storage | `expo-sqlite` only (scripts, recordings, settings), with migrations |
| Media and files | `expo-file-system`, `expo-media-library` (new API), `expo-video`, `expo-sharing`, `expo-document-picker` (`.txt` import) |
| Device | `expo-keep-awake`, `expo-haptics`, `expo-battery`, `expo-screen-orientation` (lock while recording) |
| i18n | `i18next`, `react-i18next`, `expo-localization` |
| Speech | Chosen in Stage 5 |
| Crash reporting | `@sentry/react-native` behind an adapter. It does nothing until I provide a DSN. |
| Analytics | An adapter interface that does nothing until I choose a vendor |
| Feature flags | A small flags module. Voice mode must be switchable without a store release (propose how). |
| Testing | Jest and React Native Testing Library; Maestro |
| CI | GitHub Actions: typecheck, lint and unit tests on every pull request |
| Builds | EAS Build, Submit and Update, with development, preview and production profiles |

### Folder structure
```
app/                 # expo-router routes only (thin)
src/
  features/
    scripts/         # data access, hooks, components
    prompter/        # rendering, line index, scroll controller, controls
    recording/       # camera adapter, recording state machine, file handling
    voice/           # speech adapter, matcher, replay harness
    lab/             # device test screens; kept out of production builds by a build-time flag
  db/                # schema, migrations, repositories
  lib/               # i18n, analytics, crash reporting, flags, logger, permissions
  ui/                # design tokens, theme, shared components
modules/             # custom native modules, only if Stage 5 needs one
docs/                # PLAN, PROGRESS, decisions/, qa/, roadmap
```

### Conventions
Moved to [`CLAUDE.md`](../CLAUDE.md#conventions).

### Data model (sync-ready: UUIDs, `updated_at`, soft delete)
```sql
scripts(
  id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL,
  search_text TEXT NOT NULL,               -- title + body without accents or tone marks
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  last_opened_at INTEGER, word_count INTEGER NOT NULL,
  deleted_at INTEGER                       -- purged after 30 days
);
recordings(
  id TEXT PRIMARY KEY,
  script_id TEXT REFERENCES scripts(id) ON DELETE SET NULL,  -- takes outlive their script
  file_uri TEXT,                -- NULL once the app's own copy is removed
  gallery_asset_id TEXT,        -- set after a confirmed gallery save
  duration_ms INTEGER, size_bytes INTEGER, camera TEXT,
  created_at INTEGER NOT NULL
);
settings(key TEXT PRIMARY KEY, json TEXT NOT NULL);  -- 'reading', 'recorder', 'layout:<profile>' or 'script:<id>'
schema_migrations(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL);
```
Search can be a simple `LIKE` on title and body. Check that it stays fast with 2,000 scripts before adding anything more complex. Search should match whether or not the user types accents and tone marks, so search the `search_text` column.

Turn on foreign keys (`PRAGMA foreign_keys = ON`) for every connection, because SQLite leaves them off by default.

**Device backups.** When users change phones, their scripts should come back from the phone's own backup, but their videos shouldn't fill that backup. Android's automatic backup holds at most 25 MB per app and by default includes the app's internal files, so keep the recordings folder out of it (with backup rules set through a config plugin) and make sure the database stays in. On iOS, mark the recordings folder as excluded from backup.

### Settings
Reading settings follow the person, so one copy is shared everywhere. Layout settings come in three profiles, because each situation needs a different layout:

- **`front`:** recording with the front camera. The reader is on camera, so the text sits at the lens edge to keep their eyes near the lens.
- **`back`:** recording with the back camera. The reader is holding the phone and isn't on camera, so the text is a see-through strip at the bottom that leaves the shot visible for framing.
- **`promptOnly`:** no camera, for glass rigs and rehearsing. Full-screen text on a black background.

The app picks the profile from the mode and the camera in use. A script can override the reading settings and any profile.

```ts
type ReadingSettings = {         // one copy, shared by all profiles
  speedWpm: number;              // 60–300, default 140
  scrollMode: 'manual' | 'auto' | 'voice';
  countdownSec: 0 | 3 | 5 | 10;
};

type LayoutSettings = {          // one copy per profile
  fontSize: number;              // 18–96
  lineHeight: number;            // 1.1–2.0, default 1.4
  marginHorizontalPct: number;   // 0–30
  textAlign: 'auto' | 'center';  // 'auto' follows the script's direction; check RTL scripts align right
  textAreaHeightPct: number;     // 25–100
  textAnchor: 'top' | 'bottom';  // back profile only; the front profile always uses the lens edge
  backgroundDim: number;         // 0–1, behind the text area
  guideLine: boolean;
  guidePositionPct: number;      // the reading line, measured from the top of the text area
  mirror: boolean;               // offered in promptOnly only
};

type RecorderSettings = {        // used with the front and back profiles
  camera: 'front' | 'back';
  videoQuality: '720p' | '1080p' | '4k';  // offer only what the device supports
  fps: 30 | 60;                           // likewise
  mirrorSavedVideo: boolean;              // front camera only, default false
};
```

Starting defaults, to tune after device testing:

| Setting | `front` | `back` | `promptOnly` |
|---|---|---|---|
| Text area | 40%, at the lens edge | 30%, at the bottom | 100% |
| Background dim | 0.6 | 0.25 | Black background |
| Reading line | 20% | 30% | 50% |
| Font size | 36 | 28 | 48 |
| Mirror | Not offered | Not offered | Off |

Clamp out-of-range values when loading settings, because old or corrupted settings must never crash the app.

---

## 5. Stages

Every stage ends with:
- **Acceptance:** things you verify yourself.
- **Device checks:** a checklist in `docs/qa/` for me to run.
- **The end-of-stage report** described in section 6.

Only the acceptance checks have to pass before you move on. Device checks go on the "Waiting on Delight" list.

### Stage 0: Setup and device spikes

**Setup**
- Create the project and apply the rules in section 2: strict TypeScript, ESLint and Prettier, and the CI workflow.
- Create the EAS profiles, i18n scaffold, design tokens, light and dark themes, and a root error boundary.
- Add the analytics and crash-reporting adapters (both do nothing for now) and the flags module.
- Write the permission text in `app.json` for camera, microphone, speech recognition and photos. Use plain, honest wording.
- Add deny rules to `.claude/settings.json` for the release actions in rule 13 (cover both the `eas …` and `npx eas-cli …` forms) and for reading `.env` files. Deny rules are enforced in every permission mode, while a rule in `CLAUDE.md` is only guidance. Never loosen or remove these rules yourself.
- Add these to the "Waiting on Delight" list, and use the section 7 defaults meanwhile:
  - the app name and bundle/package ID (placeholders are fine until the first store upload, but they can't change after that);
  - minimum iOS and Android versions (report the SDK's minimums and give a recommendation);
  - the status of my accounts and test phones.

**Lab screen** (development builds only)

Build a hidden screen for testing on real phones. It must be able to:

- **A. Compare camera libraries.**
  - Record with each candidate library while Reanimated-scrolled text runs over the preview.
  - Show a live counter of frame rate and dropped frames. Count a frame as dropped when the frame-callback gap is more than 1.5× the expected gap.
  - Provide toggles for resolution, fps, codec, stabilisation and mirroring of the saved front-camera file.
- **B. Test crash safety.**
  - Start recording, then force-close the app.
  - On the next launch, report whether a partial file exists and whether it plays.
  - Also find out whether each library can write fragmented or segmented MP4. With unfragmented MP4, a recording that isn't finalised is usually unplayable.
- **C. Test interruptions.** Check what happens on an incoming call, when the app goes to the background, and when the user flips the camera during a recording.
- **D. Test microphone sharing.**
  - Run `expo-speech-recognition` (continuous, with interim results) while recording video with audio.
  - Show the live transcript on screen.
  - Record the same sentence with recognition on and with it off, so I can compare the audio quality.
  - Show which speech locales each device supports, including `en-NG`.
- **E. Test external microphones.** Record with a wired or USB-C/Lightning lavalier mic, and again with Bluetooth earbuds connected. Show the active microphone if the platform lets you read it, so I can check where the audio actually came from.

Write `docs/qa/stage-0-spikes.md` with exact steps for each device and a results table for me to fill in, add it to the "Waiting on Delight" list, and carry on.

**Don't wait for my results.** Pick a provisional camera library from the documentation and what you can test on an emulator, and record it in ADR `0001-camera-library`, marked provisional. Build everything against the camera adapter so the library can be swapped cheaply. When my results arrive, confirm or change the choice and write a preliminary ADR `0002-voice-audio`. Keep both libraries for the Lab until then, but remove the unused one before the first beta build in Stage 4, using whatever evidence exists by then.

**Acceptance:**
- CI passes.
- The development build runs on an emulator, or is on the "Waiting on Delight" list for me to try on my phones.
- ADR `0001-camera-library` exists, marked provisional until my device results arrive.
- The deny rules are in place.

---

### Stage 1: Scripts

**Build**
- **Repositories and migrations.**
- **Library list.** Sort by last opened. Each item shows the title, first line, word count and estimated read time.
  - Search.
  - Swipe to duplicate or delete.
  - Undo snackbar after a delete.
  - An empty state with a sample script.
- **Editor.**
  - Autosave 800 ms after typing stops, when the field loses focus, and when the app goes to the background.
  - A "Saved" indicator.
  - Live word count and estimated duration.
  - Paste and `.txt` import.
  - "Prompt only" and "Record" buttons (Record arrives in Stage 3). Both are disabled with a friendly message if the script is empty.
  - Share a script as a `.txt` file, and export all scripts as one file, so users can keep their own backup.
- **Recently deleted.** Restore, delete permanently (with confirmation), and automatic purge after 30 days.

**Edge cases:**
- Emoji, very long words and URLs.
- Yoruba, Igbo and Hausa text with tone marks and dotted letters (such as ẹ, ọ, ṣ and ụ). It must display, count and search correctly.
- Arabic and Hebrew (right-to-left).
- Chinese, Japanese and Korean, which don't put spaces between words. Scroll speed depends on the word count, so count words with `Intl.Segmenter` if the JS engine supports it, and fall back to an estimate from character counts if it doesn't.
- The app being killed mid-edit.

**Performance:**
- The editor types smoothly at 5,000 words and stays usable at 20,000 words.
- The library scrolls smoothly with 2,000 scripts.
- If the standard `TextInput` can't meet these targets, put measurements and options in the stage report and carry on with it. Don't build a custom editor without my go-ahead.

**Acceptance:**
- Repository tests pass.
- Migration tests pass, both from an empty database and from the previous schema.
- Maestro flows pass for:
  - create, type, kill the app, reopen, and check the text is intact;
  - delete, then undo;
  - delete, then restore from Recently deleted.

**Device checks:** type and edit a long script on the low-end Android and report any lag.

---

### Stage 2: Prompter engine (no camera yet)

Build it over a plain background first, so the scrolling quality can be judged on its own. This screen becomes prompt-only mode (section 3), so finish it as a user-facing screen, not a test page.

**Line index**
- Render the script as paragraph `Text` blocks. Split very long paragraphs into smaller blocks (for example, by sentence), because a very tall text view can fail to draw on some Android phones.
- Use `onLayout` and `onTextLayout` to build an index of lines. For each line, record its y offset and the range of word indices it holds.
- Voice mode uses this index, and so does keeping the reading position when the font size changes.
- Rebuild the index after any layout change, debounced.

**Scrolling**
- Advance the position in a frame callback by `pxPerSecond × dt`.
- Work out `pxPerSecond` from the measured layout: `(contentHeight / totalWords) × (wpm / 60)`.
- Ramp speed changes, starts and pauses over about 250 ms.
- Tap to pause or resume.
- Drag to scrub through the script.
- Pinch to change the font size, keeping the current line on the guide line.
- Add speed controls with a live preview.
- Show a fade at the top and bottom edges and an optional guide band.
- The text area must work at any height from 25% to 100% of the screen, anchored at the top or the bottom, because Stage 3 uses it both ways.
- Mirror the text with a transform. Gestures must still feel natural when the text is mirrored.

**Reading-position aid:** dim the text that has already passed the guide line with a static gradient overlay. Don't restyle individual words.

**Controls**
- A control bar that hides itself after 3 seconds of inactivity.
- A settings sheet with a live preview.
- Layout changes save to the current profile (`front`, `back` or `promptOnly`), and reading changes apply everywhere. Either can be saved for this script only.
- Keep the screen awake while the prompter is open.

**Performance:** the Lab frame counter works here too. The target is no visible stutter and under 1% dropped frames with a 10,000-word script on the low-end Android. Include `adb shell dumpsys gfxinfo` steps in the checklist.

**Acceptance:**
- Unit tests pass for the WPM-to-speed conversion, the line index and settings clamping.
- The Maestro flow passes: open, play, pause, change speed.

**Device checks:** scrolling smoothness at 60 Hz and at 90 or 120 Hz, mirror mode, and pinch zoom on a long script.

---

### Stage 3: Recording and review

Checkpoints: **3a** permissions, recorder layout and the recording flow; **3b** files, storage, interruptions and review.

**Permissions**
- Show a short explanation screen before each system permission prompt.
- If the user refuses, show a "what's missing" screen with an Open Settings button.
- Ask for photo library access only when the user taps Save.

**Recorder layout**
- **Front camera:** place the text block at the lens edge: the top of the screen in portrait, and the lens side in landscape.
- **Back camera:** the reader is holding the phone and isn't on camera, so seeing the shot matters more than eye contact. Show the text as a strip along the bottom of the screen with a light dimmer behind it, so the preview stays visible for framing. The user can drag the strip to the top.
- Keep the text readable over bright or busy scenes (for example, outdoors in daylight) with a soft shadow behind the letters, and let the user raise the dimmer.
- Switching cameras before recording switches between the front and back layouts and keeps the reading position.
- Keep the text clear of notches and camera cut-outs.
- The text must be a sibling positioned over the camera view, not a child of it.
- Lock the orientation while recording.
- Show the elapsed time and the remaining recording time based on free storage.
- Warn the user when free storage drops below 500 MB.
- Warn the user when the battery is below 10%.

**Recording flow** (uses the state machine)
- The countdown shows a haptic tick each second and can be cancelled.
- Start scrolling when recording actually begins. Use the library's "recording started" event if it has one.
- Add an option to stop automatically 2 seconds after the script ends.
- Disable camera flipping while recording.

**Files**
- Move each recording out of the cache into `documents/recordings/<uuid>.mp4` and add its database row.
- Default to H.264 in MP4. It plays on practically every phone and app, while HEVC doesn't on some older Android phones.
- Saved front-camera video is not mirrored by default.
- Handle crashes according to ADR 0001. If partial files can't be made playable, don't offer recovery. Clean up unplayable leftovers and log the event.

**Interruptions**
- If a call comes in or the app goes to the background, stop and keep what was recorded, then tell the user.
- If another app takes the camera, show an error with a Retry button.

**Review**
- Play the recording with `expo-video`.
- Save to the gallery, in an album named after the app.
- Share, re-record, or delete (with confirmation).
- Each script has its own list of recordings.

**Storage**

If the app keeps its own copy after saving to the gallery, every take is stored twice, which fills cheap phones fast.
- After a confirmed gallery save, offer to remove the app's copy and record the gallery asset ID. Remember the user's answer as a setting they can change.
- Never remove the app's copy before the gallery save is confirmed.
- Build the Recordings screen (section 3): every take with its size and script (or "Script deleted"), the total space used, and bulk delete.

**Acceptance:**
- State-machine tests cover every transition, including errors.
- Tests cover moving files and cleaning up leftovers.
- The Maestro flow passes on an emulator.

**Device checks** (`docs/qa/stage-3-recording.md`):
- Each interruption on each phone.
- A 10-minute recording.
- Back camera: framing and recording a shot while reading from the strip, in portrait and landscape, indoors and outdoors in daylight.
- A recording with storage nearly full.
- Saving to the gallery, then removing the app's copy.
- A backup and restore on Android: the scripts come back, and the recordings aren't part of the backup.
- Sharing to WhatsApp.

---

### Stage 4: Internal beta

Put the core loop (script → prompter → record → save) in real people's hands before building voice mode.

**Builds**
- Make EAS preview builds for TestFlight internal testing and the Play internal testing track.
- Prepare `eas.json`, build numbers, release notes and a one-page tester guide. I'll handle the store consoles.
- Before the first beta build, remove the camera library we're not using (see Stage 0).

**Monitoring**
- **Sentry:** once I send the DSN, send a test event and show me every field it contains, so we can confirm no content leaks.
- **Analytics events:** `script_created`, `recorder_opened`, `prompt_only_opened`, `recording_started` (front or back camera), `recording_completed` (duration bucket), `recording_failed` (error code), `saved_to_gallery`, `app_copy_removed`, `shared`.
- **"Send feedback":** opens an email with the app version, device model and OS version, and nothing else.

**Then carry on to Stage 5** without waiting for testers. When their reports arrive, fixing them comes before new work.

---

### Stage 5: Voice-paced scrolling (behind the feature flag)

**5a. Audio design.** Choose an approach from the Stage 0 results and any further spikes.

- **Option A: the system recogniser runs alongside the camera.** Use this only if Spike D showed it works reliably on every test phone and the recorded audio was unaffected.
- **Option B: capture the microphone once and feed both the video and an on-device recogniser.** This needs a custom Expo native module in Swift and Kotlin.
  - **iOS:** evaluate `SpeechAnalyzer`/`SpeechTranscriber` (iOS 26+). Fall back to `SFSpeechRecognizer` with on-device recognition required on older versions.
  - **Android:** use the on-device recogniser if it can take our audio (check `createOnDeviceSpeechRecognizer` and `EXTRA_AUDIO_SOURCE`, and which Android versions support them). Otherwise, use a streaming model such as sherpa-onnx.
  - **Model downloads:** ask the user first, show the size, default to Wi-Fi only, make downloads resumable, and verify the file's checksum before using it.

Write ADR `0003-voice-audio` with:
- the choice;
- an effort estimate;
- the impact on download size;
- the licence terms of any speech model or library we'd ship;
- what users on older OS versions lose.

**Build Option B only if my device results show Option A failing while recording.** It's the most expensive part of the project, so don't start it on a guess. Until those results arrive, build voice mode on Option A, and note on the "Waiting on Delight" list that the choice depends on them.

Voice mode doesn't have to wait for Option B. In prompt-only mode nothing is being recorded, so the microphone isn't shared and Option A may be enough. Make the feature flag work separately for prompt-only mode and for recording, so voice mode can ship in prompt-only mode first if Option A fails only while recording.

**5b. Matcher**

Write it in plain TypeScript in `src/features/voice/matcher.ts`, with full unit tests.

1. **Normalise** the script and the transcript the same way:
   - lowercase;
   - strip punctuation;
   - Unicode NFKD with accents removed;
   - accept both written forms of numbers ("2026" and "twenty twenty six");
   - accept both forms of contractions ("don't" and "do not").
2. **Tokens:** split the script into tokens that each carry a word index and a line index.
3. **Partial results:** recognisers revise them, and they reset when a session restarts.
   - Each time, work only from the last 3–6 tokens of the newest partial result.
   - Don't assume earlier words are final.
   - Treat a restart as a new transcript, but keep the cursor where it was.
4. **Search:** look for the best match in a window around the cursor (default: 5 words back to 40 words ahead).
   - Score with fuzzy similarity (Levenshtein ratio, with optional phonetic matching).
   - Prefer positions nearer the cursor.
   - Every threshold is a named constant, tuned with the replay harness.
5. **Advance and recover:**
   - Move the cursor only when confidence is above the threshold.
   - Limit how far it can move backwards.
   - If nothing matches for about 4 seconds while the user is speaking (ad-libbing), hold the position and show "Listening…".
   - If the user skips ahead, search a wider window with a stricter threshold.
6. **Output a target line.** The UI thread moves the scroll smoothly (critically damped) to put that line on the guide line. In silence, hold still.
7. **Threads:** matching runs off the UI thread. Only the target offset crosses to the UI thread.

**5c. Interface**
- A Manual / Auto / Voice toggle.
- A "Listening…" indicator.
- If voice mode fails for any reason, fall back to Auto with a clear message. Never block recording.
- Anonymous analytics for tuning: voice session length (bucketed) and how often tracking was lost. Never transcripts.

**Tests**
- At least 40 matcher cases, covering:
  - skipped words;
  - repeated phrases;
  - re-reading a line;
  - ad-libs;
  - numbers;
  - homophones;
  - very short and very long scripts.
- A replay harness that feeds JSON transcript timelines from `__fixtures__` into the matcher.
- Add an "export timeline" button to the Lab screen, so I can record real readings from several speakers, including Nigerian English speakers.

**Go/no-go** (my decision). Voice mode passes if, on every test phone:
- tracking keeps up for at least 90% of a naturally read 3-minute script;
- it recovers within about 5 seconds after an ad-lib;
- the preview drops no frames;
- when recording, the audio sounds the same as in manual mode.

If it fails, the flag stays off and the app ships without voice mode. Either way, carry on to Stage 6; the flag stays off until I decide.

---

### Stage 6: Polish

- **Onboarding:** three skippable screens and a sample script. Include two tips: look near the lens when using the front camera, and with the back camera the script is for whoever holds the phone.
- **Settings screen:**
  - defaults for the reading settings and for each layout profile (front camera, back camera, prompt-only);
  - video quality and fps;
  - mirroring of the saved video;
  - analytics opt-out;
  - an About section with licences, privacy policy and support contact.
- **General polish:** empty states, haptics, and a final pass on dark mode.
- **Accessibility pass:** a VoiceOver and TalkBack checklist for me to run on every screen.
- **Visual design:** apply the final brand (logo, colours and fonts) once I've provided it.
- **Wording review,** and a check that right-to-left scripts display correctly.

---

### Stage 7: Release

**Budgets**
- Cold start under 2 seconds on the low-end Android. I'll measure it, following your steps.
- Report the download size of every build, and flag any increase over 2 MB.
- No memory growth across 20 record-and-review cycles. Profile with Android Studio. iOS profiling needs a Mac, so if there isn't one, rely on Sentry.

**Store**
- Draft the App Store privacy labels and the Play Data Safety form from the app's actual data flows. I'll submit them.
- Draft the age-rating answers and a screenshot plan.
- Draft a privacy policy that matches what the app actually does. Both stores ask for a link to one; I'll review it and host it.

**Release process**
- Production profile.
- A staged rollout on Play and a phased release on the App Store.
- An EAS Update runtime-version policy that prevents incompatible updates.
- Reach at least 99.8% crash-free sessions before moving to 100% of users.
- Write a runbook covering hotfixes, rolling back an update and triaging Sentry alerts.

---

## 6. End-of-stage report

Write this in `docs/PROGRESS.md` and in the pull request description:
1. What was built: features and key files.
2. Decisions made, with links to the ADRs.
3. Tests: counts, coverage of the logic modules, and Maestro results.
4. What I need to check on my phones, with a link to the `docs/qa/` checklist.
5. Known issues and risks.
6. Questions and decisions for me (also added to the "Waiting on Delight" list).

Then carry straight on to the next stage. When a session ends, finish with a short summary of where things stand and what's on the "Waiting on Delight" list.

---

## 7. Decisions for me

Add each of these to the "Waiting on Delight" list when its stage starts, then carry on with the default until I decide. Don't make the decision yourself.

| Decision | Needed by | Default until then |
|---|---|---|
| App name and bundle/package ID | First store upload (Stage 4) | Placeholder |
| Minimum iOS and Android versions | Stage 0 | The SDK's minimums |
| Front-camera video mirrored when saved? | Stage 3 | Not mirrored |
| Maximum recording length and default quality | Stage 3 | 1080p at 30 fps, limited only by storage |
| Analytics vendor and consent approach (check the rules in launch markets, for example Nigeria's NDPA and the EU's GDPR) | Stage 4 | No tracking |
| Crash-reporting plan | Stage 4 | Turned off |
| Voice mode: on-device only, or allow cloud recognition with disclosure | Stage 5 | On-device only |
| Voice mode languages at launch | Stage 5 | English |
| Remote control for glass rigs (Bluetooth clickers). Rig users stand away from the phone, so they can't tap it. | Stage 2 | Not in v1; rigs rely on the preset speed, and on voice mode if it ships |
| Voice mode go/no-go, and a legal check on patents covering voice-tracked teleprompters before any public release | End of Stage 5 | Off |
| Business model and paid features | Before Stage 7 | Everything free |
| Visual identity: logo, colours and fonts | Stage 6 | A neutral design system |

---

## 8. Start here

Begin with Stage 0 and work through to the end of Stage 7:
1. Set up `CLAUDE.md`, `docs/PLAN.md` and `docs/PROGRESS.md` as described in section 0.
2. Confirm the current stable Expo SDK and the latest versions of the libraries in section 4, and record the list in `docs/PROGRESS.md`.
3. Put the Stage 0 questions on the "Waiting on Delight" list.
4. Carry on through the stages without waiting for my answers.
