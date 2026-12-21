# Stage 6 device checks: accessibility, dark mode, right-to-left

Run with **VoiceOver** (iPhone: Settings → Accessibility → VoiceOver) and **TalkBack** (Android: Settings → Accessibility → TalkBack). For each screen: swipe right through every element, then double-tap the main actions. Report anything that is silent, unclear, out of order, or can't be reached.

Automated already: every themed text colour pair meets WCAG AA in light and dark (`src/ui/__tests__/contrast.test.ts`); touch targets use `MIN_TOUCH` (48).

## Per screen
| Screen | Check |
|---|---|
| Onboarding | "Step 1 of 3" is read; Skip, Next, Back, Try the sample script all reachable and labelled |
| Library | Search field labelled; each script reads title, word count and reading time; "More actions" offers Duplicate/Delete without swiping; empty state read |
| Editor | Title and text fields labelled; save status announced ("Saved"); Prompt only / Record read as disabled when empty |
| Recently deleted | Each item reads days left; Restore / Delete for good reachable; confirmation dialog read |
| Prompter | Surface reads Play/Pause (or "Drag the text to move" in Manual); Manual/Auto/Voice read as a radio group with the selected one; − / + read "Slower"/"Faster" and the speed; Display settings steppers are adjustable (swipe up/down) and read their values |
| Recorder | Permission screen read before any system prompt; Record/Stop, Switch camera (disabled while recording, says why), countdown number and Cancel, elapsed time, warnings read as alerts; the back-camera strip handle is adjustable (swipe up/down moves it top/bottom) |
| Review | Save / Share / Delete / Re-record / Done reachable; "Saved to your gallery" announced; remove-copy offer read with its switch |
| Recordings | Each recording reads script, date, length, size; Select mode reads checkboxes; bulk delete confirmation read |
| Settings | Headings navigable by the rotor/headings; every switch and segmented control labelled; Licences list readable |

## System settings
- **Larger text** (largest accessibility size): every screen except the prompter text itself still fits and scrolls; nothing truncated that matters.
- **Reduce Motion** on: prompter controls appear without animation.
- **Dark mode** on and off: no unreadable text, no white flashes between screens. Recorder and review stay dark in both (by design, for the camera).
- **Bold text** (iOS) and **High contrast text** (Android): no clipped labels.

## Right-to-left scripts
1. New script, paste Arabic text (e.g. `مرحبا بكم في التطبيق. هذا نص تجريبي للقراءة.`) and Hebrew text in a separate paragraph.
2. Editor: the text starts on the right.
3. Library: the preview line starts on the right.
4. Prompt only: each paragraph is right-aligned with "Follow text" alignment; "Centre" centres it; mirror mode flips the whole thing for glass.
5. A script mixing an English paragraph and an Arabic paragraph: each paragraph keeps its own direction.
6. Interface stays left-to-right (English only for now; a mirrored interface waits for an RTL interface language, rule 9).
