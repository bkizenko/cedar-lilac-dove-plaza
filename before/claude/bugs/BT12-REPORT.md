# BT12 browser re-verification (main beda1b6: PERF2, AUTO7, PLAY2, CLOTH2; 2026-12-03)

Release check: `/__hearthwild_health` returned `{"service":"hearthwild-play","release":"2026-12-03T08-30-45-191Z"}` (expected). Hard reload loaded `assets/index-BBnOoO4R.js`; the game renders, no error screen. Console: only the old `Vgt is not a function` entries tagged "(from an earlier page load)"; no new errors in the final tab; `simulationErrors` empty in every game.

Method: built-in pane. `tabs_context` said "hidden" the whole run, but screenshots worked from the middle of the run on (the first ones were grey), so wall-time figures are indicative only. Both games through Menu > Start screen > New game > "Full Hearthwild" checkbox > Begin your settlement, seed injected by wrapping `Game.prototype.reset` (state.seed confirmed 178642132 / -1533393147). Time driven with `game.step(0.34)` loops (MessageChannel-pumped async loop for Game A). Harness caveats: Game A Auto clicked on the HUD button (autoWorkEnabled true). Game B: selection set by `unit.selected` + `engine.assignJob`, buildings by `findOpenSpot` + `placeBuilding`, my policy re-placed huts/fields each time the tip text was present, so it OVER-BUILT (14 huts and 17 fields for 46 people; harness artefact, not a game bug). Test cultivation pressed by DOM click (worked this time). Meeting cards dismissed with "Part as friends". A first sync harness loop hung the page when a meeting card paused the sim (my loop, not a game bug); that Game B attempt was lost and redone.

## Verdict table

| Item | Status |
|---|---|
| Page loads / release | FIXED/OK |
| Console / simulationErrors | CLEAN |
| Auto: year 5 reached | YES, t=7824 (Y5 summer), pop 35/35, seed 178642132 (second attempt) |
| Auto: first attempt same seed | **WIPED OUT at t~896** (BT12-1) |
| Manual: year 4 reached | YES, t=6315 (Y4 autumn), pop 46/75 |
| Water zero window | 0 s in both games (A min 24 L at t0, B min 26 L) |
| Food zero window | A: 0 s (BT11b: 275 s). B: 0 s, but see BT12-6 (cooking limit) |
| Fields vs crops (A) | FIXED mix: 14 fields = 9 grain + 5 tubers (BT11b: 6/6 tubers) |
| Clothing (CLOTH2) | MOSTLY FIXED for garments (25-35 of 35 wearing from t3600; BT11b 6-9), cold counts still high in winter (BT12-4) |
| Stone starvation / parked sites (A) | PARTLY: no parked site at end, no "no work for N min" chip seen, but stone never rose above ~82 (BT12-5) |
| Lookout/tower | STILL BROKEN: `build.lookout` stage "working", trials 1, no watchtower by t7824 with wood 1079, stone 82 (BT12-5) |
| Housing in Auto at cap | **NEW HIGH**: pop 35/35 flat for 4000 s, no hut can be placed (BT12-2) |
| PLAY2 manual tips | FIXED (housing at cap, spare materials, cold/clothing appear and make sense), nits below |
| Meeting card vs Map/Explorers, inner scroll | STILL BROKEN (BT12-3) |
| Placement strip | PASS alone; BROKEN under an open Selected card (BT12-7) |
| Recap/year handles | PASS (Year 3 handle 276,326 134x48 at 1440; same dock grid 84,164) |
| Raid toast | UNVERIFIED (no raid in either game: raidWave 0, lastRaid 90) |
| PERF2 | confirmed faster (table below) |

## Game A: seed 178642132, Auto ON, real new game (second attempt, t=0 to 7824)

