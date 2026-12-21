# Stage 2 device checks: Prompter (prompt-only mode)

**Build:** development build. **Phones:** all three; the low-end Android matters most.
Open a script → **Prompt only**. A green frame counter shows in the top-right corner in development builds.

## 1. Smoothness at 60 Hz and at 90/120 Hz

1. Lab → "Test data" → **10,000-word script**. Open it → Prompt only.
2. Tap **▶**. Let it scroll for 60 s at 140 wpm without touching the screen. Watch the text and the counter.
3. Try 60, 140 and 300 wpm (− / + buttons).
4. On a phone with a 90/120 Hz screen, repeat with the display set to 60 Hz and then to its high rate (Settings → Display → Motion smoothness / Refresh rate).

Android, with the phone on USB and developer options on (optional but useful):
```bash
adb shell dumpsys gfxinfo com.placeholder.teleprompter reset
# scroll for 60 s in the app
adb shell dumpsys gfxinfo com.placeholder.teleprompter > gfxinfo.txt
```
Send `gfxinfo.txt` (look for "Janky frames" and the 90th/95th/99th percentiles).

| Phone | Refresh rate | wpm | Counter fps | Dropped % after 60 s | Visible stutter? (none / occasional / frequent) | Janky frames (gfxinfo) |
|---|---|---|---|---|---|---|
| | 60 Hz | 140 | | | | |
| | 60 Hz | 300 | | | | |
| | 90/120 Hz | 140 | | | | |

Target: no visible stutter and under 1% dropped on the low-end Android with the 10,000-word script.

## 2. Controls

- Tap the text: pauses and resumes. Starts and stops should ease in/out (not jerk).
- Drag up/down: text follows your finger. Let go while playing: it carries on from there.
- Controls disappear after 3 s while playing; tap to bring them back.
- ⚙ opens Display settings over the text; every change shows immediately behind it.

| Phone | Tap pause/resume OK? | Drag feels natural? | Controls auto-hide? | Notes |
|---|---|---|---|---|
| | | | | |

## 3. Pinch zoom on a long script

1. Scroll to the middle of the 10,000-word script. Pause. Remember the word on the reading line (the light band).
2. Pinch out to enlarge, then pinch in.

| Phone | Same line stays on the reading line after pinch? | Any flicker or jump? |
|---|---|---|
| | | |

## 4. Mirror mode

1. ⚙ → **Mirror text (for glass rigs)** → On.
2. Text reads backwards on the phone (correct in a glass rig). Tap, drag and pinch should still behave the same way.

| Phone | Mirrored correctly? | Gestures still natural? |
|---|---|---|
| | | |

## 5. Quick looks
- Rotate the phone while scrolling: the reading position should be kept.
- An Arabic script should be right-aligned; set Alignment → Centre and back.
- "This script only": change the text size, open another script, check it uses the normal size.
