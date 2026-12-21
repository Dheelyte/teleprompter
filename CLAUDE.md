# CLAUDE.md

**At the start of every session, and after the conversation is compacted, read [`docs/PROGRESS.md`](docs/PROGRESS.md) and the current stage in [`docs/PLAN.md`](docs/PLAN.md) before doing anything else, then carry on from where the work stopped.**

- Plan (product, architecture, stages): [`docs/PLAN.md`](docs/PLAN.md)
- State of the work, decisions, assumptions, "Waiting on Delight": [`docs/PROGRESS.md`](docs/PROGRESS.md)
- ADRs: [`docs/decisions/`](docs/decisions/) · Device checklists: [`docs/qa/`](docs/qa/)
- Update `docs/PROGRESS.md` before stopping for any reason.

## Commands

```bash
npm run typecheck      # tsc --noEmit (strict)
npm run lint           # eslint, zero warnings
npm run format:check   # prettier
npm test               # jest
npx expo install <pkg> # add Expo modules (never plain npm for expo-*)
npx expo-doctor
```

This machine has no Android emulator, no `gh` CLI and no EAS login (as of 2026-12-21): device work goes on the "Waiting on Delight" list.

## Standing rules

1. **Check APIs before you use them.** Libraries change fast. Read the TypeScript definitions in `node_modules/<pkg>/build/*.d.ts` or the official docs before you use any API, and don't use deprecated ones.

   Example as of December 2026 (Expo SDK 58): in `expo-media-library`, `saveToLibraryAsync` and `createAssetAsync` are deprecated and throw at runtime. Use the newer `Asset`/`Album` API instead.

2. **Versions.** Use the latest stable Expo SDK. Install Expo modules with `npx expo install`. If that can't reach the network, pin the versions listed in `node_modules/expo/bundledNativeModules.json`.
3. **Dependencies.** Keep them few. Each native dependency adds download size, build time and upgrade work. Give a one-line reason for every new dependency in the commit message.
4. **TypeScript strict mode.** No `any` and no `@ts-ignore` without a comment saying why.
5. **Scrolling runs on the UI thread** (Reanimated shared values and frame callbacks). The JS thread is busy with recording callbacks and speech matching, so scrolling driven from JS will stutter. Never re-render the script text every frame or for every recognised word.
6. **Never lose the user's work.**
   - Save scripts automatically.
   - Keep database writes atomic.
   - Never delete a recording unless the user explicitly asks.
   - Every schema change ships as a new migration. Never edit a migration that has already shipped, and test upgrading from every schema version that has been released.
7. **Privacy.**
   - Script text, audio and video stay on the phone, unless the user shares them or I approve a change listed in section 7 (such as cloud speech recognition).
   - Crash reports and analytics contain no script text, transcripts, file names or media.
   - Keep Sentry's session replay and screenshot attachments turned off.
8. **Secrets.** Never commit secrets. Use EAS environment variables and a git-ignored `.env`.
9. **Translation.** Put every user-facing string through i18n from day one, even though English is the only language at launch. Scripts written in right-to-left languages must display correctly. A fully mirrored right-to-left interface can wait until we add an interface language that needs one.
10. **Accessibility.**
    - Every control has an accessibility label.
    - Touch targets are at least 44 pt on iOS and 48 dp on Android.
    - Respect the system font size everywhere except the prompter text itself.
    - Colour contrast meets WCAG AA.
    - Respect Reduce Motion.
11. **Tests.**
    - Write unit tests (Jest) for all logic.
    - Write Maestro flows for the critical paths.
    - Write tests in the same stage as the code they cover.
    - Run Maestro on an emulator if this machine has one. Otherwise, tell me how to run it.
12. **Git and review.**
    - Use one branch per stage or checkpoint, with small commits and clear messages. Never rewrite history on `main`.
    - Split large stages into checkpoints that I can test on their own. Stages 3 and 5 need this.
    - End each stage or checkpoint with a pull request whose description is the end-of-stage report (section 6). Once CI passes, merge it yourself, start the next branch from the updated `main` and carry on. I'll review merged work as I go and send fixes back as new tasks.
13. **Releases are mine.** Never do any of these without my explicit go-ahead: publish an EAS Update that testers or users would receive, submit a build to a store or testing track, change store settings, or push to `main` directly. They reach people's phones, so the call is mine. Get everything else ready, add the step to the "Waiting on Delight" list and carry on with other work. Stage 0 enforces this with deny rules.
14. **When in doubt, don't stall, and don't guess silently.**
    - If something is unclear, take the most reasonable reading, record it in `docs/PROGRESS.md` as an assumption I can overturn, and carry on.
    - If a requirement can't be met, never lower it quietly: record what you did instead and why, and flag it in the stage report.
    - If you disagree with part of this plan, say so in the stage report and give your reasons.

## Conventions

- Routes don't hold logic. They call feature hooks.
- Each feature exposes a single `index.ts`. Features don't import each other's internals.
- Camera, speech, analytics and crash reporting sit behind adapters, so a library can be swapped without touching screens.
- The recording flow is a typed reducer with explicit states (`idle → permissions → ready → countdown → recording → stopping → review`, plus `error`). Every transition is logged as a breadcrumb, using state names only.

- Path alias `@/` → `src/`. Features import other features only via `@/features/<name>` (lint-enforced).
- Lab code lives in `src/features/lab` and is only `require`d when `EXPO_PUBLIC_LAB=1` (development profile).
- Reanimated shared values: use `.get()`/`.set()` outside worklets (React Compiler lint).
