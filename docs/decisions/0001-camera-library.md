# ADR 0001: Camera library

- **Status:** Provisional (2026-12-21). To be confirmed or changed when Delight's Stage 0 device results arrive (`docs/qa/stage-0-spikes.md`).
- **Decision:** `react-native-vision-camera` 5.x, behind the camera adapter in `src/features/recording/camera/`.

## Candidates (versions checked 2026-12-21)

|                            | VisionCamera 5.2.5                                                                                                                             | expo-camera 58.0.15                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| "Recording started" signal | `Recorder.startRecording()` resolves once running                                                                                              | None; first `onRecordingProgress` event is the proxy (adapter falls back to a 600 ms timer) |
| FPS control (30/60)        | `constraints={[{ fps }]}`, plus `device.supportedFPSRanges` to offer only what works                                                           | Not exposed                                                                                 |
| Resolution                 | `targetResolution` negotiated against device formats                                                                                           | `videoQuality` presets                                                                      |
| Codec                      | iOS: `setOutputSettings({ codec })`; Android: library default                                                                                  | iOS: `codec` in `recordAsync`; Android: default                                             |
| Stabilisation              | `videoStabilizationMode` constraint                                                                                                            | `videoStabilizationMode` prop                                                               |
| Mirror saved front video   | `mirrorMode` applies to all outputs (preview and file) through the `<Camera>` component; per-output mirroring needs the imperative session API | `mirror` prop (file only); on Android partly device-dependent                               |
| Interruption events        | `onInterruptionStarted/Ended` with reasons (camera in use by another client, background, system pressure)                                      | `onMountError` only                                                                         |
| File path                  | Caller chooses `filePath`                                                                                                                      | Library writes to cache; URI returned at the end                                            |
| Fragmented MP4             | Not exposed                                                                                                                                    | Not exposed                                                                                 |
| Size / deps                | Adds `react-native-nitro-modules` + `react-native-nitro-image` (native)                                                                        | Ships with Expo; smaller                                                                    |
| Maintainer                 | Margelo (v5 is a new major, released 2026)                                                                                                     | Expo                                                                                        |

## Why VisionCamera (provisionally)

The recording flow needs: a precise start event (scrolling starts when recording actually begins), 30/60 fps choice limited to what the device supports, interruption reasons (another app takes the camera → "Retry"), and control over where the file is written (needed for crash-recovery checks and for `documents/recordings/<uuid>.mp4`). expo-camera lacks the first three.

## Risks

- v5 is a new major release; Android device fragmentation on low-end phones is the main unknown (Spike A).
- Extra native size from Nitro modules. Measure at the first preview build (Stage 4) and report.
- Saved-file mirroring is tied to the preview mirror through the declarative API. Default is "not mirrored" (section 7), which is fine for the file, but the front preview then isn't mirror-like. Stage 3 will try the imperative `CameraSessionConnection` with per-output `mirrorMode`; if that fails we accept an unmirrored preview or revisit.
- Neither library writes fragmented MP4. Expect a force-closed recording to be unplayable unless Spike B shows otherwise. Without playable partials, Stage 3 does not offer recovery; it cleans up leftovers and logs the event.

## Follow-up

- Both libraries stay in the Lab until device results arrive; the unused one is removed before the first beta build (Stage 4).
- ADR 0002 (preliminary voice audio) follows the Spike D results.
