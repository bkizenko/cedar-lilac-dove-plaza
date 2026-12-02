# BT8 browser verification (main a18b923, 2026-12-02)

Setup: built-in browser pane (hidden, no screenshots; all evidence from `__engine.game.state`, `getBoundingClientRect`, `elementFromPoint`). Menu > Start screen > New game > ticked "Full Hearthwild (all new systems)" (all 14 options checked) > Begin (click deferred with setTimeout, ~20 s world gen). Difficulty Normal, map "Surprise me", size Large 1560, year 1800 s. Time driven with `game.step(0.34)` loops (6-28 s wall per call). Sim speed collapses with population: ~20 sim s/wall s at pop 5, ~5 at pop 25, ~2.5-3 at pop 35. `simulationErrors` empty in both games; console errors none.

- Game A (Auto work ON from t0 via setAutoWork(true)): seed 178642132, layout archipelago / preset island (random), growthPolicy welcome. Reached t=5500 (year 4, NOT year 5+: at 2.5 sim s/s the remaining 3500 s was ~25 more minutes of wall time; stopped).
- Game B (Auto OFF default): seed -1533393147, archipelago, same options. Played with the UI prompts (First Needs, Food tip, Ages "Test tubers cultivation" button, Village "Collect water", rescue banners). Reached t=5418 (end of year 3). Placement and job orders were issued through `engine.assignJob` / `game.placeBuilding` (what the HUD buttons call), with a small helper policy for "competent player" decisions.

## Per ~600 s series

Game A (Auto): t, pop/cap, food, water, stone, wood, buildings, armed, thirst/hungry
- 600: 6/10, 165, 47, 20, 93; hearth2 hut1 farm1 wh1; armed 0; 0/0
- 1200: 10/15, 668, 55, 9, 125; hearth2 hut2 farm2 wh3(+1) smokehouse1 PALISADE1; armed 3
- 1800: 14/15, 369, 66, 16, 77; hearth2 hut2 farm2 wh4 palisade1 (hut foundation stuck, see BT8-1); armed 5
- 2400: 15/20, 139, 89, 12, 62; hearth3 hut3 farm3 wh4; armed 5
- 3000: 16/20, 591, 87, 12, 150; armed 5
- 3600: 22/30, 388, 118, 51, 35; hearth4 hut5 farm3 wh4; armed 7; 10 of 22 not on a job
- 4200: 23/30, 379, 106, 51, 127; farm4; armed 7
- 4800: 30/35, 991, 175, 31, 224; wh6; armed 8; landing party arrived (t~4800, pop +5)
- 5400: 39/40, 838, 159, 141, 210; hearth4 hut7 farm5 wh8 quarry1 palisade1; armed 8
- 5500: 39/45, food 830, water 200, 0 thirst, 0 hungry, hp 97%, 11 of 39 without a job
No war declared against the player, no ultimatum, no meeting modal in A (hostile tribe 3 = sea raiders only, never attacked). Thirst/hunger flags 0 at every mark; alerts only "idle" chips; wss 0.

Game B (Auto off, manual): t, pop/cap, food, water, stone, wood, buildings, thirst/hungry, hp
- 600: 5/10, 243, 24, 6, 108; hearth1 hut1 farm1 well1(unfinished) quarry1; 0/0; 96
- 1200: 6/10, 160, 45, 88, 52; 0/0; 97
- 1800: 12/15, 229, 74, 99, 150; hearth2 hut2 farm2 well1 quarry1 wh1; 100
- 2400: 20/25, 190, 91, 237, 550; hearth2 hut4 farm2
- 3000: 20/25, 775, 114, 270, 988; hearth3 farm4 well2
- 3600: 28/30, 480, 88, 230, 1062; hearth5 hut5 farm6 wh3; hp 88
- 4200: 28/30, food 0, water 0, thirst 28, hungry 28, hp 94 (BT8-2, BT8-3)
- 4800: 28/35, 624, 131; recovered after harvest
- 5400: 28/35, 876, 45, 215, 2479; hearth5 hut6 farm7 well3 wh4; pop frozen 28 since t3420; "Cooking is the limit: 679 raw food waiting" with food lasting 111 s
No wars/ultimatums in B. One neighbour meeting dialog (Kuana, "Pernisyara") was open, fullscreen, NOT pausing (`paused` false) when I looked at t5418; traders from Kuana had arrived t4735. armed 0 throughout (Auto off, nothing to arm).

