# BT10 browser re-verification (main 3e9189d, 2026-12-02/03)

Server: `/__hearthwild_health` returned `{"service":"hearthwild-play","release":"2026-12-03T01-19-05-831Z"}` (expected). Page hard-navigated (`?r=bt10`); bundle `assets/index-Z0WdIMX7.js` (BT9 was a different hash). New game worldOptions now carry `flowFieldVersion:1, openingSiteVersion:2` (BT9 builds had them dropped), so the shared-routes fixes were live for the first time.

Method: built-in pane (this time visible: real screenshots and real clicks worked, plus DOM rects/`elementFromPoint`). Both games started via Menu > Game > Start screen > New game > "Full Hearthwild" (all 14 options + calm soundtrack = 15 checked) > Begin; seed injected by wrapping `Game.prototype.reset` (as BT9). Time driven with `game.step(0.34)` loops of <= 7 s per call. Sim speed fell to ~25-50 sim s per call at pop 30+, so **year 5+ (t>=7200) was NOT reached in either game**: Game A stopped at t=4992 (year 3, winter), Game B at t=5174 (year 3, winter). Console: nothing but my own log line; `simulationErrors` empty in both games; no "Invalid physical food quantity".

Harness caveats (mine): sim stepped outside the render loop, so HUD chips lag by up to a few real seconds (stale chips right after a RUN call cleared after a short wait; not counted as bugs). In Game B I hand-clicked: select (drag box), Food, Collect water, Ages > Test tubers cultivation, Build > Food > Field, Hut, Store placements (real mouse hover/click on terrain), and answered a meeting card. Later job assignment and extra huts/fields used `assignJob` on selected units and `placeBuilding(findPlaceSpot)` (what the buttons call). My policy over-built huts around t1800-2100 (HUD cap read returned 0 mid-re-render; same harness slip as BT9) and over-staffed wood (stock 1000+); those are not game bugs.

## Game A: seed 178642132, Auto ON, real new game

| t | pop/cap | food | water | wood | stone | finished buildings | armed | cold |
|---|---|---|---|---|---|---|---|---|
| 639 | 6/10 | 148 | 44 | 84 | 25 | hearth2 hut1 farm1 wh1 | 0 | 0 |
| 1128 | 8 | 329 | 56 | 134 | 32 | hearth3 hut3 farm2 wh2 smoke1 palisade1 | 0 | 0 |
| 1429 | 13 | 337 | 70 | 113 | 42 | hearth4 hut4 farm2 wh2 smoke1 palisade3 | 0 | 4 |
| 2245 | 19/25 | 204 | 134 | 184 | 42 | hearth4 hut4 farm4 wh2 | 6 | 4 |
| 3034 | 24/25 | 665 | 152 | 133 | 45 | hearth4 hut5 farm4 wh5 | 7 | 6 |
| 3502 | 30/30 | 334 | 142 | 288 | 25 | hearth5 hut6 farm4 wh5 | 8 | 29 (winter Y2) |
| 4065 | 31/35 | 806 | 170 | 279 | 18 | hearth6 hut6 farm6 wh5 | 0 | 4 |
| 4517 | 34 | 876 | 247 | 150 | 14 | hearth6 hut6 farm6 wh5 palisade3 quarry1 | 8 | 0 |
| 4991 | 40/45 | 1232 | 201 | 325 | 9 | hearth6 hut7 farm6 wh5 smoke1 palisade3 quarry1 | 8 | 23 (winter Y3) |

Food zero 0 s, water zero 0 s, thirsty 0, hungry 0 all game, hp 88-100%. Pop 40 at t4991 (BT9: 30-37 at the same t). `noent` (workers with "No reachable workplace entrance") was 0 at every sample; closest hearths 9-10 m apart (BT9: 4-8 m). No hut piling (7 huts for 40 pop). 5 warehouses at pop 25-40 is on the heavy side but not over cap.

## Game B: seed -1533393147, Auto OFF, first-time-player flow

| t | pop | food | water | wood | stone | notes |
|---|---|---|---|---|---|---|
| 40 | 5 | 112 | 46 | 58 | 16 | Food pressed for all 5, Collect water pressed once (banner "Water carrier dispatched") |
| 240 | 5 | 346 | 38 | 4 | 10 | field and hut placed by hand; hut built by ~t350 |
| 506 | 6 | 285 | 26 | 91 | 4 | 2nd hearth done (13 m from 1st) |
| 800 | 6 | 151 | 38 | 129 | 4 | store site waiting for 11 stone; chip says quarry |
| 1100 | 7 | 154 | 48 | 216 | 4 | quarry finished (someone built it without orders) |
| 1500 | 9 | 174 | 66 | 164 | 46 | store + 3rd hearth finished; stone flowing |
| 1800 | 11 | 122 | 88 | 161 | 78 | year 1 ends, year review in dock |
| 3000 | 16 | 339 | 99 | 693 | 223 | pop slow, plenty of beds (9 huts) |
| 3600 | 20 | 361 | 135 | 1037 | 346 | |
| 4200 | 25 | 678 | 190 | 1058 | 406 | 5 fields (seeds 34 in stock) |
| 4800 | 30 | 1388 | 160 | 1042 | 526 | |
| 5174 | 31/50 | 1489 | 163 | 1002 | 592 | winter Y3, cold 26 of 31, hp 98% |

