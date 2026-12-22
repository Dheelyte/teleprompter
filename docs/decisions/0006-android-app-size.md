# 0006: Android app size

Date: 2026-12-22 · Status: accepted

## Context

Delight raised app size and asked for a Swift/Kotlin rewrite. The preview APK (build 74a69b41) was 140 MB. Measured breakdown:

| Part | In the APK |
| --- | --- |
| Native libraries, x86 + x86_64 (emulators only) | 68 MB |
| Native libraries, arm64-v8a | 33.5 MB (10.3 MB compressed) |
| Native libraries, armeabi-v7a | 23.4 MB (9.0 MB compressed) |
| JS bundle | 5.8 MB |
| Dex | 4.9 MB |
| Resources | 2.7 MB |

A universal APK carries all four CPU types, and modern packaging stores native libraries uncompressed. A phone uses only one CPU type. Google Play delivers app bundles split by device and compressed, so a store download for an arm64 phone was already about 20 MB.

## Decision

Keep React Native (no rewrite), and set these in `app.config.js` per EAS profile:

- Preview, beta and production build only `arm64-v8a` and `armeabi-v7a`. 32-bit ARM stays for the low-cost phones still sold in our market. Development builds keep x86 so they run on emulators.
- R8 (`minify`) and resource shrinking in release builds. Keep rules for Nitro classes, which VisionCamera and NitroImage reach from C++.
- The preview APK compresses its native libraries (`useLegacyPackaging`), because it's side-loaded. Store bundles don't need it.

## Consequences

- Expected preview APK: about 35 MB, down from 140 MB. The real figure comes from the next build.
- R8 can strip classes a library looks up by reflection. That only shows up on a device, so the first build with R8 needs a full smoke test (W37).
- A native rewrite would save the React Native runtime, about 4–5 MB compressed per CPU type. The camera, database and video libraries would stay. That saving isn't worth rewriting 21,000 lines twice.
