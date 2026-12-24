# BT7 browser verification (main eb92987, 2026-12-02)

Setup: built-in browser pane (hidden, no screenshots; everything from `__engine.game` state). Menu > New game > ticked "Full Hearthwild (all new systems)" (all 14 option checkboxes became checked) > Begin; Auto work turned on at t=0.5 through the in-game toggle. Menu defaults left as they were: difficulty Normal, map type "Surprise me" (resolved to layout/preset `continents`, `randomLayout:true`), size Large 2.25x = 1560, year length Classic 1800 s.
Engine state: `seed 1760383591`, `worldOptions {layout:'continents', preset:'continents', randomLayout:true, size:1560, mapgenVersion:1, geologyVersion:1, forestEcologyVersion:1, mountainVersion:1, openingSiteVersion:2, rulersVersion:2, tideVersion:2, tideVersion:2}`, growthPolicy `welcome`, laborPolicy `balanced`, 6 tribes (player 0, rivals 1,2,4,5, sea raiders 3).
Time driven with `game.step(0.34)` loops (7-28 s wall each; `step()` clamps dt to ~0.34). Reached t=8992 (year 5 ends at 9000). Sim speed: 25 sim s per wall s at t<200, 15 at t1650, 5-9 from t3400 on (pop 25+). `simulationErrors` stayed empty. No pause: `state.paused` was never set by the sim after t0 (the single count is my own initial pause).
The page needed a re-open once (pane disconnected after clicking Begin; Begin click must be deferred with `setTimeout`, then wait ~15 s for world generation).

## Verdicts

| Item | Verdict |
|---|---|
| BT6-1 stone deadlock (stone 0, no quarry, 2 stuck foundations) | NOT reproduced in the same form. Stone 0 at t1154-1345, then a quarry is built (t~1300), stone 36..454. No foundation stuck, `unf` empty at every 600 s mark. |
| BT6-2 water 0 / thirsty | NOT reproduced: water 24..210 L all run, `waterShortageSeconds` 0, thirsty 0. No well built (none needed here). |
| BT6-3 defence: barracks/towers | FAIL, see BT7-1 (barracks never placeable in age 0) |
| AUTO3 arming | PARTIAL: militia armed 6-8 (idle at the hearth), flips 8 -> 0/1 -> 8 about every 300-600 s. No campaign ever targeted the player, so no real defence test. |
| AUTO3 meetings not pausing | NOT EXERCISED: no neighbour encounter in 9000 s on this seed (no modal, `paused` never set). |
| FOOD1/FOOD2 growth | FAIL, see BT7-2 (pop 17 frozen t1786-2573 and 26 frozen t3750-5000, 35 frozen t6950-8400, 1 hearth the whole game) |
| FOOD2 landing party provisions | NOT EXERCISED: `civs.arrivals = 0`, no landing in this run. Only the exile party offers (offers at t4232, auto-"refused exile party", unrest +8 at t4538). |
| Wars declared | None against the player. One rival-vs-rival campaign (team 1 on team 2, "weakness", withdrawn t3134 "Peace was made"). |

## Findings, ranked

### BT7-1 (HIGH) Auto never builds the barracks: "Clear span 8.2 m is too wide" at age 0
- Repro: seed 1760383591, options above, Auto on, step to t=3553 (any time after adults >= 8, t>=1345). Then in console: `g=__engine.game; h=g.campOf(0); [0..40].map(()=>g.findOpenSpot(h.x,h.z,'barracks',0))` returns null 40 of 40 times, while `findOpenSpot` for hut/hearth/well/warehouse/watchtower/farm/smokehouse/oven returns spots.
- Cause (placementIssue): `g.placementIssue('barracks',190,346,0)` = "Clear span 8.2 m is too wide: 6 m is the widest post and thatch roof your builders can raise - learn timber frame or build smaller" (also at (210,332), (200,300)); other candidates fail on slope ("Too steep for a building this large") or water. Barracks footprint is 8.8 x 8.2 (constants.ts:172, `age: 0`), so with Full Hearthwild's span rule it cannot be raised until timber frame is learned. `autoDefenceBuildWants` pushes 'barracks' every review (A>=8 and t>=1080 on normal) and `planAutoGrowth` silently skips it (`findOpenSpot` null). Watchtower is not in `buildOptions` at age 0 either.
- Result: 0 barracks, 0 towers for 9000 s. Defence is only the 6-8 militia (spears/bows). Wood stood at 3500 the whole time.
- Headless test: with Full Hearthwild world options, `placementIssue('barracks',x,z,0)` contains "Clear span" for every x,z near the hall when no timber-frame knowledge is held; assert `autoDefenceBuildWants(g,0)` does not include 'barracks' (or the planner learns/queues the knowledge).

