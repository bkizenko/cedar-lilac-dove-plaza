# BT9 browser re-verification (main c1cd7a4, 2026-12-02)

Server check: `http://127.0.0.1:8086/__hearthwild_health` returned `{"service":"hearthwild-play","release":"2026-12-02T22-38-25-121Z"}`, which is the expected release. Page was hard-navigated before testing (bundle `index-BW_z8s_p.js`). I cannot independently prove the bundle hash maps to c1cd7a4; I rely on the release stamp. Both games were started through the real start screen (Menu > New game > "Full Hearthwild" ticked, all 14 options on > Begin your settlement; Normal, Surprise me, Large, Classic year). The start screen has no seed field, so I wrapped `Game.prototype.reset` to inject the seed when none is passed; everything else is the shipped UI path. Built-in pane hidden: evidence is `__engine.game.state`, DOM text, `getBoundingClientRect`, `elementFromPoint`. Time driven with `game.step(0.34)` loops. Console: no entries at all (`read_console_messages` empty, `window.error` hook empty); `simulationErrors` empty in both games; **no "Invalid physical food quantity" seen** (packedFoodCustody) in either game.

Sim speed collapses with population (about 20 sim s/wall s at pop 5, 5 at pop 30, 2-3 at pop 35+), so Game A stopped at t=5537 (year 4, 400 s into it) and Game B at t=5356 (end of year 3). **Year 5+ (t>=7200) was NOT reached**; 1700 more sim seconds at 2.5/s was not feasible.

