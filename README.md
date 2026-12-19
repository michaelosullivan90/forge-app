# FORGE — *Built in the off-season.*

A 12-week off-season performance app for adult Gaelic footballers and hurlers, built with Expo (SDK 58), React Native and TypeScript.

> **Prototype.** The training programme and check-in rules are a credible demonstration. They must be reviewed by a qualified GAA strength & conditioning coach before real-world use. FORGE does not diagnose injuries or give medical clearance.

## Run it (Windows)

You need [Node.js LTS](https://nodejs.org) and the **Expo Go** app on your phone (App Store / Google Play — make sure it supports SDK 58).

```powershell
cd forge
npm install
npx expo start
```

Scan the QR code with your phone camera (iPhone) or the Expo Go app (Android). Phone and PC must be on the same Wi-Fi. If they can't see each other (e.g. on a work/college network), use:

```powershell
npx expo start --tunnel
```

Press `w` in the terminal to open a web preview in your browser.

## Checks

```powershell
npm test            # 107 automated tests (wellness rules, programme, sessions & MAS running, GPS, workout)
npm run typecheck   # TypeScript
npm run lint        # ESLint (Expo config)
```

## Where things live

| Folder | What's inside |
|---|---|
| `src/app/` | Screens (Expo Router). `(tabs)/` = Today, Programme, Progress, Profile. Also `onboarding`, `check-in`, `session/[id]`, `workout/[id]`, `test/` |
| `src/data/` | Programme content: `sessionTemplates.ts` (weekly sessions), `conditioning.ts` (session library A–G), `strength.ts` (strength & plyometric progressions), `positions.ts` (position emphasis), `evidence.ts` (evidence register), `exercises.ts`, `phases.ts`, `tests.ts`, `demoData.ts` |
| `src/engine/` | Pure logic: `programme.ts` (builds the 12 weeks), `pathway.ts` (capacity, weekly structure, club days), `scheduler.ts`, `targets.ts` (personal pace targets from a 2 km time trial), `adaptation.ts` (coach's note), `wellness.ts` (check-in rules), `workout.ts`, `progress.ts` |
| `src/engine/__tests__/` | Automated tests |
| `src/state/` | App-wide state (`AppStore.tsx`) and today's plan (`today.ts`) |
| `src/storage/` | Local on-device persistence (AsyncStorage) |
| `src/components/` | Reusable UI, charts, session views |
| `src/theme/tokens.ts` | Colours, spacing, typography |

## Your sessions and MAS running

- **Core sessions** (`src/data/coreSessions.ts`) are transcribed from your coach's sheets, laid out as Warm-up then Superset A/B/C/D. The guided workout runs supersets round by round (A1 → A2 → A3 → rest).
- **Running** (`src/engine/running.ts`): MAS = 1200 m ÷ your 1200 m test time. Intervals (110–120% MAS), aerobic capacity (80–85% MAS) and tempo (70% of max sprint speed, minus the sheet's 7 m allowance) follow your sheets' progressions. Weeks 9–11 hold the week-8 level; week 12 is the retest (an assumption — confirm with your coach).
- **Personalisation** (`src/engine/weekPlan.ts`): position-specific GAA movement blocks on speed days, session choice by position and by what the player wants, and sessions trimmed to about 45 min (35 with "Shorter sessions") without cutting speed work, main lifts or tests.
- **Into the app** (`src/engine/sessionAdapter.ts`) so the guided workout, GPS, check-in and progress all work unchanged.

## Live GPS running

Outdoor running sessions offer **Track with GPS** (or **No GPS** for indoor/treadmill/manual).

- **What it shows:** pace in **min/km** (30-second rolling "current pace" plus average), distance in km, run time and km splits. For long intervals it also shows your target pace range and whether you are faster, on target or slower.
- **Saving:** the run is saved with the session and shows on the completion screen and in Progress history.
- **Foreground only.** FORGE keeps the screen on during workouts. If the phone is locked or the app is backgrounded, the OS stops sending locations. FORGE then records that time as "no usable GPS" and leaves it out of your average pace; it never invents distance. True background tracking would need a custom development build (not Expo Go).
- **Engine:** `src/engine/gps.ts` (pure, tested). **Device side:** `src/state/RunTracker.tsx`. **UI:** `src/components/run/`.
- **Not yet tested on a physical phone outdoors.** Please run the acceptance test on a device.

## Training engine

The full programme design, evidence basis and questions for a reviewing coach are in **`docs/TRAINING_ENGINE.md`**. In the app: *Profile → Evidence* and *Programme → Conditioning session library*.

## Tuning the rules

- Check-in thresholds: `THRESHOLDS` at the top of `src/engine/wellness.ts` (the full decision table is documented in that file's header).
- Scheduling penalties: `PENALTIES` in `src/engine/scheduler.ts`.
- Sets, reps, distances and recoveries per week: `src/data/sessionTemplates.ts`.

Run `npm test` after any change.
