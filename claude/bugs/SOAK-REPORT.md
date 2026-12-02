# SOAK REPORT (INT1) - 2026-12-01

Script: `npm run soak` (scripts/soak-all.mjs; run under `flock /tmp/hw.lock`). Worldgen 21, size 1040, pangaea, rulers 2, ALL options
(FULL_HEARTHWILD_FLAGS: methods, realm, forces, fire, languages, civs, settlements, quests, victory, ships, shared routes, tides).
The player founds a hall at the camp and the novice bot plays (Auto work on). Step 0.34 s at normal speed. Tick hooks are timed via
`setTickProfiler` (extensions.ts, off by default). Checkpoints: encode -> JSON -> validate -> decode -> digest compare -> re-save.

## Run: seeds 1,2, 2 game-years (3600 s), checkpoints every 900 s
- simulationErrors: none, both seeds. Crashes: none.
- Save/load round-trip: 4/4 ok per seed (digest identical, option state kept, second-generation save valid).
- Determinism (seed 1, end-state digest): the first 2-year run showed a difference. Cause was the harness: decodeGame at a checkpoint drew
  from the shared seeded Math.random and shifted the run. With the stream protected, checkpointed and uncheckpointed runs are identical
  (1-year check, seed 1). No game bug found.
- Population/food (pop/food by 450 s sample):
  - seed 1: 5/120, 5/79, 9/253, 6/18, 6/4, 6/79, 6/84, 7/278, 1/83 (collapse to 1 person in year 2; food hit 0 in year 1 of the 1-year run).
  - seed 2: 5/120, 5/69, 6/247, 8/900, 18/644, 23/874, 22/807, 28/3258, 28/2640 (healthy).
- Events over the span (per seed 1 / seed 2): quests offered 2 / 3 (completed 0 / 0); hall volunteer parties 5 / 5; civ arrivals 1 / 2;
  methods recorded 3 / 3; victories 0 / 0; fires: harness then counted ids wrongly (fixed to count distinct burning ids; 1-year seed 1 = 1 fire).
- Tick hooks (mean ms per call, 26k calls): forces:buildings 0.029, settlements:incentives 0.025, civs:review 0.009, forces:bridges 0.007,
  methods:core 0.007, quests 0.005, forces:foundations 0.004, settlements:review 0.004, victory 0.003, forces:fire 0.003, forces:roads 0.003,
  ships:yard 0.002, forces:mud 0.001, realm:tick 0.001. All far under the 2 ms budget on average, total hook time ~3 s of ~550 s wall.
  Spikes (max single call): settlements:incentives 52 ms, civs:review 15 ms, forces:buildings 5-10 ms, ships:yard 4 ms, methods:core 4 ms.
  Worth a look if frame hitches are reported (one 52 ms call is three frames at 60 fps), but not a sustained cost.

## Findings / open items (none fixed here, none a crash)
1. Whole-sim step cost dominates, not the hooks: ~30 ms per 0.34 s step with only 5-28 people at size 1040 (about 3 min wall per game-year
   on a shared 2-CPU box). Hooks are under 1% of it. Not an extension problem; a profile of Game.step phases is the next place to look.
2. Seed 1 repro: `node --import ./scripts/game-loader.mjs scripts/soak-all.mjs --seeds=1 --years=2` - the village starves around t=1800 s and
   falls to 1 person by 3600 s with the novice bot. May be the bot or the seed's poor food, not a systems bug; no error raised.
3. No quest completed and no victory path reached in 2 years with this bot (expected for a 5-28 person village); 3 years or a stronger
   player script is needed to exercise completion paths (`--years=` raises the span).
4. Method gains come only to 3 methods per seed in 2 years; fine, but coverage of ladder/ship methods needs a player that builds them.


# BF3 survival soak (2026-12-02) - year 1 / year 2, unguided player

Script: `flock /tmp/hw.lock node --import ./scripts/game-loader.mjs scripts/bf3-survival-soak.mjs --seeds=-1640543864,1,2,7,42 --modes=auto,botauto,bot --years=2`
(one JSON line per run + table). Gen 21, Normal, Full Hearthwild preset (`FULL_HEARTHWILD_FLAGS`), hall placed at the band, step 0.34 s,
encounters answered "greet", demands never answered (the harness has no UI). Deaths are classified by the harness: combat (hit by another
team in the last 30 s), hunger (hunger > 50 when they died), other (illness, injury, age, fire).
Modes: `auto` = Auto work on, nothing else (the BT3 browser run); `botauto` = novice player bot with Auto work on (as soak-all.mjs);
`bot` = the same bot with Auto work OFF, which also gives job orders once a minute through `assignJob` (Food while reserve < 600 s,
otherwise alternating Food/Wood) because without Auto work nobody works until told.

