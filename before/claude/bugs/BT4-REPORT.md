# BT4 browser report (built-in pane, release 2026-12-02T10-25-40, main 9d57f02)

Setup: Browser pane hidden the whole session (rAF throttled; fps ~1; screenshots worked intermittently and were cross-checked with DOM rects). Native pane 1024x768; emulated 1366x768, 1920x1080, 390x844 (phone not reloaded, indicative only). Game time driven with `game.step(0.34)` loops from the page (hidden pane gives about 0.27 game s per wall s at 8x), UI used for: new game + Full Hearthwild checkbox, Auto work toggle, speed 4x/8x/1x/pause/resume, Food job button, handle dock panels, Legacy, Ages, ultimatum modal buttons, meeting panel, Arm selected adults. Buildings were placed via `game.placeBuilding`. Console: `read_console_messages` returned nothing all session; I also hooked window error/unhandledrejection/console.error: zero entries. `game.simulationErrors` empty. JS heap 495-609 MB.

Played: four Full-Hearthwild games (all new systems ticked). Game 1 and 2: Auto work off (no orders / Food order at t=1). Game 3: Auto work on, nothing built. Game 4: Auto work on + hearth/hut/hall/fields, played to Spring Y4 (t=5668, pop 24, food 750) = through all of year 3. Two earlier games were started with "Begin again" and turned out NOT to be Full Hearthwild (see BT4-1); their data is not used below except where marked.

## Verdicts by checklist item
1. First Needs food chip + year-1 survival: chip works and is keyed to reserve seconds, but year 1 is lost without player action in BOTH modes (BT4-2, BT4-3). Pass only with manual orders (Auto off + Food job at t=1: pop 5, food 96-188 to t1868) or hearth+hut+hall+fields placed (Auto on: pop 5->24, food 60..1044).
2. BF2/LAY layout: dock back, handle dock intact, 1920x1080 clean. NOT clean at 1024x768 and 1366x768 once a volunteer-party banner, alerts or a selection card is up (BT4-4..BT4-8).
3. Ultimatum modal: reached twice and verified (pause, Pay, Refuse, Think it over, Answer now, strip, war declared). Ishaku ultimatum + Pay were in the non-Full "Begin again" world; Eshmai ultimatum + Think it over + Refuse were in the Full world. Findings BT4-9..11.
4. Realm / Quests / Halls / Peoples / Neighbours / Forces / Riding and siege / Legacy(Victory) panels all open, render text with no NaN/blank/errors. Settlements: reachable only as the Halls panel ("Found a hearth"), quest "Found a second settlement" and the volunteer-party banner (found colony/chartered town/daughter city).
5. Console: no errors (see above).
6. Farm depth card present (Crop & soil, Next spring rotation, Rest soil this year, Expand plot, harvest forecast); siege card present (Riding and siege: saddles, assault ladders with cost/crew/"frame sound (margin 1.41)", disabled reasons); injuries: banners ("recovered from a battle wound, well cared for"), unit card "still recovering from a wound", Condition 20%. Industrial-age readiness card NOT reachable (Stone Age, Bronze needs 50 residents, I had 24; the Ages modal has no Industrial card/tab until then).

## BT4-1 (HIGH) "Begin again" after Defeat restarts WITHOUT the Full Hearthwild options
- Repro: new game with Full Hearthwild ticked, lose (or let Auto-off village starve), press "Begin again" on the Defeat card.
- Expected: same world options (or back to the start screen).
- Actual: new world is size 1040/archipelago with `state.methods/realm/forces/fires/victory/siege/injuries/farmDepth/neighbours/ships/languages/civs/settlements/quests` all `null`, `state.worldOptions` = {size, layout, randomLayout, openingSiteVersion, preset, mapgenVersion, rulersVersion}. The handle dock root is `<div class="hw-hdock" hidden>` with no buttons (no Realm/Quests/Halls/Peoples/Forces/Legacy at all). The old HUD DOM from the previous game lingers for a moment so it looks fine in a text dump. A fresh start from Menu > Start screen > New game with the box ticked gives all systems `ok`.
- Evidence: element `.hw-hdock` hidden="", `.hw-dock-handles` childless; `Object.keys` of the state fields above.

