# Store privacy drafts (App Store privacy labels, Play Data Safety)

Drafted from the code as of Stage 7 (2026-12-21). **Delight submits these.** Re-check whenever W17 (analytics) or W18 (crash reporting) changes.

## What actually leaves the phone

| Flow | When | What is sent | To |
|---|---|---|---|
| Crash reports (Sentry) | Only if a DSN is configured (W18). **Off by default.** | Stack trace, error type and scrubbed message, app version, OS version, device model, our breadcrumbs (state names and route patterns only). No script text, transcripts, file names, media, user ID or device name (`src/lib/crashScrub.ts`, tested). | Sentry |
| Remote feature flags | At most every 12 h, only if `EXPO_PUBLIC_FLAGS_URL` is set (W9) | A plain HTTP GET; the host sees the IP address and user agent | Wherever the JSON is hosted |
| EAS Update | On launch, once updates are configured (W28) | Runtime version, platform, channel, and an **`EAS-Client-ID`**: a random ID generated per install, used to serve updates | Expo (EAS Update) |
| Speech recognition (Voice mode, flags off) | Only while Voice is on | Nothing: recognition is required to run on the device (`requiresOnDeviceRecognition`) | — |
| Share, export, gallery save, feedback email | Only when the user taps them | Whatever the user chooses to share, through the system share sheet, Photos or their own mail app | The app the user picks |
| Analytics | Not collected (no vendor, W17) | — | — |

## App Store Connect: App Privacy

**Default build (crash reporting off):**
- "Do you or your third-party partners collect data from this app?" → **Yes, but only the EAS Update client ID** (see the question below). If Expo confirms that it isn't collection under Apple's definitions, answer **No → "Data Not Collected"**.
- If it counts: **Identifiers → Device ID**. Use: App Functionality. Linked to the user: No. Used for tracking: No.

**If crash reporting is turned on (W18), add:**
- **Diagnostics → Crash Data.** Use: App Functionality. Linked: No. Tracking: No.

Never select Contacts, User Content, Audio Data, Photos or Videos: scripts, recordings and audio never leave the phone unless the user shares them, and user-initiated sharing to another app isn't collection.

**Open question for Delight / Expo:** whether the EAS Update client ID needs declaring. Expo's documentation should be checked at submission time; I can't reach a definitive answer from the code alone.

## Google Play: Data safety

- Does the app collect or share any of the required user data types? **Default build: No** (with the same EAS Update caveat: if declared, **Device or other IDs**, collected, not shared, for App functionality, not optional).
- If crash reporting is on: **App info and performance → Crash logs** (and **Diagnostics**): collected, not shared, App functionality / Analytics, not optional unless the analytics opt-out is extended to crashes.
- Is all data encrypted in transit? **Yes** (HTTPS to Sentry, Expo and the flags host).
- Can users request deletion? **Yes**: everything is on the device; uninstalling deletes it. For crash reports, via the support email (W19), within Sentry's retention.

## Permissions to explain in the listing
Camera and microphone (to record), Photos (add-only, to save videos to the gallery), Speech recognition (Voice mode, on-device). No location, contacts or tracking (location permissions are explicitly blocked in `app.json`).
