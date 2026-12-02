# BT6 browser verification (main 6dfec05, 2026-12-02)

Setup: built-in browser pane (hidden the whole time, so no screenshots: every layout claim is from `getBoundingClientRect` plus `elementFromPoint` hit tests; React clicks via `.click()`). Native pane 1024x768; emulated 1366x768 and 390x844 once each (reset to desktop afterwards). Time driven with `__engine.game.step(0.34)` (later `speed=8`, `step(0.5)`) in loops under 8 s; throughput 6-15 sim s per wall s, falling as the village grew, so year 5 was NOT reached (see "Not reached"). `simulationErrors` stayed empty in all three runs. Console errors: only two `closest is not a function` that came from my own synthetic keydown on `document` (not a game bug).
Worlds: Menu > Start screen > New game > Full Hearthwild > Begin; preset steppe, size 1560, difficulty normal, growth policy "welcome".

## Verdicts

| Item | Verdict |
|---|---|
| UI3 party offer as dock handle | FIXED (with a new LOW overlap, BT6-9) |
| UI3 resource strip People/Food/Logs + More | FIXED at 1024, 1366, 390 |
| UI3 ultimatum strip vs speed bar | FIXED at 1024 (new LOW: covers dispute chip, BT6-10) |
| UI3 defeat text on hearth-only start | FIXED |
| FOOD1 Auto: 15+ people by ~t2700 | PASS (pop 19 at t2275, 20 at t2692) |
| FOOD1 Auto: keeps growing through year 3-4 | FAIL (pop frozen at 20 from t2692 to t4039, see BT6-1) |
| FOOD1 Auto: builds quarries / extra hearths | hearths PASS (2nd at t783, 3rd by t1201); quarries FAIL (none, stone 0 from t1200) |
| FOOD1 food stays above 0 | PASS (never below 100 ready+raw in Auto; ready-only stayed 118-351) |
| Year-in-review card at real rollover (1024) | PASS (appears at t~1807, see BT6-8 for overlap) |
| Auto OFF unattended | survives to t3279 (pop 5, no buildings), with BT6-6 distress |
| Manual player (First Needs) | survives years 1-2 (pop 11), with BT6-4/5 friction |

## Remaining bugs, ranked

### BT6-1 (HIGH) Auto work deadlocks on stone: pop frozen at 20, two foundations stuck for 2500 s, 5-7 idle
- Repro: Full Hearthwild, Auto on at t0, nothing else. Starting stone 16 is spent by t~190 (hearth, hut, farm, warehouse), then stone is 0 from t~1100 to the end of the run (t4039). Auto never builds a quarry and never keeps a stone job (jobs list never has `stone` after t~190).
- Evidence: `warehouse` (plannedCost wood 87 / stone 29) placed t~1545 and `hut` (wood 43 / stone 4) placed t~2200 are still `build=0` at t4039 (2500 s). Jobs at t3421: `food 11, - 7, wood 2`; idle workReason "All suitable work sites are occupied" x5. Pop 20/20 from t2692 to t4039 (hut cap), wood piles to 150-220. No builder assigned to either foundation. Contrast: the BT5-2 complaint (pop never grows) is better (5 -> 20) but the village still stops at 3 huts.
- Why it matters: this is exactly the "builds quarries" part of FOOD1 and it does not happen. Growth is capped by a 4-stone hut.

### BT6-2 (HIGH) Auto: water 0 for 2000+ s, every villager "Thirsty", hp 100% -> 60%
- Repro: same Auto run. At t1807 alert chip "Thirsty 16", Water cell "Water 0, <1 days"; `survival.waterShortageSeconds` 349 at t1807, 694 at t2153, `thirstSeconds` 816 by t2275; total hp 816/816 -> 559/960 (58%) by t3520, banners "weakness from hunger and thirst" every ~40 s. No `well` is ever built by Auto (building list: hearth, hut, farm, warehouse, smokehouse only).
- Water hauling stalls: one villager at (-125,-37) holding 24 L, workReason "Water cargo waiting for a reachable camp or store" for 300+ s, 5 m from a finished hearth. An unfinished warehouse foundation stood at (-122,-38), 3 m away; possible cause (path/drop-off blocked by the stuck foundation), not proven.
- Nobody dies (pop still grew 16 -> 20), but this is a permanent 40% health debuff and an alert the Auto player cannot clear.

