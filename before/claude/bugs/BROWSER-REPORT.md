# BT1 browser report (built-in browser pane, release 2026-12-01T21-37-45-348Z, main 54df28c)

Setup: new game, "Full Hearthwild (all new systems)" ticked, Large map. Viewport 1024x768 (screenshots 800x600). Pane was reported HIDDEN by the host for the whole session, so fps numbers are unreliable (1.3 fps measured; heap 595 MB). About 35 game minutes played (06:42 -> 07:16, spring Y1) at 4x/8x. Console: no errors or warnings captured (read_console_messages empty; page-level error/unhandledrejection/console.error hook installed mid-run also empty until reload).

Not reached: boat/sectional-ship dock panel (no shore found near the village in the time available), trade/meeting UI (no neighbour met, Council > Neighbours says "No neighbours met yet"), fire spread/bucket-line controls (no fire occurred; Forces panel only shows Weather/Wind/Ground/"Every building stands sound"), Quests (empty: "No quests yet").

## BT1-1 (HIGH, FIXED) Main Build/Village/Ages/Council/Wonders dock destroyed by class collision with the new handle dock
- Steps: start any game with the new UI; look at the bottom of the screen.
- Expected: bottom main menu row (Build, Village, Ages, Council, Wonders, Home).
- Actual: the row is not on screen. `.hw-dock` is used both by the main menu `<nav aria-label="Main menu">` (parts.tsx) and the new HandleDock root (HandleDock.tsx). handleDock.css `.hw-dock{position:absolute;left:84px;top:164px;flex-direction:column;pointer-events:none;...}` wins, so the main menu becomes a vertical column at top:920 (viewport is 768), unreachable and click-through. Build, Village, Ages, Council, Wonders, Home were all inaccessible without a DOM override.
- Fix: renamed the HandleDock root to `.hw-hdock` (handleDock.css, HandleDock.tsx), added `.hw-hdock` to the pin-blocker selector in glance.tsx, updated scripts/handle-dock-layout.test.mjs. `node --test scripts/handle-dock-layout.test.mjs`: 7/7 pass. NOT verified in the live build (that is the pre-fix release); I verified the diagnosis by injecting an equivalent CSS override in the live page, after which the dock rendered and worked.
- Files: src/ui/hearth/handleDock.css, HandleDock.tsx, parts.tsx, hearth.css.

## BT1-2 (MED, not fixed) Placement card is covered by the tips bar and the minimap
- Steps: Build > Village/Food > pick Hut or Cooking hearth, hover the map.
- Expected: placement card (name, cost, rotate Left/Right, size Small/Medium...) fully visible.
- Actual at 1024x768: "Interface style and graphics: Menu - Keys: Help" tip bar sits on top of the card's middle (Right/rotate labels unreadable) and the minimap panel hides the right-hand size buttons (Small/Medium/...).
- Probable: hearth.css placement card / hint bar anchoring; .hw-hint and .hw-place share bottom-centre area; z-order of .hw-map above .hw-place. Same as TOUR-REPORT stop 2.

## BT1-3 (MED, not fixed) Build tray overlaps the minimap and the First Needs chips
- Steps: open Build at 1024x768.
- Actual: tray spans x 520-1000, y 242-650, minimap x 772-1012, y 362-672. Minimap draws over the tray; the Defense tab and right-hand cards are clipped; First Needs chips overlap the tray top while it animates in.
- Probable: hearth.css .hw-tray width/anchor vs .hw-map at <=1100px widths.

## BT1-4 (MED, not fixed) New handle dock overlaps the Tips card and the left rail at small viewports
- Steps: new game at 1024x768; look top-left.
- Actual: handle dock (Realm...Forces, left:84 top:164) sits on top of the "Next" tips card, hiding its text and part of the left rail (rail icons cut at the first button; Peoples button half hidden under the Recall tooltip). Selected-building panel also runs under the dock handles and the bottom row.
- Probable: handleDock.css fixed left/top ignoring tips card (.hw-hint/.hw-top-left) height; dock should stack below the tips card or collapse.

## BT1-5 (LOW) Council header shows "House 0"
- Steps: Council. Dynasty/house name renders as "House 0" (looks like a placeholder index, not a generated name). Probable: dynasty naming in rulers/dynasty UI for generation 1.

