# Age rating answers and screenshot plan (drafts)

## Age rating
**Apple (App Store Connect questionnaire):** "None" for every content category (violence, sexual content, profanity, drugs, gambling, horror, medical, mature themes, contests). Unrestricted web access: **No**. User-generated content shared with others in the app: **No** (scripts and videos are private; sharing happens through other apps). Expected rating: **4+**.

**Google Play (IARC questionnaire):** category **Utility / Productivity**. Answer **No** to violence, fear, sexuality, gambling, language, controlled substances, crude humour, user interaction or sharing between users, sharing of location, and digital purchases (until a business model is decided). Expected: **Everyone / PEGI 3**.

## Screenshot plan
Sizes: iPhone 6.9" (1320×2868) and 6.5" (1284×2778); iPad only if tablet support is added. Android phone 1080×1920 or higher (2–8 images), plus a 1024×500 feature graphic.

Use a sample script with neutral, inclusive content, and real people on camera only with written consent; or an illustrated person.

| # | Screen | Caption (≤ 30 characters) |
|---|---|---|
| 1 | Recorder, front camera, text at the top under the lens | Look at the lens, not the page |
| 2 | Prompt only, large white text on black | Smooth scrolling at your pace |
| 3 | Display settings sheet over the live text | Make the text yours |
| 4 | Back camera with the bottom strip | Film others with the back camera |
| 5 | Review with Save / Share | Save, share or try again |
| 6 | Library with several scripts | All your scripts, saved as you type |
| 7 | (If Voice ships) Voice badge "Following your voice" | Scrolls as you speak |
| 8 | Privacy screen from onboarding | Your words stay on your phone |

Capture from a release build with the status bar cleaned up (iOS Simulator: `xcrun simctl status_bar booted override --time 9:41 --batteryLevel 100`; Android: demo mode via `adb shell settings put global sysui_demo_allowed 1`).
