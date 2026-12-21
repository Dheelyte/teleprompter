# Stage 3 device checks: recording and review

Run on each test phone (W5) with a development build. Report what you see; I won't record a result that didn't come from you.

## 3a. Permissions, layout and flow

| # | Check | How | Expected |
|---|-------|-----|----------|
| 1 | First-time permissions | Fresh install → script → Record | Our explanation screen first, then the system prompts for camera and microphone |
| 2 | Refusal | Deny camera (or mic) | "Access needed" lists what's missing; Open Settings opens the app's settings; coming back + Retry works |
| 3 | Front, portrait | Record with the front camera | Text band at the top, below the notch/cut-out, eyes near the lens |
| 4 | Front, landscape (both ways) | Rotate before recording | Text column is on the **lens side**. If it is on the wrong side, tell me which way the phone was turned (A20) |
| 5 | Back camera | Flip | Text strip at the bottom with a light dimmer; drag the handle up → strip moves to the top; preview still usable for framing |
| 6 | Bright scene | Back camera outdoors or at a window | Text still readable (shadow); raising the dimmer in Display settings helps |
| 7 | Flip keeps position | Scrub to the middle, flip | Same words on the reading line after flipping |
| 8 | Countdown | 3 s countdown | One haptic tick per second; Cancel returns to ready |
| 9 | Scroll start | Record | Text starts moving when "● 0:00" appears, not before |
| 10 | Orientation lock | Rotate the phone while recording | Screen doesn't rotate until you stop |
| 11 | Flip while recording | Try the flip button | Disabled |
| 12 | Timer and remaining time | Watch the top bar | Elapsed time counts; "About N min left" is plausible for free space |
| 13 | Low storage | Fill the phone to < 500 MB free | Warning before recording; at < ~10 s of space, Record shows the "phone is almost full" error |
| 14 | Low battery | < 10 % and unplugged | Warning shown; plugging in clears it within ~5 s |
| 15 | Auto-stop | Set "Stop 2 s after the script ends" (3b settings), short script | Stops ~2 s after the last line reaches the reading line |
| 16 | Review | Stop | The take plays back with sound; Re-record returns to the recorder at the top of the script |

## 3b. Files, interruptions and storage

| # | Check | Expected |
|---|-------|----------|
| 17 | Incoming call while recording | Recording stops, file kept, message "stopped because the app was interrupted" |
| 18 | Home button / app switcher while recording | Same as 17 |
| 19 | Another app takes the camera (e.g. open the system camera via split screen) | Error with Retry; Retry works once the other app lets go |
| 20 | Kill the app mid-recording (swipe away), relaunch | No crash; the partial take either appears in Recordings (if playable) or is cleaned up silently |
| 21 | A 10-minute recording | Completes; plays back; no dropped prompter frames on the low-end Android |
| 22 | Save to gallery | Photo permission asked only now; video appears in an album named after the app; plays in the phone's gallery app |
| 23 | Remove app copy | After the save, the offer appears; choosing Remove frees space; Recordings shows "Only in gallery" |
| 24 | Front video not mirrored | Text on a T-shirt reads correctly in the saved video |
| 25 | H.264 | `ffprobe` (or Files → info) shows H.264/AVC in MP4 |