Water zero cumulative: **0 s** (BT9: 973 s). Water min 26 L (t~506). I pressed Collect water once (t10); after that nothing reached 0 and no thirsty alert ever showed, so the water recovery appears to be automatic now (carriers appeared on their own; I did not catch the rescue banner text). Food zero: 0 s. Thirsty/hungry: 0. hp 96-100% until winter.

## Verdicts on the requested items

| Item | Verdict | Evidence |
|---|---|---|
| Release live | PASS | health URL = 2026-12-03T01-19-05-831Z, new bundle hash, `flowFieldVersion:1` in worldOptions |
| BT9-1 manual water zero window | FIXED (this seed, with my one press at t10) | water 26..190 L for 5174 s, wss 0, 0 thirsty. Not retested with an all-Food-locked village; I kept some workers on non-Food jobs. |
| BT9-2 ghost alert chips / carry-over into a new game | FIXED | Game A ended with 4 chips (stone-site, waiting-for-stone, Food guard, landing-party note); at t0.03 of Game B chips were only [First Needs, Food, "4 idle"]. Chips elsewhere deduped (one chip per distinct tip, e.g. "Cooking hearth site has had no work for 3 min ... (+1 more)" shows the +N). |
| BT9-3 opening deadlock (hut/warehouse/stone) | FIXED (opening) | manual hut at t~240 built by ~t350; 2nd hearth t506; store+quarry unblocked by t1100-1500. Waiting reason now surfaces as a banner ("Storehouse planned - Waiting for 11 stone - No stone is known nearby: explore for outcrops, then build a quarry.") and as a chip ("2 buildings are waiting for 11 stone: select people and press Stone (no outcrop is worked yet: build a quarry beside one, Build > Industry)"). Stuck-site chip fires at 3 min ("Cooking hearth site has had no work for 3 min: Waiting for 2 stone ... finish the quarry so miners can dig stone"). Note the game placed the quarry itself (at 106,202; the nearest known outcrop was 25 m from the hearth) and I never saw who triggered it. |
| BT9-4 boxed-in hearths/sites | MOSTLY FIXED | A: 0 "no reachable workplace entrance" samples; hearth spacing 9-10 m. B: hearths 10 m apart, no boxed-in worker except one "No reachable cache for the finished goods" at t4298 (worker at 177,172 next to the only warehouse 6 m away, huts at 8 and 10 m) which cleared. |
| BT9-5 year card overlap | PARTIAL, see BT10-2 | Year review is now a "Year N" chip + dock card (84,380 380x218 at 1024; 97,445 at 1440), under the Realm..Riding row (rows end y374), no overlap, single Dismiss. BUT a separate `hw-prev` "Previously / Last year in the village" card still overlaps those rows at 1024 and 1440. |
| BT9-6 cooking limit | UNVERIFIED | B pop never reached the cooking cap (food 1400, 4-5 hearths, no "Cooking is the limit" tip seen); A had 6 hearths. |
| BT9-7 Auto wood/stone starvation and winter cold | STILL WEAK | A stone 9-25 for 1500 s (barracks stuck "no work for 21 min: Waiting for 16 stone (+1 more)"; only 1-6 miners); wood fine (150-370). Winter cold: Y2 winter 30 of 30 people cold at t3400 (hp 98 -> 90), Y3 winter 23 of 40; no deaths seen; cold exposure 14k person-s by t3400. |
| BT9-8 lookout/defence | PARTIAL | A placed a barracks (t3708) so the trial path advanced past BT9 (never started), but it never got builders for 1300 s (stone). Armed count flaps 8 -> 0 -> 8 around winter (t3774-3992 and t4383): 0 armed through spring then 8 again. |
| BT9 idle workers | STILL PRESENT in A | 4-13 of 30 workers with no job at many samples (13 idle at t3199 with pop 30, 9 at t4991); wood and food never short. |
| Meeting card docking | FIXED (shape) / residual | Appeared at t~265, ~819, ~3985 in B. Card is now `encounter-docked` while paused: 1024: x632 y92 380x316; 1440: x1048 y92 380x468. Pause/Resume, 1x/2x/4x/8x, Build, Village, Ages, Council, Wonders, Realm..Forces, Peoples all hit-test OK at both widths. Still covers the Alerts toggle and the Freezing "Find" chip (hit-test returns the card). The Part as friends button is below the fold inside the card (scrolled list). Game pauses and resumes correctly. |
| 1024 / 1440 layouts, no dialog | PASS | speed bar, dock, tool rail, top strip all hit-test as themselves; chip row 235x70 at 1024, 76x70 at 1440. |
| Materials HUD chip | PRESENT | top strip shows pop/cap, food, logs (e.g. 31/50, 687, 1002) with a "..." for more stores (stone, water). |
| Hearth spacing / walkway refusals | CLEAR | hover text: "Too close to another building" (red, in the placement panel) and "Leave a 2.2 m walkway so people can reach the doorways of this and the neighbouring hut". Placement panel itself is large (see BT10-4). |
| Second crop prompt / Test seeds | UNVERIFIED | grain samples never came home in B (tribe `cropSamples` = tubers only to t5174), so no prompt and no Test seeds button. The Food tip after the field disappears at t113 and never returns (BT9 had a recurring one). Seeds 34 in stock but nothing suggests a 2nd field when food is falling (t2549 food 151 and dropping) until the "Place another field - 4 seed baskets" button in the Ages panel. |
| Enjoyable or dull | Dull in B t1000-4000 | very little to do after the opening; pop 14-16 for 1000 s with 45 free beds and no explanation (growth chip/tip absent); food and water fine. Opening 0-300 s is clear and well signposted. |
| Console / simulationErrors | CLEAN | none |