## BT4-2 (HIGH) Auto work ON with no player action: whole village dies of hunger in year 1 (Full Hearthwild)
- Repro: new game (Full), turn Auto work on, do nothing else, run.
- Actual: pop 5, food 120 -> 96 (t336) -> 160 (t538) -> 132 (t825) -> 79 (t1150) -> 126 (t1491) -> 0 (t1684); chip "Food runs out in about 87 s. Send people to berries, game or fish now (right-click them)." at t1684; DEFEAT "The Town Hall has fallen." at t1811, pop 0, no buildings, wood 409 unused all game. Auto work never built a hearth, hut or field and never planted. (BF2/BF3 claim Auto work lays out a paid field near the hall; there is no hall at the start of a browser game, and the start has no building at all.)
- Expected: a passive Auto start survives winter 1 or the chip/alert tells the player to build; stock of 409 logs sat unused while people starved.
- Contrast: same style start with a hearth + hut placed at t=0 and Auto on kept food 60..216 through winter and grew to 24 people by year 3.
- Side: Defeat text says "The Town Hall has fallen" in a game that never had a Town Hall.

## BT4-3 (HIGH) Auto work OFF: nobody works; hint is visible but starvation is quick, and Food-only orders late are not enough
- Repro: new game (Full), leave Auto off (default). Chip: "Food lasts about 738 s ... Auto work is off, so 5 people are waiting for orders: select them and press Food ... or turn Auto work on." (text correct, element `.hw-firstneeds button[aria-label]`). No pause, no banner, no popup.
- Actual with no orders: food 120 -> 78 (t239) -> 44 (t433) -> 10 (t632) -> 0 (t~700); Alerts shows "Starving 5 [Find]"; ordered Food at t~770 (hp already 13-31 of 48): all dead, Defeat at t1208. Earlier run (non-Full world, no orders) was lost at t855.
- With a Food order at t=1 (select all, Food): pop 5, food 151/175/188/163/131/96-146 through t1868 (no growth, no buildings). So the hint works if followed at once; the default start still loses if the player does not read a small chip. Suggest: auto-pause/alert once at t~60 s when 5 people hold "Waiting for your orders" with no job, or default Auto on in the new-game screen.

## BT4-4 (MED) Volunteer-party offer banner covers the Build tray tabs and the handle dock
- Repro: Realm banner "Land hunger - Dawnfolk hearth: 3 people ask your leave" (3 min countdown, t~3380, pop 18/18) while opening Build.
- Evidence at 1366x768: banner buttons at x417..848 y276..520 overlap handle dock `Panels` (84..464 x 164..374) by 47x44 (hides the Forces handle label "Forc"), the "Show weather, load and stress" handle by 20x44, and the open tray (580..1042 x 268..658): `Village`, `Food`, `Industry` tabs and the tray Minimise button are covered (elementFromPoint at their centres returns the banner buttons / "10 freezing" alert). At 1024x768: banner 246..677 x 276..520 covers every tray tab (Village, Food, Industry, Defense, Minimise), the Quests/Neighbours/Legacy/Forces handles, and sits under the Notifications column (632..1012). No keyboard-reachable way around it except answering or "Later".
- Expected: banner placed away from the tray/dock or collapsed while the tray is open (BT3-9 fix introduced it).

## BT4-5 (MED) Build tray tab row wider than the tray, Defense tab/Minimise sit under the alerts column at 1366x768
- Tray box 580..1042, but tab buttons reach x1142 (`Defense` 962..1094, `Minimise build menu` 1098..1142); the Notifications stack (974..1354 x 176..396, with "10 freezing") overlaps them: 120x52 on Defense, 44x29 on Minimise. Only reproduced when a Cold/Freezing alert is up.

## BT4-6 (MED) 1024x768: People counter and Water cell hidden under the Time panel
- Resource cells: Water 659..788 and `People 18/23` 790..927 (also 616..723 earlier with 5 pop) vs Time panel 660..1012 x 12..79: People is fully covered (elementFromPoint at its centre returns the Time panel; the Stone-Age/Ages button 897..999 overlaps it too). At game start only Food shows; Logs/Stone/Water also return the canvas on elementFromPoint at t=1 (cells 350..644 present in DOM but hidden). Population cannot be read at the native pane size. Fine at 1366 (People 677..814 clear).

