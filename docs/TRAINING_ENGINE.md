# FORGE Training Engine — Coach Review Document

**Status:** demonstration programme. It needs review by a qualified GAA strength & conditioning coach before it is marketed as an elite or validated programme. Everything here can be changed in code. Each section names the file.

## 1. Evidence basis and its limits

- This is based on a **targeted evidence check** (journal abstracts, PubMed and university repository records, October 2026). It is **not a systematic review**. Full texts were not read for every paper.
- Each rationale in the app is tagged **Peer-reviewed**, **Coaching practice** or **FORGE design choice** (`src/data/evidence.ts`, in-app *Profile → Evidence*).

**Peer-reviewed sources used:**

| Source | Used for |
|---|---|
| Malone et al. 2016, JSCR (Gaelic football positional GPS) | Midfield runs most; middle three lines show the largest second-half drop |
| Collins et al. 2018, JSCR; Young et al. 2019, PLoS One (hurling) | Midfield and half lines > full lines (line-level only) |
| Buchheit & Laursen 2013, Sports Med | HIIT variable manipulation |
| Bishop, Girard & Mendez-Villanueva 2011, Sports Med | Repeated-sprint training: single-sprint speed plus intervals at ~80–90% VO2max |
| Bellenger et al. 2015, Eur J Appl Physiol | A 2 km time trial approximates maximal aerobic speed (MAS); validated in Australian football, not GAA |
| Suchomel, Nimphius & Stone 2016, Sports Med | Importance of strength |
| van Dyk et al. 2019, BJSM | Nordic programmes associated with ~half the hamstring injury rate; a later reappraisal calls it inconclusive |
| Harøy et al. 2019, BJSM | Copenhagen adduction programme: 41% lower risk of reported groin problems (soccer) |
| Malone et al. 2017, JSAMS | Chronic load and maximal-velocity exposure associated with lower injury risk (single squad, observational) |
| Ramirez-Campillo and colleagues (several reviews) | Plyometric training improves jump and sprint performance in team sports |

**Known gaps:**
- No GAA goalkeeper GPS data was found.
- Hurling evidence is line-level only.
- There are no universal intercounty fitness standards, and the app shows none.
- Percent-of-MAS targets and all set/rep/contact numbers are coaching convention or FORGE choices.

## 2. Structure (`src/data/phases.ts`)

| Weeks | Block | Emphasis |
|---|---|---|
| 1–3 | Base | Tests (wk 1), easy aerobic plus controlled tempo, technique lifting (3–4 RIR), short accelerations, landing skills |
| 4–6 | Develop | Aerobic intervals, heavier strength (4–6 reps), build-ups and first flying sprints; **wk 6 unload (~60% volume) + 2 km time-trial retest** |
| 7–9 | Intensify | 30/30 then 15/15 at ~100–110% MAS, repeated efforts (wk 9), heavier low-rep strength, reactive plyos (Performance only) |
| 10–12 | Express | Repeated sprints for ready athletes, otherwise repeated efforts; **taper: wk 11 ~75%, wk 12 ~60% volume**; retest wk 12 |

**Progression rule:** for each quality, only one main variable changes week to week. Strength sets rise first, then load, then reps drop. Intervals add a rep *or* lengthen reps, never both. Repeated efforts add a set *or* shorten recovery.

## 3. Starting level vs capacity (`src/engine/pathway.ts`)

- **Capacity** (low / moderate / high) = recent running base + fitness, capped at moderate for novices. **Capacity sets running volume.**
- **Pathway** (Club Development / Performance) sets:
  - exercise complexity (goblet → back squat; DB → barbell);
  - the plyometric ceiling: Club stops at jumps and bounds, and reactive work is Performance and non-novice only;
  - access to true repeated sprints: Performance, non-novice, capacity ≥ moderate.
- A Performance player with a low running base gets the **same** running volume as a Club player with a low base. A test asserts this.

## 4. Weekly structure (`src/engine/pathway.ts`, `scheduler.ts`)

- The default is **4 FORGE sessions**. Players pick 3–6, capped by pathway and experience.
- **Session order as days are added:**
  1. Speed + lower strength (high)
  2. Conditioning (high)
  3. Aerobic run + upper body (moderate)
  4. Strength & power (moderate)
  5. Easy run (low)
  6. Recovery (low)
- **Demanding-day budget** (including club training) is 2 per week, or 3 for strong-base Performance athletes. Club days fill the budget first, so FORGE drops its own conditioning day if needed. Extra days never add hard sessions.
- **The scheduler:**
  - penalises back-to-back demanding days (club days included);
  - penalises a speed day straight after conditioning or club training;
  - never schedules on club days;
  - warns when the player's days force back-to-back demanding sessions.
- **3-session weeks** move hip and hamstring work (RDL/trap-bar + Nordic) into the aerobic/upper day, so every strength quality is still trained.
- The Programme screen shows 3/4/5-session alternatives the player can switch between.

