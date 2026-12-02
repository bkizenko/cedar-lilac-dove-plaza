# BT5 browser re-verification (release 2026-12-02 ~12:0x, main 2aeb242)

Setup: built-in browser pane (hidden the whole time; screenshots worked, DOM rects cross-checked). Native pane 1024x768, emulated 1366x768 once. Time driven from the page with `__engine.game.step(0.34)` (there is no `window.game`; use `window.__engine.game`). Loops must stay under ~5-10 s per call or the tool returns "Internal error" (the page keeps running). Game started from Menu > Start screen > New game > Full Hearthwild ticked > Begin. `simulationErrors` stayed empty; no page errors.

## Verdicts on the BT4 bugs

1. BT4-2 Auto ON, no player action: FIXED. Fresh Full start, Auto toggled on at t=0, nothing else touched. Hearth + hut by t60, field by t121, storehouse by t241, smokehouse by t1000. Survived year 1 into Winter Y2 (t3475): food 724, wood 369, no Defeat. Residual: see BT5-2 (pop never grows).
2. BT4-3 Auto OFF default: FIXED (marginal). Banner "Nobody is working: Auto work is off. Select your people and press Food, or turn Auto work on." shown at t~46-91 (first banner, 10 s, no pause). Idle rescue fired at ~t460-480 (all 5 on `food`, banner "Food is running out and 5 people were idle..."). No Defeat at t1500 or t1849 (pop 5; food was 0 from ~t1387 to ~t1800, hp dipped to 148/240 total then recovered, "Filrewen is hurt: weakness from hunger and thirst (serious)"). Survives but only just: no buildings, no growth, food 0 for ~400 s.
3. BT4-1 "Begin again" keeps Full Hearthwild: FIXED. After Defeat (forced by zeroing all units/buildings), Begin again gave a new world with methods/realm/forces/fires/victory/siege/injuries/farmDepth/neighbours/ships/languages/civs/settlements/quests all non-null, `.hw-hdock` not hidden, 8 handles. Note: Auto work resets to off, and the world became preset lakeland / pangaea / size 1560 (not the previous map); acceptable but "same world options" is only true for the system flags.
4. BT4-4 volunteer-party banner vs Build tray / dock: NOT FIXED (see BT5-1). Injected a land party (3 people) into `state.settlements.parties`.
5. BT4-12 stale "Previously" recap: FIXED. No `Dismiss recap` card on the fresh start nor after Begin again (checked at t=0.03 and t=0.87).
6. BT4-6/7/8 at 1024x768:
   - People counter: NOT FIXED in a new form (BT5-3): cells are no longer under the Time panel but the resource list is clipped.
   - Selection card: FIXED. 5 villagers selected: card 88..508 x 338..756, handle rows end at y320, no overlap; header "5 people" visible.
   - PAUSED pill: FIXED. Pill 865..1012 x 142..180, speed bar 373..715 x 94..146: no overlap (0x4 px vertical edge only).
   - Year-in-review card: NOT VERIFIED. Crossed t=1800 (Spring Y2) by setting `state.time`, no card appeared (lifeHistory had 5 entries); the card needs a real React render across the rollover, which a hidden pane may not give. Re-test with the pane visible.
7. BT4-10 ultimatum figure vs HUD: FIXED for the number. Dialog "You hold 92 food and 135 logs" while HUD cell said "Food 92, 9.7 days, falling" (injected campaign, phase demand, 25 food / 30 logs). Pay not verified (my synthetic campaign was set to `withdrawn` by the tick; "No demand is waiting" banner). Strip placement: NOT FIXED (BT5-4). Queued-behind-meeting: not reached.

## New / remaining bugs, ranked

### BT5-1 (MED) Volunteer-party banner still covers the Build tray tab row, and now (at 1024) the dock handles and the speed bar
- Repro: land party offer open, open Build.
- 1024x768: `.hw-party-banner` 232..792 x 84..399 (z-index 30, absolute). Quests, Neighbours (covered by banner buttons), Peoples, Forces, Riding and siege (covered by `hw-hl-actions`) unreachable; Normal speed button (431..483 x 94..146) covered by "A party asks your leave"; tray tabs Village/Food/Industry/Defense (y329..381) covered.
- 1366x768: banner 463..1023 x 84..399. Dock handles are now clear (improved), but tray tabs `Village` 593..825, `Food`, `Industry`, `Defense` (y329..381) are all covered (elementFromPoint returns `hw-hl-actions`).
- After "Later" the collapsed chip (`.hw-party-chip`, 381..643 x 84..119 at 1024) still sits on the speed bar (Pause / Normal / Double / Four-times covered).
- Expected: banner placed away from tray/dock/speed bar, or collapsed while the tray is open.

