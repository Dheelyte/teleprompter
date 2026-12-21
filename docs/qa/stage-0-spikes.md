# Stage 0 device spikes

**Who:** Delight. **Phones:** iPhone, low-end Android (2–3 GB RAM), mid-range Samsung.
**Build:** an EAS `development` build (see "Getting the build" below). Open the app → **Open device lab**.
**Report back:** fill the tables (copy this file or reply in a message) and attach the exported log from each phone (**Share log** at the bottom of the Lab).

Allow camera and microphone when asked. All test videos are written inside the app; use **Share last file** to send one to yourself.

## Getting the build

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest init                       # links the project; fills extra.eas.projectId
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios   # needs Apple Developer membership + device registration
npx expo start --dev-client                   # then open the build on the phone
```

## A. Camera libraries

For **each library** (VisionCamera, expo-camera) and **each camera** (front, back):

1. Set 1080p, 30 fps, H.264, stabilisation off, scrolling text on.
2. Tap **Reset counter**, wait 10 s without touching the phone. Note fps and dropped %.
3. Tap **Start recording**, record 60 s, **Stop**. Note fps and dropped % during recording (reset just before starting).
4. Check the log line `playable=true` and play the file via **Share last file**.
5. Repeat with 60 fps (VisionCamera only; expo-camera can't select fps), then 4K, then stabilisation on.
6. Front camera: record once with **Mirror saved front video** off and once on. Is the saved file mirrored? (Hold up text to the camera.)

| Phone | Library      | Camera | Setting | Idle fps / drop % | Recording fps / drop % | Plays? | Notes (stutter, heat, start delay from log) |
| ----- | ------------ | ------ | ------- | ----------------- | ---------------------- | ------ | ------------------------------------------- |
|       | VisionCamera | front  | 1080p30 |                   |                        |        |                                             |
|       | VisionCamera | back   | 1080p30 |                   |                        |        |                                             |
|       | VisionCamera | front  | 1080p60 |                   |                        |        |                                             |
|       | VisionCamera | back   | 4K30    |                   |                        |        |                                             |
|       | expo-camera  | front  | 1080p30 |                   |                        |        |                                             |
|       | expo-camera  | back   | 1080p30 |                   |                        |        |                                             |
|       | expo-camera  | back   | 4K      |                   |                        |        |                                             |

Mirror check: VisionCamera saved file mirrored when off? ___ / on? ___. expo-camera off? ___ / on? ___

## B. Crash safety

For each library:

1. Start recording, talk for 20 s.
2. **Without stopping**, open the app switcher and swipe the app away.
3. Reopen the app → Lab. Read **Last launch check** under "B. Crash safety".

| Phone | Library      | Partial file exists? | Size (bytes) | Plays? |
| ----- | ------------ | -------------------- | ------------ | ------ |
|       | VisionCamera |                      |              |        |
|       | expo-camera  |                      |              |        |

## C. Interruptions

For each library, start a recording and:

1. **Incoming call:** call the phone from another phone; answer, talk 5 s, hang up, return to the app.
2. **Background:** press Home for 5 s, then return.
3. **Flip camera while recording:** tap **Flip camera**.

Then read the event log (export it).

| Phone | Library      | Interruption | What happened (kept recording / stopped / error) | File kept and plays? |
| ----- | ------------ | ------------ | ------------------------------------------------ | -------------------- |
|       | VisionCamera | call         |                                                  |                      |
|       | VisionCamera | background   |                                                  |                      |
|       | VisionCamera | flip         |                                                  |                      |
|       | expo-camera  | call         |                                                  |                      |
|       | expo-camera  | background   |                                                  |                      |
|       | expo-camera  | flip         |                                                  |                      |

## D. Microphone sharing (speech recognition while recording)

Use VisionCamera, front camera, 1080p30.

1. Tap **Load supported locales**. Copy the result (is `en-NG` listed? installed?).
2. Set **Speech recognition while recording** = **Off**. Record yourself reading: _"The quick brown fox jumps over the lazy dog. Lagos traffic was heavy this morning."_ Share the file to yourself.
3. Set it **On**. Record the same sentence. Watch **Live transcript** while you speak.
4. Compare the two files with headphones: volume, clarity, echo, any gaps or robotic sound.

| Phone | en-NG listed / installed | Transcript appeared while recording? | Transcript accuracy (rough %) | Audio with recognition vs without (same / quieter / distorted / missing) | Errors in log |
| ----- | ------------------------ | ------------------------------------ | ----------------------------- | ------------------------------------------------------------------------ | ------------- |
|       |                          |                                      |                               |                                                                          |               |

## E. External microphones

The current libraries can't report which microphone is active, so check by listening.

1. Plug in a wired or USB-C/Lightning lavalier mic. Record 15 s, holding the lav close and speaking softly with the phone across the room.
2. Unplug. Connect Bluetooth earbuds. Record 15 s the same way.
3. Listen: did the audio come from the lav / earbuds (close, clear) or the phone mic (distant, roomy)?

| Phone | Lav mic used? | Bluetooth mic used? | Notes |
| ----- | ------------- | ------------------- | ----- |
|       |               |                     |       |