## 5. Conditioning library (`src/data/conditioning.ts`)

| Group | Session type | Key prescription |
|---|---|---|
| A | Easy aerobic | Talk test, 20–45 min by capacity; low-impact alternative listed |
| B | Controlled tempo | 100 m @ ~70% of *top speed*, 45 s walk; effort-based, never MAS-based |
| C | Aerobic intervals | 3–4 min @ 7–8/10 (85–90% MAS when known), 90 s jog |
| D | High-intensity intervals | 30/30 (100–105% MAS) → 15/15 (105–110% MAS); end the set after 2 missed targets |
| E | Speed | Acceleration 10–20 m (60–90 s recovery), build-ups 85–95%, flying sprints (180 s), deceleration/COD |
| F | Repeated efforts and sprints | Repeated efforts: 25 m, game-like starts, 25–30 s recovery. Repeated sprints: 6 × 30 m every 25 s (ready athletes only). Goalkeeper explosive work |
| G | GAA field options | Optional alternatives with the stated caveat that small pitches may give little high-speed running |

**Personal targets** (`src/engine/targets.ts`): MAS = 2000 m ÷ the latest 2 km time-trial time, within a plausible range of 3.0–6.5 m/s. With no time trial, targets stay effort-based.

## 6. Strength and power (`src/data/strength.ts`)

- **Every week covers:**
  - knee-dominant (goblet/back squat)
  - hip-dominant (RDL/trap-bar)
  - unilateral (split squat/RFESS)
  - hamstring (Nordic plus bridge or single-leg RDL)
  - calf/soleus (bent-knee → loaded single-leg)
  - adductor (Copenhagen, short → long lever)
  - upper push and pull
  - trunk
  - power (med-ball throws, KB swing or trap-bar jump)
- **Main-lift scheme** (Club / Performance): wk 1–3 at 8/6 reps, 3–4 RIR → wk 4–9 at 6→4 / 5→3 reps, 2–3 then 1–2 RIR → wk 10–12 at 3–4 / 2–3 reps moved fast. Nothing goes to failure.
- **Plyometrics:** stage 1 landing → stage 2 jumps and bounds → stage 3 reactive (Performance, non-novice; drop jumps for advanced only). Contact count is shown, at roughly 30–55 contacts per session (fewer in unload and taper weeks).
- **Nordics:** 2 × 3 → 3 × 6 by week 5, then maintained. They go on the strength & power day, away from the speed day where possible.
- **Hurling extras:** band external rotation, farmer's carry, an extra rotational-throw set (coaching practice).

## 7. Position emphasis (`src/data/positions.ts`)

| Role | Change (football) | Evidence |
|---|---|---|
| Goalkeeper | ~0.6× conditioning; explosive lateral work from wk 7; short accelerations; no flying sprints | Coaching reasoning only |
| Full-back line | 0.9× conditioning; deceleration/COD block | Volume peer-reviewed; COD reasoning |
| Half-back / half-forward | 1.05× conditioning; +1 repeated-effort set wk 9–10 | Peer-reviewed demands |
| Midfield | +1 aerobic interval (wk 4–5), +2 HIA reps (wk 7–8) | Peer-reviewed |
| Full-forward line | 0.9× conditioning; +1 acceleration and top-speed rep | Volume peer-reviewed; speed reasoning |

Hurling uses the same lines with smaller differences. The lifting foundation is identical across positions; a test asserts this.

## 8. Individualisation and adjustment

- **Onboarding** sets: sport, position, experience, fitness, running base, goal (including body composition, with the note that nutrition and energy balance drive it), equipment, available days, club days, preferred sessions and limitations.
- **The daily check-in rules engine** is unchanged (`src/engine/wellness.ts`).
- **Each session has a target effort (RPE).** The completion screen compares the athlete's rating with it.
- **Coach's note** (`src/engine/adaptation.ts`) looks at the last 7 days:
  - pain or illness flag → pause progression;
  - ≥ 2 recovery check-ins → reduce;
  - ≥ 2 sessions rated ≥ 2 points above target, or < 50% adherence the previous week → hold;
  - ≥ 2 sessions ≥ 2 below target → may add load;
  - too little data → says so instead of guessing.
- It advises only. It never changes the plan silently.

## 9. Questions for the reviewing coach

1. Are the demanding-day budget (2, or 3 for strong-base Performance) and the treatment of club sessions appropriate for your players?
2. Are the week 4 aerobic-interval volumes (4–6 × 3 min) and week 8 15/15 volumes (2 × 10 to 3 × 12) right for club-level adults?
3. Should repeated-sprint sets be more restricted (e.g. only after a satisfactory week 6 test)?
4. Goalkeeper and hurling-role changes are reasoning-based. What would you change?
5. Nordic and Copenhagen volumes, and their placement relative to sprint days?