| t | pop/cap | food | water | wood | stone | finished | fields | armed | clothed / bare | cold | stone workers | s per 1000 sim s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 301 | 5/10 | 101 | 36 | 114 | 18 | hearth1 hut1 farm2 wh1 | 2 | 0 | 5/0 | 0 | 1 | 46 |
| 601 | 6/10 | 161 | 47 | 85 | 31 | hearth2 | 2 | 0 | 5/1 | 0 | 1 | 32 |
| 901 | 11/15 | 118 | 71 | 40 | 31 | hut2 farm4 (tailor site) | 4 | 0 | 5/6 | 0 | 2 | 23 |
| 1201 | 12/20 | 528 | 68 | 66 | 15 | hearth3 hut3 wh3 tailor1 smokehouse1 palisade3 | 4 | 3 | 6/6 | 0 | 2 | 22 |
| 1501 | 15/20 | 432 | 82 | 156 | 36 | tailor2 | 4 | 5 | 6/9 | 4 | 2 | 37 |
| 1801 | 19/25 | 355 | 89 | 95 | 8 | hearth4 hut4 barracks1 palisade5 | 4 | 6 | 8/11 | 5 | 0 | 47 |
| 2101 | 19/25 | 188 | 91 | 184 | 8 | farm7 | 7 | 6 | 7/12 | 0 | 3 | 45 |
| 2701 | 24/30 | 113 | 127 | 111 | 5 | hut5 farm8 | 10 | 7 | 14/10 | 0 | 0 | 42 |
| 3301 | 31/35 | 861 | 162 | 281 | 11 | hut6 wh4 | 10 | 8 | 23/8 | 15 | 6 | 51 |
| 3601 | 35/35 | 601 | 202 | 329 | 19 | | 10 | 8 | 25/10 | 20 | 3 | 67 |
| 3901 | 35/35 | 521 | 214 | 330 | 54 | hearth5 farm14 quarry1 | 14 | 8 | 25/10 | 4 | 1 | 71 |
| 4801 | 35/35 | 2071 | 200 | 441 | 78 | | 14 | 8 | 33/2 | 0 | 1 | 64 |
| 5401 | 35/35 | 1542 | 248 | 556 | 77 | | 14 | 8 | 33/2 | 20 | 3 | 84 |
| 6001 | 35/35 | 1237 | 176 | 1199 | 67 | hearth6 | 14 | 8 | 35/0 | 0 | 2 | 81 |
| 6901 | 35/35 | 2174 | 193 | 1048 | 58 | hearth7 | 14 | 8 | 34/1 | 33 | 2 | 76 |
| 7501 | 35/35 | 1514 | 200 | 1189 | 82 | | 14 | 8 | 35/0 | 8 | 1 | 96 |

Final (t7824, Y5 summer): 7 hearths, 6 huts, 14 fields, 4 warehouses, 2 tailors, 1 smokehouse, 5 palisades, 1 barracks, 1 quarry (72 m from camp), 0 watchtower, armed 8 (steady from t3301; garments 0.29-0.82 on all 8), no sites open, 1 stone worker. Food zero 0 s, water zero 0 s, hungry/thirsty 0.

Speed (hidden pane, includes harness overhead), wall s per 1000 sim s, vs BT11b: pop 5-12: 22-46 (median ~30; BT11b 35-42); pop 15-19: 37-47 (BT11b 50-70); pop 22-31: 35-56 (BT11b 60-130); pop 35: 64-96, median ~75 (BT11b ~120 at 38-40). So roughly 1.2x, 1.3x, 1.7-2x, 1.6x faster; 8x (needs <=125 s/1000) is now fine everywhere in this run. Not measured: real frame rate with a visible pane.

## Game B: seed -1533393147, Auto OFF, tip-driven first-time-player flow (t=0 to 6315)

Opening (t0-300): "Food" first need, select all and Food; "Nobody has a roof yet. Build a hut or house." at t61 and "Everyone has a bed (5 of 5) and no one new can be born: build a hut (40 logs) from the Build menu. After placing it, select a few people and press Build." (new, PLAY2: housing at cap WORKS). Test tubers cultivation (Ages) then "Plant a field now" at t182; "N people waiting for orders: select them and press Food ... one or two on water: Village > Work > Collect water" at t121. Two meeting cards (Kuana t256, Ouruk t314) answered.

| t | pop/cap | food | water | wood | stone | notes |
|---|---|---|---|---|---|---|
| 121 | 5/10 | 274 | 43 | 7 | 6 | |
| 556 | 5/10 | 187 | 26 | 217 | 0 | pop flat 5 for 450 s, tip: births wait for 8 min reserve |
| 1200 | 8/10 | 381 | 41 | 196 | 0 | stone 0 with 3 on stone (no quarry yet) |
| 1803 | 9/15 | 334 | 71 | 171 | 257 | quarry built |
| 2405 | 14/35 | 312 | 105 | 215 | 486 | |
| 3309 | 24/70 | 1478 | 153 | 327 | 460 | cold 24, bare 24 (I never sewed) |
| 4414 | 35/75 | 911 | 217 | 158 | 460 | |
| 5511 | 43/75 | 2095 | 242 | 304 | 450 | Y4 spring |
| 6315 | 46/75 | 949 | 262 | 337 | 450 | Y4 autumn; hunger/thirst 0; err 0 |

