# Runbook: hotfixes, rollbacks, crash triage

Release actions (store submissions, EAS Update publishing, rollouts) are **Delight's**. The developer prepares the fix and the exact commands.

## 1. Something is wrong in production: first 15 minutes
1. **Halt the spread.** Play Console → the release → *Halt rollout*. App Store Connect → *Pause phased release*. EAS Update: stop the rollout (see §3).
2. **Size it:** affected versions, platforms and devices; crash-free sessions; first-seen time (did it start with a release or an update?).
3. **Is data at risk?** Scripts lost or recordings deleted means top priority. The app never deletes recordings on its own (rule 6), so check for any new code path that does.
4. Post a short status to the team: what, who's affected, what's halted, next update time.

## 2. Hotfix
- **JS-only bug** (the fingerprint doesn't change): fix on a branch from the released tag → tests → `preview` update → check on device → `production` update at 10% → watch → 100%.
- **Native bug or native dependency:** fix → new store build (`production`) → expedited review if needed (App Store: *Request expedited review*) → staged rollout from 5%.
- Always add a regression test for the bug before closing it.

## 3. Rolling back an EAS Update
- Republish the previous good update to the channel: **Delight:** `eas update:republish --group <previous-group-id>` (find the ID with `eas update:list --branch production`). Or roll back to the binary's embedded bundle: `eas update:roll-back-to-embedded --branch production`.
- Phones pick up the rollback on their next launch and apply it on the launch after that (because updates apply on the next launch).
- A store binary can't be rolled back: halt the rollout and ship a fixed build with a higher build number.

## 4. Triaging Sentry alerts (once W18 is on)
| Signal | Action |
|---|---|
| Crash-free sessions < 99.8% for a release | Halt the rollout; treat as an incident (§1) |
| New issue in the latest release, > 1% of sessions | Fix within the current cycle; hotfix if it affects recording or saving |
| Issue tagged `recording_failed` / `take_finalize_failed` breadcrumbs | High priority: a user may have lost a take. Check whether the launch sweep adopted it |
| OOM / ANR on low-end Android | Profile (docs/release/budgets.md §3); usually long scripts or the camera preview |
| Low-volume, old versions | Resolve as "fixed in vX" once the fix ships |

Crash reports never contain script text, transcripts or file names. Don't ask users to send their scripts; ask for steps and the app version (Send feedback adds version, model and OS).

## 5. Contacts and access
- Store consoles, EAS, Sentry: Delight (owner).
- Support inbox: W19.