## BT1-6 (LOW) Ages "Learning through practice" rows truncate action buttons and show "Unknown 0%" bars awkwardly
- Buttons read "Make or res...", "Inspect woo...", "Make corda...", "Make the pa...", "Place timbe..."; the 0% label sits outside the bar. Probable: Ages skills row CSS (fixed button width, ellipsis).

## BT1-7 (LOW) Hut shows "blocked - Materials missing: 28 wood" with Auto work on for minutes
- Hut placed at 58 logs start (second hut cost the rest); no gatherer was assigned to wood, even with Auto work on, and food fell (99 and dropping). Could be intended priority, but a new player sees a stuck site. Not investigated.

## BT1-8 (INFO) Performance
- Measured 1.3 fps and 595 MB JS heap on Large map (pane hidden, software rendering likely), so jank figures are not trustworthy. Re-measure with the pane visible. Game-time progress at 8x was about 1 game minute per 5 s wall.

## Worked
- All six dock handles open: Realm (reports, stewards, standing orders), Quests (empty state), Halls ("Found a hearth"), Peoples (empty state), Forces (weather/wind/ground), Legacy (paths with progress bars; opens as a modal over the dock).
- Placement of huts and a cooking hearth; Fire first-need chip cleared after the hearth.
- Ages modal and Methods/skill rows expand correctly with Evidence/Practice/Results/Use.
- Council modal tabs (Ruler, Neighbours) render with no NaN or blank text.
- Menu > Save: "Village saved", list shows "just now". Reload: the world restored (hearth, huts, 07:16, 5/10 people) and Continue resumed it.

# BT2 browser report (built-in pane, live main 18441b0, plus fixes in this commit)

Setup: new game, Full Hearthwild ticked, Island map, Standard size. Pane reported HIDDEN the whole session (screenshots flaky, fps unreliable). Viewports emulated: 1024x768, 1366x768, 1920x1080, 390x844 (no reload between sizes, so phone is only indicative). Console: no errors at any point (read_console_messages onlyErrors empty). The page exposes window.__engine, which I used to place a dock, toggle Auto work and inject one fire.

## Verified LAY1 (live 18441b0)
- Main bottom dock (Build..Home) is back and clickable at every size. Build tray no longer sits under the minimap at 1024/1366/1920. Tip bar hides while the tray/placement card is open. Council "House" label not re-checked in the pane (unit test covers it).

## BT2-1 (HIGH, FIXED) Hearth HUD has no fire UI at all
- FireControls (fire status chip, Cut a firebreak, Fire steward toggle, hurt/goods lost) is only mounted in the classic HUD (Hud.tsx). HudHearth/Forces never show it. With a dock burning (flames in the 3D view) the Forces panel still said "Every building stands sound", selection card and Alerts said nothing about fire. Firebreak tool and steward were unreachable.
- Caveat: I injected the Burn into state.fires.burning directly (no natural ignition reachable in time), so the missing alert/banner may partly be my bypass of fireHooks; the missing controls are real by code reading.
- Fix: ForcesCard now has a Fire row (status, firebreak button, steward toggle, hurt/lost). forces-ui.test updated (it forbade the word firebreak). Not verified in the live build (needs a rebuild).

## BT2-2 (MED, FIXED) BT1-4 not actually fixed: the Next (.hw-goals) card still sat under the handle dock and the rail
- LAY1 moved .hw-tut, but the visible "Next" card is .hw-goals (left 12, top 108): overlapped rail (66x148) and the dock handles (248x92) at 1024 and 1366.
- Fix: .hw-goals starts at --hw-panel-left (max-width 272 at <=1100 so it clears the speed bar; phone left 64 / top 142), FirstHourGoals publishes --hw-goals-bottom and the handle dock starts below it (--hw-hdock-top). Goals hide while the tray/placement card is open. Verified by injecting the same CSS in the live page (1024 and 1366: zero overlaps in my rect check).

## BT2-3 (MED, FIXED) Main dock overflowed its grid column and slid under the minimap at 1366 (Home button cut off); at 1024 it ran past the right edge
- Six 96 px buttons (666 px) in a ~510 px column. Now shrink to fit (flex 0 1 96px). Minimap bottom raised to 112 px at <=1100 (14 px overlap with the dock). Hint/tutorial offset --hw-dock-h set to 98 px (it was never defined, 88 default, so the hint overlapped the dock by 10 px).