## Verdict table

| Item | Verdict |
|---|---|
| AUTO4 palisade toward timber frame | PARTIAL. A built 1 palisade by t1200 (works). But `build.lookout` stayed stage "seen", insight 0.27, trials 0 at t5180 (4000 s later): no barracks, no tower, `findOpenSpot('barracks')` null 10/10, `placementIssue` still "Clear span 8.2 m is too wide ... learn timber frame". Defence = 7-8 militia only (BT8-4). |
| AUTO4 guard stable | PASS: armed 3,4,5,5,5,6,7,7,8,8 monotone, no 8->0->8 flips. But 5-8 sit idle (BT8-4). |
| AUTO4 overflow warehouse | PASS-ish: A built 3 warehouses by t1200 at pop 10 and 8 by t5400 at pop 39 (stockCap 1866 vs ~1450 used at t5180, not over cap). Somewhat many but no cap overflow in A. |
| AUTO4 labour off full stores | PASS in A (no "stores full" idlers seen). In B (manual) it was my own policy (wood 2479). |
| AUTO4 crop diversification | FAIL in B (6 of 6 fields tubers, all sown within 100 s, BT8-3); A: tubers 458 raw at t1200, 633 at t4570, farms never diversified (grain stock stayed 3-4; cannot confirm per-field crop in A because I did not dump it). |
| AUTO4 hearth count with tubers | PASS in A: hearths 2,3,4 (t1200/2400/3600), no famine, pop 39 by t5400 (BT7 was 1 hearth, 17-35 pop, famines). |
| FOOD3 first-field step wording | PASS: First Needs / Food tip at t~2 says "Four tubers samples are home: open Ages and press Test tubers cultivation (Test seeds in Knowledge), then fields open in 30-45 s", then "A seed trial is running (0%)...", then "Plant a field now: Build, Food tab, Plant field." The button exists and works. Nit: "Four tubers samples". |
| FOOD3 Food tip diagnoses water/hearth/fuel | PARTIAL. Correctly says "Cooking is the limit: N raw food is waiting and K hearths cook a batch at a time" (t2770, 3271, 5265). Wrong in 2 cases: t4604 tip "Send people to berries, game or fish now" with 393 raw tubers just harvested; t4194 water 0 with wss 205 and tip still about cooking (BT8-2, BT8-5). |
| FOOD3 Auto-off rescue sends water/wood carriers | PARTIAL. Fired: "short of warmth: sent 2 to cut firewood" (t3169, 3271) and "Food is running out and 3 people were idle: sent to gather food" (t3420). Did not fire for water at t4061-4272 because nobody was idle (BT8-2). Firewood rescue fired with 800-965 logs in stores (BT8-6). |
| AUTO3 defence | NOT EXERCISED: no campaign against the player in A or B. |
| AUTO3 meeting auto-greet | NOT EXERCISED in A (no meeting). In B (Auto off) a Kuana meeting dialog was open and did not pause the game. |
| UI3 at 1024 and 1366 | PASS. People/Food/Logs/More strip x-ranges 83..334 (1024) and 236..639 (1366) do not overlap; all speed buttons pass `elementFromPoint` at 1366 and Pause passes at 1024 once no dialog is open; "Previously" year card at (105..555 x 105..133) clears the speed bar. No party offer arose, so Party handle was not seen in these games. |
| Regressions | Stale year card carried into a new game (BT8-7). Opening Ages pauses the game (appears intended). Nothing else. |

## Bugs, ranked

