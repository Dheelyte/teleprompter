# Design screenshots

The brief asks for before/after pairs on a 360×640 emulator and a large one, in both themes, including the recorder (front, back, recording). This machine has no Android emulator, so the folders are empty (W34).

To fill them:

1. **Before:** check out `0fa4fd1` (the last commit before the refresh) and install a build from it. Take the screenshots by hand, or run `.maestro/screenshots.yaml` with the paths changed to `before/`. Some steps (`new-script` → sheet, tabs) don't exist in the old app; skip those.
2. **After:** install a build from `main` and run the flow once per theme and size:

   ```bash
   adb shell cmd uimode night yes
   maestro test -e THEME=dark -e SIZE=360x640 --include-tags screenshots .maestro/screenshots.yaml
   adb shell cmd uimode night no
   maestro test -e THEME=light -e SIZE=360x640 --include-tags screenshots .maestro/screenshots.yaml
   ```

   Repeat on a large emulator (e.g. Pixel 9 Pro XL) with `SIZE=large`. The recorder screens need the emulator's virtual camera.

Files are named `<size>-<theme>-<nn>-<screen>.png`, so pairs line up between `before/` and `after/`.
