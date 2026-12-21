# Release budgets: how to measure

Use a **preview or production build** (not a development build: Lab code and the dev client distort every number). The low-end Android is the reference phone.

## 1. Cold start under 2 seconds (low-end Android)
1. Install the build, open it once (finish onboarding), then force-stop it: `adb shell am force-stop com.placeholder.teleprompter`.
2. Measure 10 cold starts:
   ```bash
   for i in $(seq 10); do
     adb shell am force-stop com.placeholder.teleprompter
     sleep 2
     adb shell am start -W -n com.placeholder.teleprompter/.MainActivity | grep TotalTime
   done
   ```
3. Report the median `TotalTime` (ms). Budget: **< 2000 ms**. Also report how many scripts were in the library (test with ~50).
4. iOS (optional): Xcode → Product → Profile → App Launch on a device, or TestFlight's launch-time metrics after a few days.

If it's over budget, the first suspects are: database open and migrations before the first frame, i18n init, and Sentry init (only when a DSN is set).

## 2. Download size: report every build and flag increases over 2 MB
- **Android:** download the `.aab` from EAS, then
  ```bash
  bundletool build-apks --bundle=app.aab --output=app.apks --mode=default   # signing not needed for sizing
  bundletool get-size total --apks=app.apks                                  # use MAX
  ```
- **iOS:** App Store Connect → TestFlight → the build → *App Store File Sizes* → the largest "Download Size".
- Record and check: `node scripts/size-report.js android 0.1.0 <bytes>` (and `ios`). It appends to `docs/release/sizes.csv` and exits with code 2, with a FLAG line, if the size grew by more than 2 MB since the previous build of that platform. Put the explanation in the release notes.

## 3. No memory growth across 20 record-and-review cycles
**Android (Android Studio):**
1. Open the project's `android/` folder after `npx expo prebuild` (or attach to the installed preview build: Profiler → + → the device → the app process; the build must be `debuggable` or profileable. EAS preview builds can be made profileable with `android:profileable`, so ask me if needed).
2. Memory profiler running, do 20 cycles of: open a script → Record → record ~10 s → Stop → Review → Re-record (cycles 1–10), then Done → open again (11–20).
3. Force GC (trash-can icon) after cycle 1 and after cycle 20; note **Total** and **Native**.
4. Budget: after GC, cycle 20 is within **~10 MB** of cycle 1, and there's no steady upward staircase. Send the screenshot or the `.hprof`.

**iOS:** needs a Mac with Instruments (Leaks + Allocations, same 20 cycles). Without one, rely on Sentry's out-of-memory crash reports once W18 is on, and on TestFlight crash logs.