### BT7-2 (HIGH) Auto growth freezes on raw tubers: one hearth for 17-38 people, population stalls, repeated famine
- Evidence series (600 s): t1800 17/25, hearth 1; t3000 18/25; t3600 25/30; t4200 26/30 food 129; t4800 26/30; t5400 31/35; t6000 food 1; t7200 35/40 food 68; t7800 food 0 and `hungry` 35; t8400 35/40. Hearths stayed at 1 for the whole run; huts 4 -> 8, farms 6 (all tubers).
- Raw backlog snapshots: t3021 tubers 606 vs ready (berries+meat+smoked) ~160; t4688 tubers 770 (ready ~170); t6361 tubers 601; t8350 tubers 682. `autoGrowthWants` FOOD1 branch counts only `fish + grain` (`raw=(lots.fish||0)+(lots.grain||0)`, autoGrowth.ts) so tubers never earn a second hearth. Births need `reserveSeconds >= 480` of ready food (sim.ts attemptBirth) and housing only needs 240, so pop sits at 17-18 for 800 s then lurches up when a harvest lands.
- Famine cycle: all 6 fields are tubers sown within 40 s of each other (t5402-5437, again ~t7100), ripen ~930 s later. Food 0 from t6074 to t6340 (31 hungry, 0 deaths, hp 98-100%) and again t7316 to ~t8115 (35 hungry, hp 99-100%, "Year 4 in review: 2 deaths · 3 arrivals"). During both, 23-33 people are on `food`, 5-7 of them "Searching unknown ground for food" / "Lost the trail - finding reachable food" (wild forage exhausted around the village).
- Repro: seed 1760383591, Auto on, step 0.34 to t=3021: assert `tribe.foodLots.tubers > 500`, hearths == 1, pop == 18, then step to t=6200 and assert `tribe.food < 10` and `hungry == pop`.

### BT7-3 (MED) Auto labour policy keeps 12-21 people on `wood` with 3500 logs in store while food hits 0
- t5880-7200: wood 2454 -> 3656, jobs `food 7-14, wood 12-18` while food fell 243 -> 0. At t7178 the wood workers' reasons: 5 "Working: wood", 3 "Warming up", 4 "Stores full of wood - build a storehouse" (stockCap 1466 vs wood 3656: wood is over the cap). Autumn/winter t8827: 16 "Warming up by the lit hearth" + 4 "Stores full of wood", `idle` 17 (job wood, order hold). Auto builds a storehouse only on food fill (`t.food >= planned*0.75`), so a wood overflow never gets one; 6 warehouses of the 10 allowed.
- Also: stone 213 -> 454 unused (no building wants stone besides hut/hearth), copper 1 gatherer.

### BT7-4 (LOW) Armed civilians oscillate and idle
- Armed count 6-8 at t1800-3600, 0 at t4200, 8 at t4800, 1 at t6000, 8, 1, 8... Between calls they stand at the hearth ("Armed civilian - ready to defend or raid", "Processed batch delivered; ready for village work") while the village is short of food workers (8 of 17 people not on a job at t1786, 12 of 25 at t3553). No threat existed in this seed.

### BT7-5 (LOW) Stale `pregnantUntil` on 4 workers
- t2443: units 5427/5428/5429/5750 carry `pregnantUntil` in the past (-909..-241 s) and 5426 +67 s; birth gate was reserve < 480, so the flag is never cleared (`takeMother` only runs on a successful birth). Harmless for `isPregnant`, but each birth round picks the same first eligible woman.

## Not reached / not tested
- Any rival campaign against the player (so AUTO3 alarm, arming reaction, peace messengers untested).
- Neighbour encounter modal (AUTO3 auto-greet): no encounter occurred.
- FOOD2 landing party provisions: no landing; covered only by `scripts/food2.test.mjs`.
- Real-time (non-stepped) behaviour and screenshots (pane hidden).

## Minimal repro recipe for a headless test
`seed 1760383591`, `worldOptions` as above (Full Hearthwild, continents, size 1560, normal), `autoWorkEnabled = true` at t0 via `setAutoWork(true)`, loop `game.step(0.34)`:
- t=1154: stone 0, 1 hut, 3 warehouses, no quarry; t=1345: quarry finished, pop 10.
- t=1800: pop 17, hearth 1, hut 4, barracks 0. `findOpenSpot(campOf(0).x, campOf(0).z, 'barracks', 0) === null`.
- t=3021: tubers 606, hearths 1, pop 18.
- t=6074: food 4, hungry 31; t=7316..8115: food 0, hungry 35.
