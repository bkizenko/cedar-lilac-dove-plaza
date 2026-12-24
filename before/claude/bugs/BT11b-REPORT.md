# BT11b browser re-verification (main e22875b, FIX1, 2026-12-03)

Release check: `/__hearthwild_health` returned `{"release":"2026-12-03T05-55-31-880Z"}` (expected). Hard reload `?r=bt11b1` loaded `assets/index-BiQ0qh9Q.js`; the game renders, no error screen. The `Vgt is not a function` entries in the console are tagged "(from an earlier page load)" with routes-C6uHlsx6.js (old bundle). FIX1 PASS: **BT11-1 FIXED**. No new console errors in either game; `simulationErrors` empty in both.

Method: built-in pane, **pane was hidden for the whole run** (screenshots, real clicks and DOM reads still worked, but rAF/timing numbers are from a background page, so wall-time figures are indicative only). Both games through Menu > Start screen > New game > "Full Hearthwild" > Begin your settlement; seed injected by wrapping `Game.prototype.reset` (state.seed confirmed 178642132 / -1533393147). Time driven with `game.step(0.34)` loops (sync chunks and a background setTimeout loop). Harness caveats: Game A Auto toggled by clicking the HUD button (autoWorkEnabled true); Game B jobs via `assignJob` on selected units, buildings via `findPlaceSpot` + `placeBuilding` after the first field/hut (the first field was placed with real Build > Food > Field drag; Test seeds, Food, Collect water, meeting answers were real UI clicks or DOM clicks). My Game B policy re-placed a field every time the "another field" tip text was present, so it ended with 11 fields for 32 people (harness over-build, not a game bug).

## Verdict table

| Item | Status |
|---|---|
| Page loads (FIX1) | FIXED |
| Console / simulationErrors | CLEAN (one save-validation warning, see BT11b-8) |
| Auto: year 5 reached | YES, t=7727 (Y5 summer), pop 40/45 |
| Manual: year 4 reached | YES, t=5707 (Y4 spring), pop 33/35 |
| Hearth entrances (STAB2) | FIXED: `noent` 0 at every sample both games; closest hearths 10.3 m |
| Water zero window | FIXED: 0 s in both games (A min 40 L, B min 23 L at t~610) |
| Idle workers in Auto (BT10-7) | MOSTLY FIXED: 0-4 idle at samples (BT10: 4-13); militia steady at 8 armed from t3382 to t7727 (no 8-0-8 flapping) |
| Barracks (AUTO6) | FIXED: built by t2676 (BT10: never got builders) |
| Lookout/tower | STILL BROKEN: trial succeeded t2250, nothing built by t7727 (BT11b-4) |
| Stone starvation / stuck sites in Auto | STILL BROKEN (BT11b-1) |
| Auto clothing (CLOTH1) | NOT WORKING at scale (BT11b-2) |
| Auto food/second crop | PARTLY: 2 food-zero windows in Y4/Y5, all-tuber fields (BT11b-3) |
| Growth tip / "Plant another field" (PLAY1) | FIXED (appear, make sense), with 2 wording nits (BT11b-6) |
| Housing prompt for manual player | MISSING (BT11b-5) |
| UI5: recap/year handle, placement strip, meeting card vs alerts, tooltip clamp | PASS (details below); meeting card still covers Explorers/Map |
| UI5: raid toast | UNVERIFIED (no raid in either game) |
| PERF1 | see timings: ~35 s/1000 at pop 5, 90-280 s/1000 at pop 38 in hidden pane; world start inside the 4 s wait |

## Game A: seed 178642132, Auto ON, real new game, to t=7727