New tips seen (all appear and are readable): at-cap housing (t61, t1702 "spare materials ... only 1 free beds left. Build a hut (40 logs)"), spare materials (smokehouse t1803, palisade t2004, barracks t2305), cold + tailor (t1300 "build a Skin sewing shelter (tailor, 8 logs) and sew clothes from hides (2 raw hides a set...)", t1501 "select a worker at the tailor and sew clothes", t3109 "no hides to sew: send hunters after deer, goats or boar"), storehouse tip inside the growth tip (t1300 "Build a storehouse (Build menu): the larder only holds 160"), "Plant another field now ... 13 seed baskets" (no float, 4 baskets cost shown; BT11b-6 wording fixed), "too late to sow this year: plant another field next spring". The dull stretch of BT11b (t2000-5000 nothing to do) is gone: every 300-600 s there is a new actionable tip. Manual food/water zero 0 s. Not exercised: actually sewing clothes through the tailor UI (no job id for it in `assignJob`), so no manual clothing numbers (bare 24-35 of 35 all winter in B is my omission).

## Bugs, ranked

### BT12-1 (HIGH, could not repro) Auto: whole village starved at t~896 (seed 178642132, Auto ON, first attempt)
Same seed, real new game, Auto on, stepped with the same loop (before I had a seed/tips harness): t302 pop 5/10 food 73, stone workers 2, idle 2, one farm done and a 2nd farm site at build 0.00 (hp 28); t601 food 14, water 24, still 2 idle, 2 stone workers; defeat ("The hearth has gone cold and the village is no more", Nyaheel "hurt: weakness from hunger and thirst") by t~896. The second attempt, same seed, survived with food 101 at t301 and 161 at t601 (hunting/foraging differed, sim not deterministic across attempts). So Auto's opening can leave 2 of 5 people idle while food falls below ~15 and nobody is moved to food. Worth a deterministic repro (food floor in the early Auto labour rule).

### BT12-2 (HIGH) Auto: village boxed in, housing never placed again, pop flat 35/35 for 4000+ s
Seed 178642132 from t3601 to t7824: pop 35/35, 6 huts, food 500-2500, wood 330-1200, stone 54-82 (a hut costs 24 logs, 8 stone), no site open. Probe at t5377: `findOpenSpot(camp, 'hut')` returned null 40 of 40 times, `findOpenSpot('warehouse')` null; `placementIssue` at 6 spots near camp: "Leave a 2.2 m walkway", "Too close to another building", "Can't raise that in the water". `findOpenSpot` searches only 6-28 m from camp for non-farm buildings (68 m for some, 44 m for farms); 14 fields (AUTO7 field cap) + 7 hearths + 4 warehouses + 5 palisades sit at 7-36 m. Pop stuck at the hut cap for a third of the game while the growth tip said births wait on beds. Suggest: widen the radius (or second ring / second settlement site) when `cap-pop<=spareBeds` and no spot is found, and do not let fields consume the last home plots. BT11b saw the same flat pop at 38-40; this is likely its cause.

### BT12-3 (MED UI) Meeting card still overlaps Explorers and has an inner scroll; reply buttons need scrolling (BT11b-7 NOT fixed)
1024x768, real cards (Kuana t256, Ouruk t314, both Game B): `.encounter-dialog.encounter-docked` rect 632,392 380x200 (it moved from y476 to y392 as it grew), `overflow-y:auto`, scrollHeight 731 (first view) / 473-505 (after Greet) vs clientHeight 198. Buttons Greet/Ask/Trade/More options/Part as friends are laid out at y556-734, i.e. below the card bottom (592) until scrolled. Overlaps Explorers 906,484 102x44 by 4488 px2; Map 910,604 not overlapped; Alerts/Build/dock clear. `max-height:45vh` in styles.css + `max-height:calc(100dvh ...)` in leaderScreen.css, reply buttons are 52-62 px tall each in a 2-col grid under a 113 px speech-line block. "Part as friends" is clickable from DOM, but a real player must scroll a 200 px box.

### BT12-4 (MED) Cold stays high in winter in Auto even with garments
Game A: wearing counts 25-35 of 35 (a big CLOTH2 win), 2 tailors, rawHide 4 at t7291. But `coldSeconds>0` counts: 15 (t3301), 20 (t3601), 20 (t5401), 33 of 35 (t6901), 21 (t7201), 8 (t7501), 0 (t7824). At t7291 garments were 17 at condition >0.5, 6 at 0.2-0.5, 4 below 0.2, yet 5 were cold (median coldSeconds 332) with garments 0.28-0.65. `coldExposurePersonSeconds` 37k by t7291. A garment at 0.3-0.4 does not stop cold; there is no replacement visible in a cold snap. Militia now all have garments (0.29-0.82).

