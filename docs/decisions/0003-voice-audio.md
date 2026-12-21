# ADR 0003: Voice-mode audio

- Status: **Provisional (Option A)**, pending Delight's Spike D device results (W6). Option B is not to be built unless those results show Option A failing while recording.
- Date: 2026-12-21
- Relation to ADR 0002: the plan asks for a preliminary `0002-voice-audio` once the Stage 0 device results arrive. No results have arrived, so 0002 was never written. When they arrive, I'll update **this** ADR instead of creating a second one on the same subject (see the Stage 5a report).

## Context

Voice mode scrolls the script to follow the reader's speech. It has to run:

1. in **prompt-only** mode, where nothing else uses the microphone; and
2. while **recording**, where the camera also records the microphone, and the recorded audio must sound the same as in manual mode.

Speech must be recognised **on the device** (section 7 default; no cloud recognition without Delight's approval), in English at launch.

## Options

**A. System recogniser alongside the camera** (`expo-speech-recognition` 3.x, already a dependency since Stage 0).

- iOS: `SFSpeechRecognizer` with `requiresOnDeviceRecognition: true`. Audio session `playAndRecord` with `mixWithOthers` + `allowBluetooth` + `defaultToSpeaker`, mode `videoRecording`, so the recogniser shares the session with the camera instead of taking it over.
- Android: `SpeechRecognizer` with `requiresOnDeviceRecognition: true` (`createOnDeviceSpeechRecognizer`, API 31+). Many Android phones only allow one client to hold the microphone, so the camera or the recogniser may get silence. This is the main risk, and Spike D measures it.
- Sessions end on silence or after a time limit, so the adapter restarts them. The matcher treats each restart as a new transcript and keeps its cursor.

**B. One microphone capture feeding both the video and the recogniser** (a custom Expo module in Swift and Kotlin).

- iOS 26+: `SpeechAnalyzer` + `SpeechTranscriber` fed from the same `AVAudioEngine` tap that the recorder uses. iOS 16.4–25: `SFSpeechAudioBufferRecognitionRequest` with on-device recognition required.
- Android: `EXTRA_AUDIO_SOURCE` on the on-device recogniser (API 33+ per the docs, unverified per OEM), else a streaming model (sherpa-onnx, Apache-2.0, ~40–80 MB English model, downloaded on demand over Wi-Fi by default, resumable, checksum-verified).
- Camera: VisionCamera would need an external audio input, or we'd mux our own audio track afterwards. Both are deep changes.

## Decision (provisional)

Build voice mode on **Option A**, behind two flags that are already separate (`voicePromptOnly`, `voiceRecording`; ADR 0004). If Spike D shows A failing only while recording, ship voice mode in prompt-only mode and keep `voiceRecording` off until B exists.

## Consequences

| | Option A | Option B |
|---|---|---|
| Effort | ~1 week in total (adapter, restarts, fallbacks), mostly done in this stage | 4–7 weeks: two native modules, camera audio integration, model download manager, per-OEM testing |
| Download size | +0 (dependency already shipped) | iOS +~0.5 MB; Android +~10 MB of native libs if sherpa-onnx, model downloaded separately (~40–80 MB) |
| Licences | Platform APIs; `expo-speech-recognition` MIT | sherpa-onnx Apache-2.0; model licences vary (many are Apache-2.0 or CC-BY; must be checked per model) |
| Older OS versions | iOS 16.4+: on-device English supported on most devices. Android < 12 (API 31): no `createOnDeviceSpeechRecognizer`. Voice mode is hidden there, not routed to the cloud | Android < 13 would rely on the downloaded model |
| Recorded audio | Risk: the system may process or duck the mic (`videoRecording` mode limits that). Must be checked by ear (go/no-go criterion) | Same audio graph for both, so no change |

## What would change this

- Spike D device results (W6) or the Stage 5 go/no-go checks (W22) showing that either the camera audio or the recogniser fails while both run.
- Delight approving cloud recognition (section 7), which would make Android < 12 workable.