## BT4-7 (MED) 1024x768: Year in review card overlaps the resource bar and the speed bar
- `[aria-label="Year in review"]` 366..658 x 60..213 (524..841 at 1366) overlaps Logs/Stone/Water cells by 81-112 x 17 and the Game speed panel by 292x66 until dismissed; it appears every year and does not pause.

## BT4-8 (MED) 1024x768: selection card collides with the 8-handle dock
- With 5 villagers selected, `hw-sel` 88..508 x 278..756 sits under the handle rows `Legacy`/`Forces` (y272..320) and `Riding and siege` (84..269 x 326..374); the card header "5 people" is covered. The dock grew from 6 to 8 handles (Neighbours, Riding and siege) and now ends at y374 at 1024 wide (panel slot starts y380).
- Also: speed-bar `PAUSED` pill overlaps Normal/Double/Four-times speed buttons by 42-52 px (pill 435..589 over buttons at 1024; 606..760 over speed group at 1366) when paused.

## BT4-9 (MED) Ultimatum modal stacks on top of an open neighbour meeting; the meeting's buttons are only reachable after answering
- At t3861 (Ishaku, in the non-Full world from "Begin again", so the ultimatum exists without the Neighbours system) Ishaku's representative meeting (`dialog.encounter-dialog`, 171..1195 x 94..673) and `dialog.ultimatum-dialog` (347..1019 x 130..637, :modal) were open at once; elementFromPoint at "Part as friends" (860..992 x 599..624) returns the ultimatum dialog. Works as intended (must answer first), but the meeting contents bleed around it and "Think it over" leaves the meeting still open and the game still paused until the meeting is closed, so the 1:42 countdown does not run until then. After "Part as friends" the strip appears and the clock runs.
- Pause behaviour verified: first ultimatum arrived while a meeting was open (paused by the meeting); the second (Eshmai, t3389, no meeting) set `state.paused = true` by itself with the dialog open at 1x. Reopened via "Answer now" the game is NOT paused (as labelled "the clock keeps running"). Did not test 8x arrival separately (the pane cannot run 8x in real time).

## BT4-10 (MED) Ultimatum says "You hold 467 food" while the HUD shows Food 196 / 182
- Dialog: "Hand over 146 food and 30 logs ... You hold 467 food and 35 logs." HUD at the same moment: "Food 196, 4.8 days, storage full" (and 182 in the cell). `tribes[0].food` = 467. The 270 extra food is presumably cooked/lot food over the storage cap or carried; the player cannot see it, so "affordable?" is judged against a number the HUD does not show. First ultimatum: dialog 514/517 vs HUD 277/281; and 925 logs in both. Also dialog pay line "Pay 146 food and 30 logs" drops stocks by exactly that (verified 517.5 -> 406.5 food, 925.3 -> 819.3 logs for 111/106).

## BT4-11 (LOW) Ultimatum countdown strip overlaps the resource bar; reads stale in a hidden pane
- Strip (`fixed inset-x-0 top-12 z-40`, inner bar 462..903 x 57..87 at 1366; parent 273..750 x 48..96 at 1024) overlaps the bottom ~20 px of the Logs/Stone/Water/People cells (13..77) and Year-in-review card. Text "Ishaku demands 111 food and 106 logs, or war. 1:42 left." plus an "Answer now" button (809..903 x 57..87). It stayed at 3:30 for 40 game s until `pushHud` (hidden pane, may be a throttling artifact); after the push it read 2:49 and the sr-only line "169 seconds to answer" matched.
- Pay/Refuse/Think-it-over buttons render like plain text lines (no border/fill), low affordance; heading words "Pay"/"Refuse" are labels, the clickable line is below.
- Refuse: banner "Eshmai and your village are now at war"; `Eshmai` and `Sea Raiders` hostile; strip removed; game resumed. Host arrived later: pop 18 -> 16 then recovered to 24; "Raiders destroyed", "recovered from a battle wound" banners.

## BT4-12 (MED) Stale "Previously" recap from the previous game shown on a brand-new game and blocks the sim
- Repro: finish/abandon a game, start another (also via Begin again). New game opens with a `Previously` card (`button[aria-label="Dismiss recap"]`): "Last year in the village: 2 births - 1 arrival - 3 losses of goods; Summer ended: logs hauled down to 16 ..." at t=0.03. The sim does not advance (`game.step` is a no-op) until it is dismissed; it showed up in 4 of 5 starts, with text from the old save (Y4 save the Mac already had) or the previous run.
- Expected: no recap on a new world.