### BT5-2 (MED) Auto work village never grows: pop 5 for 3475 s (two years)
- Same Auto-on run as item 1. Buildings at the end: hearth 1, hut 1, farm 1, warehouse 5, smokehouse 1. Wood 369, food 724, stone 0. No second hut, no field expansion, 5 storehouses. In a later Begin-again game the banner "Auto work laid out new housing: the village is out of spare beds" appeared at t~2 with only a hearth. So survival is fixed but Auto does not expand housing (stone 0 stuck, wood unused), the village sits at 5 forever (BT4 contrast run got to 24 with player-placed hall/huts).

### BT5-3 (MED) People counter / Water / Stone cells clipped by the resource strip at 1024 and 1366
- `.hw-res` (overflow auto) is capped by `.hw-top-left`. 1024: strip 143..354 (scrollWidth 409, clientWidth 210), Stone/Water/People cells (312..552) lie outside it; elementFromPoint returns the canvas. Screenshot shows only Food and Logs plus a cut-off Stone icon. 1366 (party banner up): strip 235..696 (sw 596, cw 459); People (711..833) clipped; Water fine. The Time panel is not the cause any more (it starts at 660+ at 1024 and ~1000 at 1366), the top-left box is just too narrow. Population is unreadable at the native pane size.
- (The "4 idle" chip at the right is idle workers, not population.)

### BT5-4 (MED) Ultimatum strip at 1024 covers the speed bar and the party chip
- `.hw-ult-strip` 88..524 x 88..168 vs speed controls 373..715 x 94..146: Pause/Resume, Normal speed covered (elementFromPoint returns the strip). Also covers the collapsed party chip and the top row of the dock handles. "Answer now" works. It no longer overlaps the resource cells.

### BT5-5 (LOW) Defeat text "The Town Hall has fallen." in a hall-less start
- Still shown when the village (hearth/hut only) is wiped out.

### BT5-6 (LOW) Quests panel for a fresh Full game shows "No quests yet" correctly; offer card renders "46 m west / Look there / Not now". Not-now declines (`declined: foundHall:2`), no errors. There is no separate "accept" button; "Look there" only pans. (Quest was injected into `state.quests.open`; natural offers need pop 8.)

## Passed / reached
- Fire: injected a burn (state.fires.burning) on the hearth. Forces panel: "FIRE: 1 BURNING (10%)", "Cut a firebreak across clear ground between roofs (4 wood)", "Cut a firebreak", "Fire steward: off", Stress map and Route grades buttons; no errors. The `Fire!` banner is only produced by igniteBuilding, which I could not call, so alert text under a real ignition is untested; structures row read "Every building stands sound" (strained-building rows not reached).
- Industrial readiness card: set tribe age to Renaissance (5) so the Ages modal shows "Industrial not ready", "Need 175 residents", People 5/175, Food 88/960, Timber, Stone, Copper 0/80, Iron 0/64, "Coke in store (kept) 0/12", "Pig iron in store (kept) 0/8", "Ironworks finished 0/1", and "Complete Storehouse and Crafting shelter and Forge and Market and Temple and Academy and Ironworks before advancing". Renders clean. Age restored to 0 afterwards.
- Ultimatum modal: pauses, shows price, hold figures, "Think it over" keeps the clock and shows the strip with "Answer now".
- Dock: 8 handles on a fresh start, all clear at 1366 baseline.
- Meetings: a representative meeting opened on its own at t~763 (Auto off game), paused the game; "Part as friends" resumed it.

## Not reached
- Ship / slipway dock panel (needs a slipway; no practical way to place one in the time).
- Strained-building rows, real ignition alert, ultimatum queued behind an open meeting, Pay path, 8x arrival, Year-in-review at 1024.
- Auto-off path was only run at default 1x loop speeds with step(0.34); results match what the sim does but the pane was hidden throughout.

## Ranked
1. BT5-1 party banner still covers tray tabs (1024 and 1366), dock/speed bar (1024).
2. BT5-3 People/Water/Stone cells clipped (population unreadable at 1024; at 1366 when the banner is up).
3. BT5-2 Auto work never grows past 5 people.
4. BT5-4 ultimatum strip covers the speed bar at 1024.
5. BT5-5 "Town Hall has fallen" wording.
