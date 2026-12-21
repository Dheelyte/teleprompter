# ADR 0004: Switching feature flags without a store release

- **Status:** Proposed (2026-12-21). Needs Delight to pick where the JSON is hosted.

## Proposal

`src/lib/flags.ts` holds compiled defaults (all off). At launch it applies the last cached remote values and, at most every 12 hours, fetches a small public JSON file (`EXPO_PUBLIC_FLAGS_URL`), e.g.:

```json
{ "voicePromptOnly": true, "voiceRecording": false }
```

- New values apply on the **next launch**, so a flag never flips mid-recording.
- Unknown keys and wrong types are ignored; offline or bad JSON keeps the cached values.
- The file costs a few hundred bytes per 12 h, which matters on expensive mobile data but is negligible.
- Hosting: any static host Delight controls (GitHub Pages, S3/CloudFront, Firebase Hosting). No vendor SDK is added.
- Voice mode has two flags (`voicePromptOnly`, `voiceRecording`), as Stage 5 requires.

## Alternatives

- **EAS Update** to change a constant: works, but every flip is a release (rule 13) and ships a whole bundle.
- **Vendor flag service** (LaunchDarkly, Statsig, Firebase Remote Config): more features, but adds an SDK and a data processor to disclose.

## Open points

- Until a URL exists, flags stay at the compiled defaults (off).
- Percentage rollouts are not supported; add a `rolloutPct` plus a random per-install bucket later if needed.