### BT12-5 (MED) Stone/lookout: no parked sites, but stone stays near zero and the watchtower never comes
Seed 178642132: stone 5-19 from t1801 to t3601, ~80 after the first quarry at t3900 (one quarry at 72 m, 1 stone worker at the end); no "no work for N min" chip seen and no parked site at t7824 (BT11b-1 improved). The lookout method is learned (stage "working", holders 4-5) but `watchtower` count 0 at t7824 although wood was 1079: AUTO7's early tower needs an outcrop within reach and the stone floor; with stone 82 and no spot (BT12-2) it never lands. Same likely cause: placement radius.

### BT12-6 (MED) Manual: food cooking limit with 810-1012 raw food at pop 46
t6114: "Food lasts about 167 s ... Cooking is the limit: 1012 raw food is waiting and ..."; t6314: "Food runs out in about 85 s ... 810 raw food is waiting and 8 hearths cook a batch..." (hearths 8, my cooks were not assigned). The tip is accurate, and hearths were all built, but a player sees "runs out in 85 s" with 810 raw food and 17 fields: the fix (assign cooks) is not stated in the visible text I captured (cut at "8 hearths cook a ba"). Check that the tip names the action.

### BT12-7 (MED UI) Placement strip sits under an open Selected card
1440x900 with one person selected (Selected card `.hw-sel.is-open` 88,392 480x496), clicking Build > Hut gives `.hw-place` 88,531 560x112, fully inside the Selected card (overlap 480x112). The screenshot shows the strip text ("Hut / Click to place / Left / Right") bleeding through behind the card. `.hw-place` has z-index auto. Without a selection the strip is clean at 1024 (88,546 560x112, readable, cancel X) and at 1440 (88,539). BT11b measured (88,678) at 1440; the strip has moved up (88,531-546 in both sizes now), which is what puts it under the Selected card. The tip text tells players to "select a few people and press Build", so a selection will often be open when placing.

### BT12-8 (LOW-MED) Route/entrance alerts under crowded manual layouts
Game B (14 huts, 17 fields, 1 warehouse until t4414): "No reachable store - carrying supplies; clear a route or build a local store" (t3510 on), "No reachable cache for the finished goods" (t4113), "Shelter unreachable - clear an entrance (+2 more)" (t4715), "Cannot reach the work surface; finding another task" (t3811, t5009), "1 person cannot reach their workplace entrance: it is boxed in. Move or demolish a crowding building." (t5813), "Route blocked; finding another task" (t2908). These came after my harness placed everything with `findOpenSpot`, same as Auto, so Auto can cause them too (Game A showed none at the samples I took). Tips are clear and actionable.

### BT12-9 (LOW) Wording / nits
- "only 1 free beds left" (t1702, grammar), "Births wait for a 8-minute..." was fixed to "an 8-minute".
- Toast "Site reserved - clearing stores before construction or planting" is clipped at the bottom at 1024 (reads "or planting" half cut) when the Selected card is open.
- After the growth tip at t5511 "ready food lasts about 450 s" while the HUD shows 2095 food: the tip uses cooked "ready" food, the HUD total includes raw; confusing but consistent with the cooking-limit tip.
- Menu > Start screen (real UI) with an existing save still shows "Your current village is kept as a protected checkpoint", and the page auto-restored the last (Game A) autosave on reload (t7824, paused), fine.

## Fixed vs still broken vs unverified (since BT11b)

Fixed (observed): PERF2 speed; clothing coverage (garments 25-35 of 35, militia clothed); second crop (grain + tubers in Auto); food-zero windows (0 s in A); no parked storehouse site / "no work for N min" chip; field count capped at 14; PLAY2 tips (housing at cap, spare materials, cold/clothing, storehouse in growth tip, field wording); no dull stretch in manual; water 0 s; no console errors.
Still broken: BT12-2 (no housing placement, pop flat), BT12-3 (meeting card), BT12-5 (no watchtower, little stone), BT12-4 (cold in winter), BT12-7 (strip under Selected card).
New/unverified: BT12-1 (first-attempt wipe-out, not reproduced), raid toast (no raid), real mouse tooltips, real frame rate with a visible pane, sewing through the tailor UI in manual, Store placement strip (same component), 8x playability (speed OK by numbers).