### BT8-1 (HIGH) Hut foundation blocked by site clearing: "Waiting for a reachable clearing source", stone outcrops already at amount 0
- Game A, seed 178642132, Auto on: hut placed t1316 at (244,-336) with `sitePreparation.resources` = stones 4816 (12) and 4817 (11). By t1860 both stones had `amount 0` yet the clearing never completes. Builders: "Site clearing must finish before construction" (2), food workers "Waiting for a reachable clearing source" (3), "Leaving the cleared footprint before construction" (2). The hut was still `build 0` at t2179 (pop 15/15, cap-locked) and only finished between t2461 and t2731, i.e. 1150+ s after placement. During it 8 of 14 villagers had no job and pop was frozen at 14-15.
- Repro: seed 178642132, Full Hearthwild, archipelago/island, `setAutoWork(true)`, step 0.34 to t~1860, then `state.buildings.find(b=>b.team===0&&!game.finished(b)).sitePreparation.resources.map(r=>state.stones.find(s=>s.id===r.id).amount)` -> [0,0]; workers' `workReason` as above.
- Same class in B: a hut at (152,170) (stilts foundation, site tier moderate) placed t3420 sat unbuilt with `builders: 0` until I called `orderConstruction` at t4300 (880 s); when I did, "21 builders assigned" (everyone). All my workers were job-locked to Food, so no one picked it up automatically.

### BT8-2 (HIGH) Manual play: "select them and press Food" food-locks everybody, water carrying stops, whole village thirsty, and the Food tip does not say water
- Game B seed -1533393147. I followed First Needs ("select them and press Food") for every unemployed adult. By t3980 water 2 L, t4061 water 0, `waterShortageSeconds` 72 -> 219, 28/28 thirsty, 28/28 hungry at t4194. Cause in code: automatic water carrying skips `jobLock` people (survivalNeeds.ts:76,145) and the rescue (idleRescue.ts) only moves idle or previously rescued people. All 28 were locked to Food/Logs, so neither mechanism ran. Wells (2 then 3) were fine.
- The Food tip during this said "Cooking is the limit: 164 raw food is waiting..." and later "Send people to berries, game or fish now"; nothing named water. The only fix was Village > Work > "Collect water" (works: "Water carrier dispatched" x4 and thirst went to 0 in ~70 s). Nobody died, hp stayed 84-99%, but a first-time manual player has no signal pointing at that button.
- Suggest: an alert chip "Thirsty N: Collect water" when `waterShortageSeconds>0` and no one is carrying, or have rescue reassign locked Food people when water is 0.

### BT8-3 (HIGH) Manual and Auto both put every field on tubers, sown together: 700 s famine at the first harvest gap
- B: at t3613-3713 all 6 fields got `crop.kind='tubers'` (default "Next spring: tubers" selects), ripening ~930 s later (~t4600). Food 457 (t3588) -> 20 (t3754) -> 0 (t3980..4474), hungry 28/28 at t3871, t4194 and t4474, until the harvest at t4604 (food 434). Raw fish also rotted: lots fish 388 at t3588 -> 28 at t3754 with cooked +2, with banners "A resident fell ill after eating raw meat or fish".
- A showed the same shape but milder (tubers 458 at t1200, 633 at t4570, grain 3-4 all game), so "crop diversification" is not visible in either game.
- Repro: B seed above, Game > 6 fields, leave "Next spring" at default; step to t3880.

### BT8-4 (MED) Auto defence stalls at 1 palisade + 7-8 idle militia; timber frame never learned
- A: `methods.teams[0]['build.lookout']` stage "seen", insight 0.267, trials 0, holders [] at t5180 (provenance: only "Watched a skilled Kuraka hand at work" t1975, Eshnak t2230). `pursueTimberFrame` never reaches `beginMethodTrial` because stage is not "trial". The one palisade built at t~1200 has not produced insight in 4000 s. `findOpenSpot(camp,'barracks',0)` null 10/10 and `placementIssue('barracks',...)` = "Clear span 8.2 m is too wide: 6 m is the widest post and thatch roof ... learn timber frame or build smaller". So BT7-1 is NOT fixed for a 5000 s horizon: no barracks, no tower at pop 35-39.
- Idle militia: at t3553 and t5180 7-8 of 22-35 had `job null` ("Armed civilian - ready to defend or raid", "Weapon ready in village stores"), 11-14 of 35-39 with no job, while farms stayed at 5 and wood 35-273.

