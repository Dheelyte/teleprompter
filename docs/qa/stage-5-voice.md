# Stage 5 device checks: voice-paced scrolling (go/no-go)

Voice mode is hidden by default. To test it in a development build: Lab → Flags (or set `voicePromptOnly` / `voiceRecording` to `true` in the flags JSON, W9).
I won't record a result that didn't come from you.

## 1. Record real timelines (helps tuning; ~10 min per speaker)
Lab → **Voice timeline** → type a label (e.g. `speaker2-en-NG`), keep or paste a script of about 3 minutes, **Record voice timeline**, read naturally (including one short ad-lib and one re-read line), then **Stop and export timeline** and send me the file. Several speakers please, including Nigerian English speakers. The files go into `src/features/voice/__fixtures__/` and the replay harness tunes the matcher on them.

## 2. Go/no-go (on every test phone)
| # | Criterion | How | Pass |
|---|-----------|-----|------|
| 1 | Keeps up | Prompt only → Voice → read a 3-minute script naturally | The line you're reading stays at the guide line for ≥ 90 % of the reading |
| 2 | Recovers after an ad-lib | Say a sentence that isn't in the script, then carry on | "Listening…" may appear; tracking resumes within ~5 s of returning to the script |
| 3 | No dropped frames | Lab frame counter visible during 1 | Same dropped-frame figure as Auto mode |
| 4 | Recording audio unchanged | Record the same passage in Auto and in Voice | Both recordings sound the same (level, no gaps, no "phone call" sound) |
| 5 | Fallback | Turn off microphone/speech access in Settings, then choose Voice | A clear message and the prompter switches to Auto; recording still works |
| 6 | Silence | Stop talking for 10 s | Text holds still; resumes when you continue |
| 7 | Skip / re-read | Skip a paragraph; re-read the previous line | It finds you within a few words |

## 3. Option A vs Option B (ADR 0003)
While recording in Voice mode, note on each phone whether: (a) the recogniser follows you, and (b) the saved video has normal sound. If (a) fails with "The microphone is busy" or (b) fails, Option A doesn't work while recording on that phone; voice can still ship in prompt-only mode.
