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
(one JSON line per run + table; ~4-7 min wall per 2-year run on the shared box). Gen 21, Normal, Full Hearthwild preset, hall placed at the
band, step 0.34 s, encounters answered "greet", invasion demands never answered (the harness has no UI). Deaths classified by the harness:
combat (hit by another team in the last 30 s), hunger (hunger > 50 at death), other.
Modes: `auto` = Auto work on, nothing else (the BT3 browser run); `botauto` = novice player bot with Auto work on (as soak-all.mjs);
`bot` = the same bot with Auto work OFF that also gives job orders once a minute through `assignJob` (Food while reserve < 600 s, otherwise
alternating Food/Wood), because with Auto work off nobody works until told.

## First pass, before the BF3 rival fixes
- Every Auto-work seed had a war in year 0: tour Agaenna t1585, seed 1 Arana t1619 (10 killed), seed 2 Oruor t1883. Cause: the Hard-and-up
  rival behaviours (grievance-free opportunist strike, hall conquest, structure intel) were gated on difficulty x seeded competence; most
  Normal worlds have a military-strong rival over 1.3 (tour Agaenna 1.5, seed 1 Arana 1.45, seed 2 Oruor 1.8, seed 7 Naaru 1.53).
- Tour seed bot + Auto work: Agaenna raided at t1492 and invaded "(grievance)" at t1665: raid (> .52) and early-invasion (>= .45) checks read
  the facade grievance, which includes frontier tension.
- Tour seed no-Auto bot: invasion at t1575-1966: the first recorded act seeded the pair's recorded grievance from the facade (0 -> 0.78 at t1300).
- No-Auto bot without job orders: all 5 starve, game lost by t1450-1513 on every seed (residents hold "Waiting for your orders").

## Current code (all BF3 fixes)
| seed | mode | end Y1 pop / food | end Y2 pop / food | deaths combat / hunger / other | first war (who @ t) | min food | ended |
|---|---|---|---|---|---|---|---|
| -1640543864 | auto | 13 / 351 | 9 / 463 | 5 / 0 / 0 | Agaenna@t3238 | 94 | - |
| -1640543864 | botauto | 13 / 354 | 14 / 605 | 7 / 0 / 0 | Agaenna@t3117 | 99 | - |
| -1640543864 | bot | 10 / 0 | - | 0 / 10 / 0 | - | 0 | lose@t2481 |
| 1 | auto | 10 / 167 | 3 / 616 | 11 / 0 / 0 | Arana@t3117 | 91 | - |
| 1 | botauto | 15 / 1061 | 42 / 2487 | 0 / 0 / 0 | - | 97 | - |
| 1 | bot | 13 / 762 | 17 / 1976 | 7 / 0 / 0 | Arana@t3117 | 106 | - |
| 2 | auto | 13 / 585 | 11 / 710 | 2 / 0 / 0 | Ushaku@t3117 | 92 | - |
| 2 | botauto | 17 / 739 | 27 / 2976 | 16 / 0 / 0 | Oruor@t3117 | 93 | - |
| 2 | bot | 8 / 0 | 3 / 0 | 5 / 0 / 0 | Oruor@t3117 | 0 | - |
| 7 | auto | 7 / 132 | 10 / 295 | 4 / 0 / 0 | Naaru@t3117 | 81 | - |
| 7 | botauto | 17 / 734 | 34 / 1589 | 1 / 0 / 0 | Armai@t3041 | 146 | - |
| 7 | bot | 13 / 614 | 3 / 1169 | 11 / 0 / 0 | Naaru@t3117 | 105 | - |
| 42 | auto | 12 / 136 | 13 / 462 | 0 / 0 / 0 | - | 57 | - |
| 42 | botauto | 16 / 698 | 29 / 1872 | 0 / 0 / 0 | - | 90 | - |
| 42 | bot | 18 / 643 | 18 / 1232 | 0 / 0 / 0 | Nimila@t3117 | 121 | - |

Rows for seeds 1/2/7 and tour `auto` were run while the later BF3 rival commits landed; those commits change only year 0-1 raid/invasion
eligibility, and none of those rows had a year 0-1 war. The tour `botauto` and `bot` rows were re-run on the final code.

Year 0-1: no war on any seed or mode with the final code (was 3/3 Auto-work seeds plus the tour bot runs before).

## Findings
1. FIXED: Auto-work foragers on ground nearer our own hall counted as trespass; one forager pushed Agaenna to war at t509 and every automatic
   defender then targeted its people, traders included. Own-stronger ground is not trespass; frontier pressure cannot start a war, a raid or
   an invasion of the player in years 0-1; foreign traders/visitors are never automatic targets (scripts/bf3-trader-war.test.mjs).
2. FIXED: Normal rivals acting as Hard opportunists through their competence profile (rivalActivity `opportunistWorld`).
3. FIXED: a new player pair no longer freezes frontier tension into recorded grievance (societyRelations `edit`).
4. FIXED (test): scripts/survival-winter.test.mjs 'two Normal camps' starved at t813 because Auto work is off for new villages (11-30) and
   laborPolicy alone puts nobody to work; the test now turns Auto work on after the scout and water carrier are out. Both seeds end winter
   with 5 people (seed 42 food 970). Not a scout-recall or forage bug.
5. OPEN, biggest cause of death in year 2: on 11 of 15 runs an invasion is declared at ~t3117 (Normal `first` 2700 s + scouting + the 240 s
   demand window) "because their demand went unanswered"; 2-16 combat deaths each (seed 2 botauto 16, seed 1 auto 11, seed 7 bot 11).
   The harness never answers; BT3 reported the demand dialog never appeared in the browser pane. Check that the ultimatum is surfaced loudly
   (and pauses at 1x/8x) before the declaration. Paying or refusing is the player's choice, so not changed here.
6. OPEN, starvation: the no-Auto bot on the tour seed has 0 food at the end of year 1 and loses all 10 people to hunger by t2481 (no war);
   seed 2 no-Auto also sits at 0 food. Its villagers only get Food/Wood job orders (4 fields placed by the bot). Next step: check whether
   manual Food-job workers sow/harvest the bot's fields and what winter food they find; Auto work on the same seed keeps food >= 94.
7. OPEN: passive Auto work alone plateaus at 10-13 people with 1 field and 4-6 buildings through year 2 (never builds housing); the bot
   with Auto work grows to 27-42.