### BT6-3 (HIGH) Auto village has zero defence and rivals declare war on weakness
- Same run, t~2880: two rival campaigns `declared` with reason "weakness" (teams 2 and 5), a third (team 1) at t~3800. `armed=0` the whole time. One campaign withdrew; team 5's 8-man army has been `marching` since t3177 and was still 113-466 m out at t4039 (860 s: likely stuck pathing, not verified). Outcome of the fight not reached.
- Also: neighbour "encounter" modals pause the game 3 times in the first 330 s of an Auto run (Oron t246, Khuron t280, Enila t328) and again t~2150, so an unattended Auto village repeatedly freezes waiting for "Part as friends".

### BT6-4 (MED) Manual play: Stone button silently does nothing
- Repro (Auto off): place and finish a quarry (stone outcrop 55 m away), select 2 people, press Stone in the selection card (or `assignJob('stone')`). They walk to the quarry and stand there with job `stone`, `jobLock=false`, workReason "Manual work - select this resident and give an order"; stone stays at 5 for 150 s, a hut waits "Waiting for 3 stone". Giving them the quarry as `node` with `order='gather'` (what right-click does) fixes it immediately ("Excavating the mountainside", 24 stone per trip).
- The same button works for Food and Logs, so this reads as a silent stall.

### BT6-5 (MED) Manual play: first field is gated behind an undiscoverable step
- First Needs only says "press Food". Placing a field returns false with banner "Bring home 8 wild crop food for 4 samples. Choose Test seeds in Knowledge, or enable Auto work..." (5 s banner). The action is the "Test grain cultivation" button in Ages > Knowledge; after one villager finishes the 30-45 s trial ("Cultivation trial complete") the field places. Nothing in First Needs points there.

### BT6-6 (MED) Auto OFF, nothing touched: survives but in permanent distress
- Fresh Full start, only stepped. Banner "Nobody is working" at ~t46-100, idle rescue at ~t457 (all 5 -> `food`). No buildings ever. t1746-1902 food 0 (grainSheaves 188 and rawMeat 119 spoiled by winter, no storehouse), hp 147/240 low point, recovers on wild grain. t3279 (Winter Y2): pop 5, hp 178/240, "Thirsty 5, Cold 2". No Defeat. Pop never grows.

### BT6-7 (MED) Manual play: water/grain bottleneck shows up as "Food 1.4 days" with 227 raw grain in store
- Player followed the prompts (hearth, hut, test seeds, field, hut, quarry, warehouse, extra hearths). t1758: pop 11, 4 hearths, Food tooltip "Pantry 265 of 376: 38 ready to eat, 227 raw grain and fish", "Food runs out in about 81 s". Chip: "Harvest backlog - collect drinking water for grain meals". Water 0, `waterShortageSeconds` 1007 by t2509, a well built at t1976 did not clear it ("The wells run low. Yields falter." drought banner). hp 528 -> 323 (61%) then recovered to 378. Raw backlog vs ready: the Food display does say it (good), but the advice "send people to berries, game or fish" is wrong for this case (the fix is water).
- Wood hit 1 at t2779 because my helper kept everyone on Food; a human would balance, so treat as soft.

### BT6-8 (LOW) Year-in-review card covers the speed bar (and, on phones, the work chips)
- 1024: card 88..380 x 92..245, its X sits over the left 7 px of Pause (373..425). 1366: card 537..829 x 92..245 covers Pause and Normal speed (715..825) entirely (elementFromPoint returns the card / its X). 390x844: card 98..293 x 92..330 covers Pause, Normal, Double, and the "Work backlog" chip. The card stays until dismissed.

### BT6-9 (LOW) Opening a dock handle while the Build tray is open overlaps them
- 1024: party dock panel 84..464 x 380..648 vs tray 88..620 x 374..650; Village / Food tabs under the panel. Panel is scrollable (266 px, content 400) so its Refuse / Look / Later row at y725 is below the visible panel and needs a scroll. 390: expanded "More" dock list runs to y804 over Village / Ages / Council in the bottom dock (hit tests land on the handles), and the collapsed "More 2" button (74..200 x 270..318) sits over two "Food guard active" chips.