## BT4-13 (LOW) First-needs hints
- With Auto on and no stores the chip says "Send people to berries, game or fish now (right-click them)" when Auto work is already on; with food 60 at t1860 and nothing sown it says "Plant a field: Build, Food tab, Plant field. Fields must be sown in spring or early summer" while "spring is 1740 s away" (the season label and the countdown disagree: HUD said Spring Y2 at the same moment).
- Auto work did not plant the fields I placed until farmers were assigned ("Field marked - assign farmers to sow in spring") but the three fields did get sown and a 227-food forecast appeared; later "Maintain store preservation - blocked, keeps 80 logs in reserve" blocked wood use at wood 62-78 for ~900 s (wood stuck 22..80 for the whole of year 2), slowing huts; Auto work mined stone (89-132) instead of cutting wood.

## BT4-14 (LOW) Forces / Realm text is clean; two nits
- Forces: "NO FIRE; Cut a firebreak across clear ground ... (4 wood); Fire steward: off; Every building stands sound; BEATEN ROUTE 42 m - 40 trips". Fire log shows a lightning fire on a townhall at t771-802 (non-player). No player-village fire reached, so fire alerts/controls under real burn were not exercised here.
- Realm: "REPORTS | DECISION | Home village: food for under 1 season. 15 m west" and stewards with Grow/Hold steady/Fortify/Specialise/Take over for the realm and home village, shown twice ("The realm", "Home village") with identical text.

## BT4-15 (INFO) Ages modal
- "Need 50 residents - welcome families in Village (L) or raise children" appears twice, plus "Complete Crafting shelter before advancing" with nothing linking to how. Industrial readiness card (coal seams, coke, pig iron) not reachable at pop 24 in Stone Age; the Ages header lists Industrial as a plain label, no card.

## Phone 390x844 (not reloaded, indicative)
- `More panels, 5 waiting` handle (74..200 x 190..238) overlaps the Notifications/10 freezing column by 126x48; Village commands rail overlaps the notes column by 6 px; the People chip `18/23` is cut off at x=389; the volunteer banner overlaps Explorers.

## What passed
- New-game form: Full Hearthwild checkbox is the first control (y=224 at 1024x768) and ticks every sub-flag (13 flags true).
- Time controls: 4x/8x/1x/Pause/Resume change `state.speed`/`paused` as expected.
- Meetings pause the game on contact (Languages phrasebook with "Why: Close to your own speech ...", Greet/Ask/Propose a trade/Part as friends) in 5 of 5 contacts; Part as friends resumes.
- 1920x1080: zero overlaps with tray open; handle dock buttons uncovered.
- Handle dock at 1366x768 baseline (no banner): no overlaps among dock, rail, minimap, bottom dock; tray 580..1042 x 268..658 clear of dock/minimap.
- Legacy (Victory) modal lists 5 paths with progress (People 12/80, Halls 1/3, Renown 20/200 ...), Close works.
- Quests card: "Break the raider camp - 229 m south-west - Look there / Not now" and "Found a second settlement" (bearing text, no "0 m south" regression visible).
- Farm card: harvest forecast, Rest soil this year, Next spring crop choice, Expand plot, Recycle.
- Saves/load not exercised this run.

## Not reached
- Industrial-age readiness card; fire in the player village and firebreak under a real burn; strained-building Forces rows; quest accept path; sectional-ship/dock panel; ultimatum arriving at 8x; trade confirmation.

## Ranked
1. BT4-2 Auto work on, passive start starves everyone in year 1 (Defeat by t1811).
2. BT4-1 "Begin again" drops Full Hearthwild options and the whole handle dock.
3. BT4-3 Auto off default: five villagers idle and die with only a chip (hint right, no alert).
4. BT4-4 Volunteer-party banner covers Build tray tabs and dock handles at 1024/1366.
5. BT4-12 Stale recap on new game blocks the sim.
6. BT4-6/7/8 1024x768: People counter hidden, Year-in-review overlaps, selection card under the 8-handle dock.
7. BT4-10 Ultimatum "You hold" number does not match the HUD.