## Before the BF3 fixes (first pass, code at bc509f6 + the trader fix)
- Every Auto-work seed got a war in year 0: tour seed Agaenna t1585, seed 1 Arana t1619 (10 people killed), seed 2 Oruor t1883.
  Cause: rival opportunism ("Hard and up": grievance-free strike on a visibly weaker neighbour, hall conquest, structure intel) was gated on
  `rivalDifficulty().aggression` = difficulty x seeded competence (military). Most Normal worlds have a military-strong rival over 1.3
  (tour Agaenna 1.5, seed 1 Arana 1.45, seed 2 Oruor 1.8, seed 7 Naaru 1.53). Fixed: gates follow the chosen difficulty (`opportunistWorld`).
- Tour seed, bot + Auto work: Agaenna raided at t1492 and declared war "(grievance)" at t1665. Cause: raid eligibility (grievance > .52) and
  early invasion (>= .45) read the facade grievance, which includes the frontier tension built by claims/trespass. Fixed: in the first two
  game years these read only grievance recorded from real acts.
- No-Auto bot without job orders (first harness version): all 5 starve and the game is lost by t1450-1513 on every seed. Villagers with
  Auto work off hold "Waiting for your orders" forever (by design since 11-30); the harness now gives orders.

## After the fixes (current code)
| seed | mode | end Y1 pop / food | end Y2 pop / food | deaths combat / hunger / other | first war (who @ t) | min food | ended |
|---|---|---|---|---|---|---|---|
| -1640543864 | auto | 13 / 351 | 9 / 463 | 5 / 0 / 0 | Agaenna@t3238 | 94 | - |
| -1640543864 | botauto | 13 / 354 | 14 / 605 | 7 / 0 / 0 | Agaenna@t3117 | 99 | - |
| -1640543864 | bot | 9 / 0 | - | 6 / 3 / 0 | Agaenna@t1844 | 0 | lose@t2273 |
| 1 | auto | 10 / 167 | 3 / 616 | 11 / 0 / 0 | Arana@t3117 | 91 | - |
| 1 | botauto | 15 / 1061 | 42 / 2487 | 0 / 0 / 0 | - | 97 | - |
| 1 | bot | 13 / 762 | 17 / 1976 | 7 / 0 / 0 | Arana@t3117 | 106 | - |
| 2 | auto | 13 / 585 | 11 / 710 | 2 / 0 / 0 | Ushaku@t3117 | 92 | - |
| 2 | botauto | (not run) | | | | | |
| 2 | bot | (not run) | | | | | |
| 7 | auto | (not run) | | | | | |
| 7 | botauto | (not run) | | | | | |
| 7 | bot | (not run) | | | | | |
| 42 | auto | (not run) | | | | | |
| 42 | botauto | (not run) | | | | | |
| 42 | bot | (not run) | | | | | |

(The tour seed `bot` row may still be the pre-fix run; see the commit that last updated this table.)

## Findings
1. FIXED (BF3): Auto-work foragers on ground nearer our own hall counted as trespass; one forager pushed Agaenna to war at t509; then every
   automatic defender targeted its people, traders included. Own-stronger ground is no longer trespass; frontier pressure cannot start a war,
   a raid or an invasion of the player in years 0-1; foreign traders/visitors are never automatic targets (scripts/bf3-trader-war.test.mjs).
2. FIXED (BF3): Normal-difficulty rivals acting as Hard opportunists through their competence profile (above).
3. OPEN (design / UI): every seed that keeps a passive player gets an invasion declared at ~t3117 (Normal `first` 2700 s + scouting and
   the 240 s demand window) "because their demand went unanswered". The harness never answers demands; BT3 also reported the demand dialog
   never appeared in the browser pane. The losses in year 2 (tour 5-7, seed 1 7-11, seed 2 2) all come from these invasions. Worth checking
   that the demand is surfaced loudly (and pausable) before the declaration; paying or refusing is the player's choice, not a bug.
4. OPEN: passive Auto work alone (no building decisions) plateaus: tour 13 people, seed 2 13 people, 1 field, ~5 buildings through year 2;
   it never builds huts. The bot (`botauto`) grows (seed 1: 42 people by year 2). Auto work does not plan housing; it plans food/stone only.
5. OPEN: no-Auto `bot` with simple job orders keeps food positive on seed 1 (min 106) but the tour seed went to 0 food at the end of year 1
   in the pre-fix run; re-check with the current code (row above).