| t | season (game label) | pop/cap | food | water | wood | stone | finished buildings | armed | cold / effective clothed | idle | s per 1000 sim s |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 435 | Y1 spring | 5/10 | 170 | 31 | 55 | 23 | hearth1 hut1 farm1 wh1 | 0 | 0 | 1 | 35 |
| 736 | Y1 | 10/15 | 132 | 40 | 39 | 27 | hearth2 hut2 farm2 wh1 | 0 | 0 | 1 | 37 |
| 1036 | Y1 | 10/15 | 365 | 88 | 35 | 27 | +smokehouse1 tailor1 | 0 | 0 | 2 | 42 |
| 1780 | Y1 autumn | 15/20 | 229 | 82 | 188 | 60 | hearth3 hut3 farm2 wh2 palisade6 | 5 | 4 | 0 | 51 |
| 2088 | Y2 winter | 17/20 | 194 | 90 | 156 | 55 | hearth4 | 5 | 3 | 2 | 66 |
| 2676 | Y2 spring | 22/25 | 222 | 93 | 1 | 16 | +barracks1 farm3 | 6 | 0 | 2 | 45 |
| 3382 | Y2 autumn | 28/30 | 327 | 195 | 67 | 11 | hut5 farm4 quarry1 | 8 | 16 / 9 | 1 | 86 |
| 3581 | Y2 winter | 28/35 | 187 | 150 | 34 | 32 | hut6 quarry2 | 8 | 11 / 0 | 3 | 128 |
| 4372 | Y3 summer | 28/35 | 238 | 189 | 90 | 13 | hearth5 farm5 quarry4 | 8 | 0 | 1 | 90 |
| 5161 | Y3 winter | 38/40 | 740 | 259 | 130 | 1 | hut7 wh3 | 8 | 22 / 5 | 0 | 126 |
| 5655 | Y4 spring | 38/40 | 442 | 205 | 27 | 22 | farm6 | 8 | 24 / 3 | 1 | 278 (sync loop) |
| 6365 | Y4 autumn | 38/40 | 404 | 181 | 31 | 22 | | 8 | 0 | 4 | 240 (sync) / ~100-170 async |
| 6990 | Y4 winter -8C | 40/45 | 434 | 202 | 34 | 22 | | 8 | 38 / 5 | 2 | 118 |
| 7297 | Y5 spring | 40/45 | **0** | 247 | 233 | 22 | | 8 | 27 / 2 | 2 | 94 |
| 7466 | Y5 spring | 40/45 | **1** | 217 | 209 | 22 | | 8 | 18 / 1 | 3 | 92 |

Food zero cumulative 275 s (147 s around t6200-6360 in Y4 autumn, ~130 s at t7250-7466 in Y5 spring); water zero 0 s; thirsty/hungry 0 at all samples. 5 hearths, 7 huts, 3 warehouses, 4 quarries, 6 palisades, 6 tuber fields at the end; no lookout/tower/stone-tier defence.

Speed (hidden pane, includes JS harness overhead): ~35-42 wall s per 1000 sim s at pop 5-10, 50-70 at pop 15-17, 60-130 at pop 25-28, 90-280 at pop 38-40 (median ~120). So 1x is trivially fine, 4x fine, 8x (needs <=125 s/1000) is borderline at pop 38+. Not measured: real frame rate with a visible pane. World start: the game state was ready (5 people, seed set) inside a 4 s wait after Begin.

## Game B: seed -1533393147, Auto OFF, first-time-player flow, to t=5707

| t | pop/cap | food | water | wood | stone | notes |
|---|---|---|---|---|---|---|
| 33 | 5/5 | 114 | 47 | 58 | 16 | selected all (drag), Food; Collect water pressed once ("Water carrier dispatched"); tip says Test tubers |
| 160 | 5/5 | 258 | 42 | 47 | 10 | Ages > Cultivate tubers > Test seeds: "Cultivation trials established tubers" ~t150; tip changes to "Plant a field now: Build, Food tab, Plant field" |
| 185 | 5/5 | 249 | 41 | 46 | 10 | field placed by Build > Food > Field + drag; banner "Field marked - assign farmers to sow in spring"; "1 idle" chip, assigned Food, sown t189 |
| 256 | 5/5 | 261 | 39 | | | meeting card 1 (Kuana), greeted then Part as friends |
| 356 | 5/5 | 285 | 34 | 16 | 4 | pop at cap, 2nd hearth built by itself; no housing tip |
| 613 | 5/5 | 198 | 23 | 158 | 4 | hut placed t~590 (wood 100 after putting idle on logs); banner "sent 1 to dig stone", quarry appeared |
| 693 | 6/10 | 206 | 44 | 146 | 23 | meeting card 2 (Ouruk) |
| 1066 | 6/10 | 113 | 50 | 130 | 215 | store placed t~800, 3rd hearth; growth tip + cooking-limit tip appear |
| 2006 | 11/15 | 358 | 52 | 41 | 426 | |
| 3211 | 16/20 | 1035 | 113 | 960 | 415 | cold 14 (winter, no clothing in manual) |
| 4171 | 21/25 | 673 | 158 | 946 | 399 | |
| 5346 | 30/30 | 1220 | 178 | 913 | 389 | winter Y3, cold 12 of 30; 10 fields, 6 hearths, 5 huts, 1 warehouse |
| 5658 | 32/35 | 1140 | 197 | 964 | 389 | Y4 |