## BT2-4 (MED, FIXED) Tall selected-building card pushed the open Build tray off the top of the screen (tray y -120..270 at 1366x768)
- Both live in separate grid rows. At >=1101 px the card now spans both rows (tray at 260..650, verified live); at <=1100 the card is capped at 26dvh while the tray is open. Tray also stops under the two handle rows (it was 30 px under them).

## BT2-5 (MED, FIXED) Placement card header clipped
- At 1024x768 the Hut card (title, cost line) was cut at the top: align-items:center in an overflow container with content 260 px vs max 215 px. Now align-items:safe center and max-height min(36dvh,300px). Verified live by injected CSS only in part (card clipped before; not re-screenshotted after).

## BT2-6 (LOW, not fixed) Phone 390x844 (unreloaded)
- Top bar crowded (resources clip "5/", speed bar over the time panel); tray covers the rail; handle dock "More" button floats over the tray tabs. Needs a reload-at-size pass.
- New game screen at 1024x768 is cramped (the checkbox column sits under the fold of the modal; Full Hearthwild checkbox reachable only by scrolling).

## BT1-7 verdict (REAL but bounded, FIXED)
- In src/game/settlement.ts foodUrgency is 320 (<90 s reserve), 180 (<240 s), 80. A tree gets 95-0.35*wood (+90 when a site is blocked on wood) = at most 185, so forage/hunt/fish always beat wood below 90 s and beat it at any wood stock above ~15 below 240 s. Under Auto work every free hand foraged and the site waited for logs. It lifts once food reserve passes 240 s, so it is a stall whenever food production is marginal (BT1: food 99, dropping).
- In this run (food 100+, reserve above 240 s) workers went straight to wood: wood tasks, then build (no stall), so I could not reproduce the stall live; confirmed by task-priority test.
- Fix: when a site needs wood and reserve is between 60 and 240 s, the tree nearest camp gets ONE slot at foodUrgency+25 (+90). Below 60 s nobody leaves food; the rest of the village keeps eating. scripts/wood-anchor.test.mjs (2 tests) pass; auto-work-seasons and food-guard-starvation still pass.

## Not reached
- Quests: none offered by 414 game seconds (rules: first offer 420 s, then a hall with 8 people per hall, or a known raider camp). Volunteer parties, trade/meeting UI, injuries banners, Forces stress rows on a strained building: need a hall/neighbour contact/time; not reached. Placement card does show forces rows ("SOUND Ground", "SOUND Storeys") on a hut.
- Dock panel (placed via placeBuilding at a valid shore point 16 m from camp; dockSites list is empty on island maps so dock needs any valid bank): renders Boats & fishing, river ferry/canoe/punt, "Hull in sections" (Planked rowing boat 4 sections, Decked sailing trader 7), "Lay the keel" disabled with reason ("nobody here can do laying a keel on a slipway yet"), Port & fleet, Transport, Recycle. No errors.
- Perf: pane hidden, about 1 game second per wall second at 8x with a Standard map; not trustworthy.

## BT3 (live build 92a1eb7, real reload, pane 1024x768 / 1366x768 / 390x844, Full Hearthwild new game, Standard river-valley map)

Method note: the Browser pane was hidden (rAF throttled, screenshots come back grey), so I verified layout with rect checks on interactive elements and drove time with game.step(0.1) in chunks (about 10-20 game s per wall s early, slowing to 7 as the village grew). Chunks over about 30 s wall time make javascript_tool return "Internal error" even though the steps ran. UI was used for: new game + Full Hearthwild checkbox, Auto work, 8x, Build tray/Food tab/Hut placement card, Forces card (fire steward + firebreak buttons), Quests card, neighbour meeting panel, Halls panel party answer. Buildings were placed through game.placeBuilding and selection through game.selectAt + engine.pushHud (no click on canvas).

### BT2 layout fixes re-verified after reload
- 1024x768: Next card hidden while tray/placement card open; Hut placement card header intact (scrollHeight == clientHeight, 454..650); tray 88..620 x 268..658, no overlap with handle dock/rail/minimap/dock. Bottom dock buttons all inside 587..979 at 1366.
- 1366x768: dock 580..1042, minimap starts 1054: no overlap (BT2-3 holds). Tray in right column 580..1042.
- Phone 390x844: resource cells no longer clip ("18/33" fits in 92 px). BT2-6 'clipping 5/' is gone.