Harness caveats (mine, not game bugs): Game B placement used `findOpenSpot` + `placeBuilding` (what the Build menu's auto-spot does) rather than hand-clicking terrain; job orders used `engine.assignJob` after selecting people (what the Food button calls), `orderConstruction` to send builders, and the real Village > Stores > "Collect water" and Ages buttons via DOM clicks. My policy over-built huts at t2388-2569 (hud-cap parse bug) and for a while counted people with a *paused* waterWork as "already carrying", so it pressed Collect water less often than a careful player; I fixed that at t5138.

## Game A: seed 178642132, Auto ON (clicked the HUD "Auto work" button), real new game

| t | pop/cap | food | water | wood | stone | buildings (finished) | armed | notes |
|---|---|---|---|---|---|---|---|---|
| 652 | 5/10 | 141 | 46 | 136 | 29 | hearth1 hut1 farm1 wh1 | 0 | |
| 953 | 7/10 | 430 | 56 | 55 | 18 | hearth2 hut2 farm2 wh1 smokehouse(u) | 0 | |
| 1253 | 12/10 | 449 | 61 | 54 | 17 | hearth2 hut2 farm2 wh3 smoke1 palisade1+1u hut1u | 4 | 7 of 12 no job |
| 1553 | 13/15 | 293 | 79 | 203 | 12 | hut3 wh3 palisade3 hearth(u) | 4 | 8 of 13 no job; hut stall resolved by here (<=300 s, BT8 was 1150 s) |
| 2154 | 16/20 | 206 | 80 | 141 | 20 | hearth3 farm3 | 5 | |
| 2454 | 19/20 | 184 | 89 | 91 | 33 | | 5 | 10 of 19 no job |
| 2754 | 19/25 | 692 | 91 | 31 | 30 | hearth4 hut4 farm4 | 6 | 3 wood |
| 3354 | 23/30 | 604 | 108 | 186 | 52 | hut5 wh5 | 7 | |
| 4144 | 30/35 | 426 | 156 | 129 | 47 | hut6 farm5 | 8 | food 24 of 30 |
| 4832 | 35/40 | 936 | 191 | 173 | 42 | hut7 farm6 | 8 | food 29 of 35, wood 0 |
| 5134 | 37/45 | 839 | 177 | 102 | 42 | hut8 | 8 | pop stalls at 37 until t5537 |
| 5363 | 37/45 | 731 | 157 | 110 | 42 | | 3 | winter; 15 cold; 13 no job; "Landing party disembarking / Accept" toast (Arana) |
| 5537 | 37/45 | 941 | 178 | 97 | 42 | hearth4 hut8 farm6 wh5 smoke1 palisade3 | 2 | |

Food zero 0 s, water zero 0 s, thirsty 0, hungry 0 all game, hp 94-99%. No war/meeting/ultimatum in A. No console errors.

## Game B: seed -1533393147, Auto OFF, first-time-player flow

Followed the tips: t0 select all 5 and press Food (Food chip: "select them and press Food ... one or two on water: Village > Work > Collect water"); Collect water at t10 ("Water carrier dispatched"); Ages > "Test tubers cultivation" (seed trial 3% -> fields open ~t70, "Plant a field now: Build, Food tab, Plant field"); Ages > Cultivate grain > "Find crop samples"; Village > Collect water again when the thirsty chip said to.

| t | pop/cap | food | water | wood | stone | notes |
|---|---|---|---|---|---|---|
| 190 | 5/10 | 272 | 40 | 3 | 5 | hut (placed t39) and warehouse (t130) unbuilt |
| 384 | 6/10 | 186 | 31 | 62 | 0 | |
| 896 | 6/10 | 26 | 7 | 246 | 0 | food "runs out in 26 s"; 3 builders "Waiting for 3 stone - No outcrop is worked: build a quarry" |
| 1097 | 6/10 | 264 | 21 | 116 | 20 | after I placed a quarry |
| 2582 | 14/50 | 301 | 37 | 381 | 426 | water zero 46 s; rescue "sent 3 to carry water" worked |
| 3398 | 19/50 | 893 | 0 | 371 | 384 | 19 thirsty, wss 182 |
| 4401 | 19/50 | 1202 | 0 | 498 | 384 | pop 19 since t3398; "Food runs out in 84 s", 1204 raw waiting |
| 4760 | 20/50 | 1439 | 0 | 510 | 384 | wss 597, hp 84 |
| 5039 | 23/50 | 1456 | 0 | 475 | 384 | wss 876, hp 75 |
| 5356 | 24/50 | 1363 | 0 | 454 | 384 | 24/24 thirsty, hp 76, water zero cumulative 973 s |

Cumulative zero windows B: water 973 s (mostly continuous t4100-5356), food (cooked+raw store) 0 s but the Food chip says "runs out in 84-90 s" repeatedly because 1000-1400 raw fish waits for 3 hearths.

## Verdicts on the requested items

| Item | Verdict |
|---|---|
| Release live | PASS (health URL matches 22-38-25-121Z) |
| BT8-7 stale year recap cleared on new game | PASS: "Year 2 in review" was open in Game A's HUD; at t=0 of Game B the card was gone. (But see BT9-2: stale *alert chips* do carry over.) |
| BT8-8 meeting dialog | PARTIAL. Dialog now pauses the game (`paused:true` while open; BT8 had time running behind it) and "Part as friends" resumes. It is still a full-screen modal at 1024 (`dialog.encounter-dialog` 21..1003 x 16..752): Pause/speed/Build/Village/Ages/Council/People are all COVERED by `ls`/`ls-panel`/`ls-opt` in `elementFromPoint`. The "docked, non-modal" variant (EncounterDialog.tsx `running`) only applies when the game is not paused, so it never showed. Appeared at t265 and t~890 in Game B (a 6-person village, Kuana then Ouruk). Not measured at 1440 (no meeting arose); CSS width is `min(64rem, 100vw-2rem)` so at 1440 it is 1024 px wide and still covers the centre HUD. Whether "modal while paused" is acceptable is your call; it no longer loses time. |
| BT8-2 water with Food-locked people | PARTIAL. Better: Food chip at t0 now says to keep 1-2 on water; the thirsty alert chip is "N dangerously thirsty: Village > Work > Collect water"; the rescue banner "short of water ... sent 3 to carry water" fired at t2060, t4120, t4570. Still FAILS: see BT9-1. |
| BT8-3 all-tuber fields | Auto: FIXED (A had 4 tubers + 2 grain fields by t5007). Manual: NOT fixed (6 of 6 tubers at t5356; grain samples 26 never cultivated). |
| Second-crop prompt | Appears (B: from t490, again t1370, 2060, 3750 "Wild grain samples brought home. Choose Test seeds in Knowledge", t4020/4220/5290). Path works: Ages > Cultivate grain > Find crop samples. Rough edges: the tip text says "2 grain samples are home" while `cropSamples.grain` was 9.0 and the "Test seeds" button was still disabled at t~3750; the prompt stayed up 4800 s without the player being able to act on it. |
| BT8-4 lookout/timber frame | PARTIAL. A: `build.lookout` moved seen -> "trial" (insight 1, ceiling 1, firstAt 1237, "Raising palisade timbers showed how a frame carries a wide roof" t1631) but `trials` stays 0, holders [] at t5007 and t5537: no trial ever starts, no lookout/barracks/tower by year 4. Defence = 8 militia that stand down to 2-3 armed in winter. B (manual): stage "seen". My barracks placement probe errored (wrong signature), so I did not re-check `placementIssue('barracks')` wording: UNVERIFIED. |
| Stuck huts | Auto: hut foundation resolved inside ~300 s (t1253 -> t1553), FIXED vs BT8-1. Manual: see BT9-3/4. |
| Hearth entrances | NOT FIXED: BT9-1 hearth. |
| Overlaps 1024 / 1440 | See BT9-5. Top strip, speed bar, bottom dock, left tool column: no overlaps at 1024 or 1440 (all hit-test as themselves when no dialog is open). Year-review card overlaps the Realm/Quests/Neighbours/Halls row at both widths. |
| Console | clean; "Invalid physical food quantity" never logged. |

## Bugs, ranked

### BT9-1 (HIGH) Manual: water goes to 0 and stays there for ~1000 s; the village is 24/24 thirsty
- Seed -1533393147, Auto OFF. water 0 from t3398; wss 941 s by t5356, hp 100 -> 76, pop 19-24 with 26 free beds. Pressing "Collect water" twice delivered +48 L in 90 s against 24 drinkers: one press = one carrier, so a normal player needs many presses and nothing says how many.
- Cause (code): `idleRescue.ts` only draws carriers from idle people or people an earlier rescue put on Food (`pool = waiting + rescued`); players' own Food-locked adults are never touched. `rescueNeeds().water` also compares against non-paused `waterWork` only, while 18 people still carried a *paused* `waterWork` (phase "collecting", `paused:true`) left over from being given Food, so they neither count as carriers nor resume. Rescue banners at t4120 ("sent 1 to gather food, 3 to carry water") and t4570 ("sent 1") were far short of `ceil(n/adultsPerWaterCarrier)` (n=20).
- The critical card at t3398 showed "Freezing 4" while 19 were thirsty; the thirsty chip only appeared at t4570.
- Suggest: when water is 0 and no live carriers, rescue may pull from Food-locked people (up to the needed carrier count), resume paused waterWork, and a thirst alert should outrank freezing.

### BT9-2 (HIGH, UI) Alert chip row accumulates ghost chips (React key collision), carried across a new game
- At t=4 of a fresh Game B (5 people, no buildings) `.hw-chiprow` held 19-21 chips: "Food guard active" and "1/2 people cannot reach their workplace entrance: it is boxed in..." "No reachable workplace entrance (+1 more)", i.e. Game A's alerts. The row was 250 px tall at x 641..963, y 314..564 (5 chips per line).
- Cause: `glance.tsx` renders `chips.map(a=><GameTooltip key={a.kind} ...>)`, but `detectAlerts` can emit several alerts with `kind:'harvest'` (noEntrance, each `foodAlerts` string, harvest backlog), so keys collide and React keeps stale nodes. Fix: key by `a.kind+':'+a.tip` or merge harvest alerts.
- Same defect explains why a real "boxed in" alert can be buried under stale chips.

### BT9-3 (HIGH) Manual opening deadlock: hut and warehouse placed at t39/t130 stay unbuilt until ~t1000; pop 6 at t1097
- All 5-6 people Food-locked, wood 0: builders "Waiting for 52 logs"; once logs arrived "Waiting for 3 stone - No outcrop is worked: build a quarry by the stone" with stone at 0-5. Only per-person reason text says so; no chip/tip names logs or stone, First Needs is silent. Food hit 26 ("runs out in 26 s") at t896 and a meeting dialog paused the game at the same moment. Builder rescue (150 s, one person) did not clear it.
- Compare A (Auto): pop 10-13 and 2 hearths by t1253.

### BT9-4 (HIGH) Hearths and wells can be boxed in; workers wait 900+ s with no usable signal
- A (Auto): cooks 6530 (cookPorridge at hearth 6644, 246,-330, started t4242) and 6513 (cookFish at hearth 5982, 258,-326, started t4748) were `No reachable workplace entrance` at t5007, t5134 (still, 900+ s and 390+ s), `interactionSpot` null. Hearth 5982 is ringed by huts at (-2,-6) and (0,+4), smokehouse (2,-4), palisades (4,2) and (6,-2), all within 6 m. The STAB2 spacing change did not prevent this: hearths themselves are 4-8 m apart (246,-326), (246,-330), (246,-338), (258,-326).
- B (manual): second well 5175 at (174,178), placed t2727, boxed by four huts at 4-6 m, never built until t4630 ("No reachable construction approach - clear a ..."); `placementIssue('well', same spot)` now answers "Too close to another building". Three hearths at (170,168), (166,168), (162,168), 4 m apart.
- The "boxed in" alert needs `workReason === 'No reachable workplace entrance'` only; the unbuildable-site case ("No reachable construction approach") raises no alert.

### BT9-5 (MED, UI) Year-review card overlaps the Realm/Quests/Neighbours/Halls row at 1024 and 1440; duplicate Dismiss buttons
- `hw-prev hw-year` card at 88,92 256x159 (to y 251) vs Realm row at y164 and Halls at y218; "Don't show yearly reviews" (105,188, 186x50) overlaps Realm/Quests/Neighbours/Halls by 86-131 px x 14-24 px at both 1024 and 1440. At 1024 the "Dismiss recap" and "Dismiss year review" buttons occupy the identical rect (297,95,44x44), the lower one covered.
- Nothing else overlapped at 1024 or 1440 with no dialog open (top strip x 83..334 / speed bar 373..953 / dock 527..993 at 1024; speed bar hit-tests pass at 1440).

### BT9-6 (MED) Manual cooking limit: pop frozen 1400 s with 1000-1400 raw fish and rising
- B: pop 19-20 from t3398 to t4760 (26 free beds, food 893-1456, but ~94 cooked vs 1053-1367 raw). 3 hearths, 2 cooks working. Food chip "Cooking is the limit ... Build another hearth" repeated at t490, 1370, 2060, 4020, 4220, 4300, 5290; building a fourth hearth did not happen in my policy beyond the one tip-driven build at t3328, so this is partly policy, but nothing tells a player how many cooks/hearths are enough. Raw fish stock rots.

### BT9-7 (MED) Auto labour: wood and stone starved; winter cold at t5363
- A: jobs food 24-30 of 30-37, wood 0-6, stone 0-2 from t2754 on; wood hovered 91-190; at t5363 (winter, 2 C) 15 people cold, "Freezing 12", coldExposure 9.6k person-s, armed dropped 8 -> 3 ("standing down") and 13 of 37 had no job. No deaths from cold seen by t5537 (hp 94%), pop stalled at 37 (cap 45).

### BT9-8 (LOW) Defence/lookout never advances (see table); BT9-9 (LOW) "Bring the boat within 10 m of a gentle landing shore" banner appears after Test seeds click (stale banner); BT9-10 (LOW) "Four tubers samples" wording nit still present in the t0 Food tip.

## Fixed vs still broken vs unverified (since BT8)

Fixed (observed): hut clearing stall in Auto (<=300 s); Auto field diversification (grain fields present); Auto famine/thirst (0 s each, pop 37 by t5363); new-game recap card; Food tip names water at t0; thirsty chip text names Collect water; rescue sends water carriers when some adults are idle; meeting dialog no longer lets time run behind it.
Still broken: BT9-1 water (manual), BT9-2 ghost chips, BT9-3 opening deadlock (logs, then stone, invisible), BT9-4 boxed-in hearths/sites, BT9-5 year card overlap, BT9-6 cooking limit, BT9-7 wood/stone starvation, lookout trial never starts (BT9-8).
Unverified: year 5+ behaviour in either game; the non-modal docked meeting card; meeting dialog at 1440; party-offer handle; barracks `placementIssue` text; whether "Invalid physical food quantity" can occur later (it did not in 5500 s of A and 5350 s of B); the Landing party Accept toast (not pressed).