Food zero 0 s, water zero 0 s (water min 23 L), thirsty/hungry 0, simulationErrors none. After the t10 and t~1034 Collect water presses the harness never needed another press (water stayed above 35 L).

## Bugs, ranked

### BT11b-1 (HIGH) Auto: stone starved for 2000+ s, building sites wait on stone, nobody is put on stone (BT10-1 not fixed)
Seed 178642132. Stone is flat at 22 from t5655 to t7727 with 4 finished quarries. At t7727: `stoneJobs` is empty, warehouse site (hp 42/300, build 0, plannedCost stone 32) has "Storehouse site has had no work for 49 min: Waiting for 10 stone"; a hut site is also parked (hut 40/45 pop cap). Alert chip tells the Auto player "select people and press Stone." Earlier (t5161-5565) 6-8 workers carried `job:'stone'` but 6 of 8 were really "Carrying batch inputs to cooking hearth/smokehouse"; only one was "Excavating the mountainside", so stone stayed at 1. Pop is flat at 38-40 for 2500 s (growth tip "Births wait for a 8-minute food reserve: the ready food lasts about 0 s").

### BT11b-2 (HIGH) CLOTH1: Auto clothing does not scale; winter cold hits nearly everyone
Tailor built ~t1000. Garments counted as effective (condition > 0.05): 6-9 of 17-40 people the whole game. `produced.skinClothes` 6 by t3172 (`sewHideClothes` lastSuccessfulAt 3172), only 9 by t5161; `rawHide` sits at 15-44 in store for 1000+ s (t4093-4550: 23 -> 44, t5565-5743: 21) while 17-38 people are cold, and 51 raw hides spoiled by t3581. Worn garments reach condition 0 and stay counted as "wearing" in the garment field. Cold people (coldSeconds>0): Y2 winter 11-16 of 28, Y3 winter 22/38, 19/38, 17/38, Y4 winter (-8 C) 38 of 40 and 36 of 40, coldExposure 7.5k person-s by t3581. Militia (spearmen) have no garment at all (cold 177-366 s while "Searching unknown ground for herds"). Nobody died of cold that I saw (pop never fell), but hp loss was not measured.

### BT11b-3 (MED-HIGH) Auto food: two zero-food windows in Y4/Y5, all fields are tubers
Food 0 for 147 s at t~6200-6360 and ~130 s at t7250-7466 (Y5 spring, still ~11-46 at t7622). Fields at t6386: 6 of 6 tubers, 5 "ripened, remaining 0" (harvested out, resow only next spring), no grain/pulse fields (BT9-3 variant; BT9 Auto had grain). 27 of 38 on Food yet food collapsed.

### BT11b-4 (MED) Defence: lookout trial worked, no lookout/tower ever built
`m.teams.0.build.lookout` stage "working", trials 1, holders 5 (trial paid at t2250), barracks built, 6 palisades, but no lookout/tower by t7727. Militia steady at 8.

### BT11b-5 (MED) Manual: no prompt to build housing at the pop cap; resource hoard with nothing to do
Pop 5/5 at t356 and 30/30 at t5346 (also 19/20, 24/25) with no tip/chip about homes (FIRST NEEDS only ever said Food; chips were "Food guard active", "1 idle"). Hut sites had "no work for 3 min: No builder is working on it" at t1450 and t4579 (builders must be sent by hand). Wood 900-1000 and stone ~400 sat unused t3000-5700 and nothing suggests spending them (more homes/storehouse/palisade): dull stretch t2000-5000, pop 11 -> 28 over 3000 s. The opening (t0-700) is clear and well signposted.

### BT11b-6 (LOW-MED) Tip wording
- t1384: "One field cannot keep 8 people fed and the stores are falling; **11.920000000000002 seed baskets** are in store. Plant another field when spring comes..." (unrounded float).
- t1450: "Births wait for food: families keep about 580 in store before another child (the stores hold 240). Plant another field or fish and forage more; stored food, not beds, is what holds growth..." The tip itself shows storage (240) below the requirement (580), but advises only fields/fishing; it does not mention building a store.
- Growth tip at t1066: "Births wait for a 8-minute food reserve" ("a 8").

