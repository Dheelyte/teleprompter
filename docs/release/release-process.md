# Release process

**Releases are Delight's** (rule 13). Everything below up to "Delight" steps is prepared; the store and update actions are run by Delight.

## Versions
- `expo.version` in `app.json` is the user-visible version (semver). Build numbers are remote and auto-incremented by EAS (`appVersionSource: remote`, `autoIncrement` in `beta` and `production`).
- **Runtime version policy: `fingerprint`.** The runtime version is a hash of everything native (native dependencies, config plugins, `app.json` native fields). An EAS Update is only delivered to builds with the same fingerprint, so a JS update can never reach a binary it's incompatible with. Any native change automatically needs a new store build.
- Updates are checked on launch and **applied on the next launch** (`fallbackToCacheTimeout: 0`), so nothing changes mid-recording.

## Channels
| Build profile | Channel | Who |
|---|---|---|
| development | development | Delight + developer (Lab on) |
| preview | preview | internal ad-hoc installs |
| beta | beta | TestFlight internal / Play internal track |
| production | production | the stores |

## Shipping a store release
1. `main` green (typecheck, lint, format, tests). Device checks for the stage signed off by Delight.
2. Bump `expo.version`; write `docs/release-notes/<version>.md`.
3. **Delight:** `eas build --profile production --platform all`.
4. Record sizes (`docs/release/budgets.md` §2).
5. **Delight:** submit (`eas submit --profile production`, or upload manually).
6. **Play:** staged rollout **5% → 20% → 50% → 100%**, at least 24 h per step.
   **App Store:** **phased release** (Apple's automatic 7-day ramp: 1%, 2%, 5%, 10%, 20%, 50%, 100%); pause it if needed.
7. **Gate for each step:** crash-free sessions **≥ 99.8%** (Sentry once W18 is on; otherwise Play Console's Android vitals and App Store Connect crashes) and no new top crash. Below the gate: halt the rollout and follow the runbook.

## Shipping an EAS Update (JS-only fix)
1. The change must not touch native code or config. If the fingerprint changes, it needs a store build instead.
2. **Delight:** publish to `preview` first, check on a device, then to `production`. Use `--rollout-percentage` to start small (e.g. 10%) where the plan allows.
3. Watch crash-free sessions for 24 h before going to 100%.