## Bugs, ranked

### BT10-1 (HIGH) Auto (A): barracks/lookout site starved of stone for 1300+ s; stone job count stays 1-6
Seed 178642132, Auto on. Barracks placed t3708 at (226,-334), hp 89/640, build 0; chip "Barracks site has had no work for 21 min: Waiting for 16 stone (+1 more)" at t4517 and "2 buildings are waiting for 24 stone: select people and press Stone." (tells the Auto player to do manual work). Stone 9-25 with 9 jobless workers at t4991. Auto should dig stone for a stuck defence/housing site.

### BT10-2 (MED UI) "Previously" card (`.hw-prev`) still overlaps the Realm/Quests/Neighbours/Halls/Peoples/Legacy/Forces/Riding rows
Both widths: 1024 card 88,92 256x352; 1440 card 88,92 520x196 (overlap with each row button 4.5k-8.7k px^2; `elementFromPoint` at (200,150) returns the card). It also stays after the year recap moved to the dock and appeared stale (still "Last year in the village: 2 arrivals..." at t3500 and t5200). Fix: move it into the same dock slot as the Year chip or auto-dismiss.

### BT10-3 (MED UI) Stale "Raiders destroyed 0 1 0" toast never expires
Present at every sample from t1100 to t5174 (4000+ s) in B, drawn over the right column (y~310-365 at 1024). Probably a combat summary that was never acked.

### BT10-4 (MED UI) Build placement info panel covers the lower-left village view and collides with the Realm/Quests row at 1024
While placing a Hut/Store the "Hut / Click to place / refusal text / SOUND Ground / Storeys" panel is ~515x215 at the centre-left, the left chip rows draw on top of its text (screenshot at t~650). Refusal text is readable but the panel hides the camp being built into.

### BT10-5 (MED) Manual: no prompt to plant a second field while food drops and seeds are 34
B t2300-2700: 1 field, food 151..322, tribe seeds 34, First Needs tip gone since t113, no chip. Only the Ages > "Place another field - 4 seed baskets" button exists. Also no explanation why pop sits at 14-16 (cap 45) from t2300 to t3100 and at 25-26 (cap 50) from t4200 to t4750 with food 600-1400. A "why no births" line would help.

### BT10-6 (LOW) Meeting card (docked) still covers Alerts toggle and the first alert chip (`Find`); Part as friends needs an inner scroll.

### BT10-7 (LOW) Auto: 8-13 idle workers at times with wood 100-370 and stone 9-25 (jobs row in the table); armed militia flaps 8 -> 0 -> 8 across seasons.

### BT10-8 (LOW) HUD/tip text nits
- First Needs tooltip is clipped above the viewport top when opened (Food tooltip header at y<0 in the 800x600 screenshot).
- Village Stores shows red "Illness risk x1.3 - Crowded homes" with 5 people and no hut at t0 (true in-game, but alarming for a first screen).

## Fixed vs still broken vs unverified (since BT9)

Fixed (observed): ghost/carried-over alert chips; manual water zero window (0 s vs 973 s); opening deadlock (hut/hearth/store/quarry by t1500, waiting reasons now in banner and chips); boxed-in hearths in Auto (0 boxed samples, 9-10 m spacing); year review moved to dock chip, no overlap, single Dismiss, fine at 1024 and 1440; meeting card docked even while paused and no longer covers Pause/speed/Build/Village/Ages/Council/People; "Four tuber samples" wording; stuck-site chip fires at 3 min; pop growth in Auto (40 at t4991).

Still broken: BT10-1 .. BT10-5 above (stone starvation for stuck sites in Auto, `hw-prev` overlap, stale raiders toast, placement panel size, missing second-field/births guidance).

Unverified: year 5+ (neither game got past t~5200: ~25 sim s per 7 s call at pop 30+); second-crop prompt and Test seeds (no grain samples in B); defence/lookout trial completion; cooking-limit behaviour; a fully Food-locked manual village for water (kept some workers on other jobs); who triggers the auto-placed quarry/hearths in manual mode (Food guard?); the Alerts "+N" overflow chip with 5+ distinct chips (at most 7 chips in A, all rendered).