### BT11b-7 (LOW-MED UI) Meeting card still covers Explorers/Map, "Part as friends" below the card
Docked card is 632,427 380x220 at 1024 (first and second meetings and a third at t5031). Clear of Alerts/News (796,176 / 910,176), Freezing chip (632,236), Pause/speed/Build/Village/Ages/Council: improved vs BT10-6. It overlaps Explorers (4.5k px2) and Map (4.4k px2). After "Greet them" the dialog grows to 632,314 380x282 but its buttons (Ask / Trade / More options / Part as friends) are laid out to y718, i.e. outside the card (scroll height 804 vs client 280); "Part as friends" required scrolling (I clicked it by DOM).

### BT11b-8 (LOW) Console: `[hearthwild save] rejected: u.buildOrder!==undefined&&(!Number.isSafeInteger(u.buildOrder)||u.buildOrder<1||...` once
Logged once during Game A (before the first sample I read at t~7700; origin unknown, possibly the pre-existing Continue save from an older build on the start screen). Current game units have no `buildOrder` and autosave kept running (lastAutosaveTime 7650). Not reproduced.

### BT11b-9 (LOW) Misc
- Alert chips "Route blocked; finding another task" recur in both games (B t3391, A t7727).
- Stale alert chip "A building is waiting for 1 stone" seen at t693 in B with stone 23 (cleared a tick later).
- Ages > Cultivate tubers > **Test seeds**: `button.click()` from script did nothing; a real mouse click started the trial (probably pointer-event handler; may matter for keyboard/assistive use).
- Ages is a full-screen modal at 1024; the tip text says "Test tubers cultivation" while the row is "Cultivate tubers" collapsed behind a Details chevron with a "Test seeds" button.

## UI5 measurements (pane hidden but screenshots and rects real)

- Recap handle: "Year 3/4" and "Previously" are `hw-dock-handle` buttons in the left dock grid, e.g. Year handle 276,326 136x48 and Previously 84,380 (B, 1024); dock grid 84,164 380x216; no overlap with Realm..Riding rows; same coordinates at 1440 (dock 84,164 380x216). The old `.hw-prev` card overlap (BT10-2) is gone.
- Placement strip `.hw-place`: 560x112 at (88,538) at 1024 (bottom y650, bottom action dock starts y665) and (88,678) at 1440 (y790); no overlap with dock handles, tool rail (x19-71) or bottom bar; text "Hut / Click to place / Leave a 2.2 m walkway..." readable at 1440; Farm strip "Drag to size [ ] width / Too close to another building" has a cancel X. (BT10: 515x215.) Store not separately placed (same component).
- Meeting card vs alerts: see BT11b-7.
- Landing-party/offer note (Kaana, Accept/Dismiss): 1440: 1048,474 380x137, clear of Explorers (1322,616) and Expeditions (1305,680); at 1024 it is inside the collapsed News fold (hit-test returns the canvas), no overlap.
- Tooltip clamp (synthetic pointer events on `.game-tooltip-anchor`, 1024x768): Food chip 74,85 340x254; Stone 732,76 122x52; Build 420,580 228x77; right chip 732,239 292x80 (right edge exactly 1024); Menu 732,34; Explore 12,395 340x102. All inside the viewport (BT10-8 clip fixed). A real mouse hover (CDP) did not raise tooltips in the hidden pane.
- Raid toast: no raid occurred in A (t0-7727) or B (t0-5707), so the "Raiders destroyed" toast fix is unverified.

## Fixed vs still broken vs unverified (since BT10)

Fixed (observed): load crash; recap card overlap; compact placement strip; meeting card clear of Alerts; tooltip clamp; growth tip ("Population has not grown...") and "Plant another field" tip present and sensible; manual water 0 s; hearth entrances 0 stuck; barracks gets built; militia no longer flaps; idle workers lower; no console errors.
Still broken: BT11b-1 (stone), BT11b-2 (clothing), BT11b-3 (food windows/all-tuber), BT11b-4 (lookout), BT11b-5 (housing prompt/dull stretch), BT11b-6/7 (wording, meeting card details).
Unverified: raid toast; Store placement strip; real-mouse tooltips; real frame rate/timings with a visible pane; 8x playability; who triggers auto quarry in manual (a banner said "sent 1 to dig stone" for a hut site).