### BT8-5 (MED) Food tip: wrong advice with raw backlog; "build another hearth" while two existing hearths are unusable
- t4604: pantry 434 (393 raw tubers, 0 cooked), tip "Food runs out in about 4 s. Send people to berries, game or fish now (right-click them)" (BT6-7 again).
- B hearths at (174,174),(162,172),(158,174),(170,160),(162,164) all within 15 m of each other. Units 4695 (at 160,175.3, 2 m from hearth 5194) and 4901 (at 161.3,161.9, 2 m from hearth 5490) sat with `workReason` "No reachable workplace entrance" from t3588 to t5020+ (1400+ s). Raw fish 388 -> 482 -> 547 -> pantry "679 raw food waiting" while 3-4 cooks worked; ready reserve stayed too low for births (needs 480 s), so pop stayed 28 from t3420 to t5418 with 7 free beds. The tip's advice ("Build another hearth") makes it worse because `findOpenSpot` keeps packing hearths together.
- Repro: B seed, place hearths with `findOpenSpot(camp,'hearth',0)` five times; check `workReason` of cooks.

### BT8-6 (LOW) Rescue says "short of warmth: sent 2 to cut firewood" with 800-965 logs stored
- B t3169 (wood 965, stockCap 412) and t3271 (wood 803). Wood stock was above cap (stockCap 412 vs 922 at t3169), so over-cap logs may not count as reachable fuel. Also "Stores full of wood - build a storehouse" appeared for idle woodcutters at t5000+ even with 4 warehouses. Cold exposure total `coldExposurePersonSeconds` reached 13345 by t4061.

### BT8-7 (LOW) Year-3 recap card from the previous game appears in the next new game at t=0
- After Game A (year 3 review) was dismissed? no: it was open; starting Game B showed "Year 3 in review / 2 deaths / 3 arrivals / 3 finished works" at (105,105,291,133) in the fresh t=0 game with 5 people.

### BT8-8 (LOW) Neighbour meeting dialog is fullscreen and covers every control
- 1024x768: `dialog.encounter-dialog` at 21..1003 x 16..752 covered Pause and all HUD (elementFromPoint at the Pause centre returned the dialog) while `paused` was false; time kept running behind it. "Part as friends" clears it.

### BT8-9 (LOW) Auto jobs skew all-food: 22-28 of 30-39 on `food`, 0-1 wood, 0-2 stone
- A t4812: jobs food 22, none on wood/stone, wood 221, stone 31; quarry only built t~5000 (stone 24). Not a stall (wood never hit 0), but tight.

## Survival verdict
Auto: an average player survives years 1-4 on this island seed and it is steady: pop 39 at t5400 (BT7: 31), hearths scale, no famine, no thirst, hp 97%. It is slow and unglamorous (pop 14 at year 1, 11 idle of 39, no defence beyond militia, one 1150 s hut stall) but not frustrating.
Manual: an average player survives to year 3 (no deaths, pop 28) but will hit a real crisis at t~3800-4500: no food and no water at once, with the UI naming the wrong cause (cooking) while the real causes are "everyone is Food-locked so nobody carries water", "all fields are tubers", and "two hearths unreachable". Recoverable only by someone who finds Village > Work > Collect water and builds fewer, spaced hearths. Pop stalled at 28 for 2000 s. I'd call manual survivable but not enjoyable without fixes to BT8-2/3/5.

## Not reached
- Year 5+ in A (stopped t5500), year 3+ in B.
- Rival campaign vs player (AUTO3 defence), Auto-on meeting auto-greet, party handle at 1024/1366, FOOD2 landing-party provisions (a landing party arrived in A at t~4800, pop +5, but I did not capture its provisions; banner loop "Bring the boat within 10 m of a gentle landing shore" / "No connected navigable water near that destination" repeated t5087-5500 in A with `civs.arrivals 0`).
