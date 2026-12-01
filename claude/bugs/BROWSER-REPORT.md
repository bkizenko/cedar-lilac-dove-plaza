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