### BT3-1 (MED, FIXED) Notes column ran under the minimap at 1024 and 1366
- .hw-notes max-height reserved 330 px for the minimap, which is 360 tall at 1366 (top 396) and 310 at <=1100 with bottom 112 (top 346). A "hw-note.hw-info" sat 64 px over the minimap at 1366, a chip 38 px over it at 1024. Now reserves 396 px (436 at <=1100), minimum 96.

### BT3-2 (LOW, FIXED) "FIRST NEEDS" label under the open Build tray at 1366
- The tray's right edge (1042) is 59 px right of the chip row's left edge; the label was covered. Label hidden at 1101..1500 px (the Fire/Shelter chips remain).

### BT3-3 (MED, FIXED) Phone: speed bar was 558 px wide in a 374 px column (right edge at 691)
- Speed group + music group + two fold buttons + Menu. On <=760: music group (still in Menu/settings via MusicControls) and the two minimise buttons hidden inside .hw-speed; row now fits.

### BT3-4 (LOW, FIXED) Phone: More handle (64..190 x 164..212) overlapped the Alerts/News chips (166..272 x 132..184) and the rail (right edge 70) by 6 px
- Handle dock starts at 190 px on phone and at x 74 (rail clear); notes column also at x 74. handleDockModel DOCK.topPhone added, layout test updated. Not re-screenshotted (needs rebuild).

### BT3-5 (LOW, FIXED) New game: Full Hearthwild checkbox at y 736-765 of a 768 viewport (modal scrolls, 1335 px tall)
- It is now the first control in the options form.

### BT3-6 (LOW, FIXED) Forces roads card printed "108.91688842458143 trips"
- Rounded.

### Survival: year 1 DID starve (Auto work, 4 huts, no farm until winter)
Pop/food over time (game s): t15 5/117, t702 5/284, t716 5/276 (queued 4 huts: wood 219 to 29), t1466 5/0 (winter Y1, all 5 workers on food, no forage left, 0 animals near), t1543 "The stores run thin", t1660 hunger wounds on all 5 (hp 0-5 of 42), t1775 5/8. I placed 4 fields at t1775 (winter), tubers sown/harvested: t2126 5/26, t2353 5/0 again (fever, weakened), food 5 through spring Y2, then harvest: t2785 5/245, t2970 5/766, t3070 6, t3170 7, t3590 9/25 food 459 (hall done), t4138 17, t5470 18/33 food 938. Nobody died of hunger, but a passive start (Auto work only) is one winter from collapse and never grew population in year 1 or 2 (pop 5 stuck 2000 s). Auto work never founds food production; the first Needs chips said Fire/Shelter only. No death, no ending.