### BT6-10 (LOW) Ultimatum strip covers the dispute chip
- 1024: strip 88..344 x 88..188 over "Watch - Mourning" / "Hide these disputes" (13..226 x 89..133). On 1366 and 390 that chip is unreachable anyway: `.hw-dispute-main` has `pointer-events:none`, elementFromPoint returns the canvas.

### BT6-11 (LOW/info) Pause-on-meeting in the middle of a sim loop needs a click per meeting
- A neighbour meeting sets `state.paused` and the game stays paused until "Part as friends" is clicked (expected). Noted only because it fires ~every 35-100 s early with five neighbours near.

## Verified-fixed detail

- Party handle: injected a land party (hall = hearth, 3 adults, expiresAt +300). Dock gained a ninth handle "Party 5 min 1" at 77..266 x 162..214 (1024); all nine handles and all six speed buttons pass hit tests with the banner folded. Opening it gives a dock panel (not the old floating banner at 232..792 x 84..399). 390x844: handles collapse behind "More 2"; Party is the first entry.
- Resource strip, fresh start 1024: ul `.hw-res` 82..316, buttons People 5/5 (83..146), Food (146..212), Logs (212..269), "More stores: Stone 16, Water 23" (269..315); scrollWidth == clientWidth. After growth at 1366: People 20/20, Food, Logs, More (604..654), all hit-testable. 390: 68..382, all four hit-testable. Stone/Water now live behind the More popover.
- Ultimatum: injected campaign (phase `demand`, 25 food / 30 logs, expires +400): modal opened and paused; "Think it over" resumed; strip 88..344 x 88..188; speed set 373..715 untouched (88..344 < 373); handles shifted down to y192+ and stay clear. No overlap with the Party handle (190..242).
- Defeat: wiping a hearth-and-hut village gives "Defeat - The hearth has gone cold and the village is no more." (state.endReason and dialog text), no "Town Hall" wording.
- Year-in-review: Auto game, stepped across t1797 -> 1807: `.hw-prev.hw-year` "Year 1 in review / 1 birth / What happened / Don't show yearly reviews" rendered.

## Food series (Auto ON, FOOD1)

| t | pop | hearths | huts | food total | ready | raw backlog |
|---|---|---|---|---|---|---|
| 480 | 5 | 1 | 1 | 215 | 61 | fish 108, meat 21, berries 25 |
| 616 | 5 | 1 | 1 | 235 | 56 | fish 133 |
| 783 | 6 | 2 | 1 | 307 | 66 | fish 181 |
| 1201 | 12 | 3 | 3 | 511 | 157 | grain 281 |
| 1680 | 16 | 3 | 3 | 439 | 200 | grain 199 |
| 2275 | 19 | 3 | 3 | 453 | 246 | grain 169 |
| 2791 | 20 | 3 | 3 | 1157 | 323 | grain 786 |
| 3954 | 20 | 3 | 3 | 1127 | 273 | fish 152, grain 620 |

Raw-fish backlog exceeded ready food 3:1 at t783 and a second hearth appeared right then (FOOD1 works). Raw grain 786 vs ready 323 at t2791 never prompted a 4th hearth (needs wood+stone, see BT6-1).

## Not reached
- Year 5 and years 3-4 for a manual player (sim throughput fell to ~7 sim s per wall s past t3000). Auto reached t4039 (year 3), manual t2912.
- Outcome of the declared-war campaigns (the marching army never arrived by t4039).
- Real-time `Fire!`, ship/slipway, strained-building rows (same as BT5).
- 1366x768 and 390x844 ultimatum strip, 390x844 baseline screenshots (pane hidden; geometry only).

## Ranked
1. BT6-1 Auto stone deadlock (no quarry, stuck foundations, growth capped at 20).
2. BT6-2 Auto water 0 for 2000 s, all thirsty, no well, water cargo stuck.
3. BT6-3 Auto has no defence vs "weakness" declarations; meeting modals freeze unattended Auto.
4. BT6-4 Stone button idles people silently.
5. BT6-5 First field gated by an unlisted Knowledge step.
6. BT6-6 / BT6-7 unattended and manual distress (thirst, raw backlog).
7. BT6-8..10 overlap LOWs.