### Reached now
- Quest offered: "Found a second settlement" at t3622 (hall done + 8 people). Quests card works. BUG BT3-7 (LOW, not fixed): quest card says "0 m south" and Look there jumps to the existing hall (offer x/z is the last hall, not a site; text says "a walk away"). Accept/decline not exercised (decline = "Not now").
- Neighbour meetings (twice: Enesh/Kehumeul, Oresh/Ksetraheesh): panel fits (702/706 px at 1366x768), phrasebook and "Why" line present, Greet / Ask about their people (sub-menu with phrase buttons) / Propose a trade / Swear peace work, game pauses on contact. BT3-8 (LOW): after "Step closer to trade" the foraging stranger kept walking (470 m away within 360 game s), the panel stayed on "Aaisebu is walking closer" forever with Back as the only exit; no "they left" message and my carrier stood idle ('hold') at the old spot. Also the disabled-action row shows an unrelated hint line "Meet a qualified artisan while they demonstrate a method." under the trade panel.
- Volunteer party offer (exile motive, unrest 48): two offers expired unseen while I fast-forwarded (unrest +8 each, "refused exile party"); the third showed as a Realm "decision" report. BT3-9 (LOW, not fixed): the Realm card row is only a "Look there" button, the real choices (colony / chartered town / daughter city / refuse) live in the Halls card, nothing in the Realm row says so. Found a colony -> "No open ground found near the hall: pick a site" (reasonable, offer stays).
- Injury banners: "Junbeud is hurt: a battle wound (serious)" (raid), "Aainkataach is hurt: an injury (serious)", hunger/fever/illness wounds, "has recovered ... well cared for". Raid by Orila killed one; no militia, village sacked once.
- Forces card: Fire row works live (NO FIRE, "6 hurt", Cut a firebreak 4 wood, Fire steward toggles on, firebreak mode enters). BT2-1 verified. Strained building: Forces said "Every building stands sound" the whole run (no strained building reached; a 1-storey hut village does not stress).
- Natural fire: lightning fires burned on rival buildings (teams 1, 2, 5; up to 8 at once, "saved" outcomes logged) during a Drought banner; none reached the player village in about 1500 s of drought/autumn, so player-side fire alerts and firebreak use under a real burn were NOT reached.
- Stone stall (BT3-10, MED, not fixed): the only nearby outcrop (19 m) was exhausted, the rest (54-58 m) have no quarry, Auto work gathers stone only near a quarry/cornerstone/within 28 m of camp. Cooking hearth site sat "blocked: Materials missing: 4 stone" for 1000+ s with stone 0 while 12 workers farmed/chopped; nothing tells the player to build a quarry. After I placed a quarry stone went 0 to 149 in 350 s. Same class as BT1-7 (the wood anchor): a blocked site needing stone should also place one worker on the nearest outcrop or hint "build a quarry". Left unfixed (settlement.ts task priorities, needs a design call).
- Dock + Lay the keel: dock built at 10 m from camp; panel renders (river ferry, hull in sections, Lay the keel disabled with reason "nobody here can do laying a keel on a slipway yet"); no slipway project or method reachable in 5470 s. Sectional ship flow NOT reached.
- Console errors: only two "i?.closest is not a function" at Dp.key from my own synthetic document KeyboardEvent (target not an element); no errors from play. (Cosmetic hardening candidate: guard closest in the key handler.)
- Other: "Offer peace" top button gives "Peace or a ceasefire can be offered to a known tribe..." banner with no choice. "Orila declares war on you (their demand went unanswered)" at 4063: demand dialog was never seen in the pane.

### Not reached
- Player-village natural fire, strained building, quest accept path, sectional keel/slipway, trade confirmation (stranger walked off).

### BF2 fixes for the open BT3 findings (headless; scripts/bf2-bt3-fixes.test.mjs)
- Survival (HIGH): First needs Food is met only when stores last until spring or a field is sown (first two years), never retires for the session, and its hint is keyed to reserve seconds (forage/hunt/fish, seed samples, Plant field). Auto work (still default off) raises food urgency to 150 from summer while the winter outlook is short (src/game/foodPlan.ts) and lays out a paid field near the hall once a crop is cultivated, only while it can still be sown this year. Tutorial gather/field/winter steps teach food and seed samples. Seeded year-1 runs (gen 21, Auto work, hall only): tour seed and a Full Hearthwild world (seed 7) end winter with food > 0 and no hunger. The tour seed under Full Hearthwild loses its people in summer to a war that starts when villagers attack an Agaenna trader (pre-existing, not fixed here).
- BT3-10 stone stall: with Auto work on, a stone-blocked site with no worked outcrop sends two miners to the nearest explored outcrop within 95 m and plans a quarry by an outcrop within 70 m; planStatus and the Workload blocker say "No outcrop is worked: build a quarry by the stone N m from camp".
- BT3-7: found-a-hall quest points at suggestSite (text says the bearing) or has no place (no "0 m south", no Look there).
- BT3-8: Step closer is watched every second; the stranger walking on (>60 m) or 90 s ends the wait, frees the carrier, and offers End the meeting; Stop waiting cancels; closing the meeting frees a holding carrier. The unrelated artisan hint is hidden when the stranger teaches nothing.
- BT3-9: a floating banner with countdown and every answer for the soonest waiting party; Realm decision rows show their answers in place; a founding with no site lets the player found at the view centre.
- Keel: the reason names the next method to learn and its blocker (e.g. "First learn sail rig (Knowledge): Not enough insight yet ... (sail a boat on the water to gain insight)").
- Offer peace: buttons show only when a messenger can go ("Messenger sent" while one travels); the refusal now says why (settlement unknown).
