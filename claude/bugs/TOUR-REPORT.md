# Play-test tour report (Tier 1, headless Chromium)

- Date: 2026-12-01  ·  wall time: 35 min
- Commit: `867aacf65c`
- Build: prebuilt /tmp/hw-playtest-build-HL7ugN served by scripts/play-server.mjs
- Browser: Chromium 153.0.8010.12 (software GL, one page, 1280x800)
- World: seed `-1640543864`, generation 21 (world-sequence salt 12345)
- Result: **4/12 stops pass**. Bugs: Crash 0, Data loss 4, Blocked flow 9, Wrong visual 2.
- Re-run: `npm run playtest` (or `node scripts/playtest/tour.mjs --build --seed 12345`)

Known problems are recorded, never fatal: when the tour has to change game state to get past a gate it says so under "Assists", and later stops should be read with that in mind.

## Stops

| # | Stop | Result | Wall s | Notes |
|---|---|---|---|---|
| 1 | New world | **FAIL** | 178 | [wrong-visual] First-visit world: home anchor and opening camera are ~101 m from the band, on unexplored fog |
| 2 | Place the hall | **FAIL** | 108 | [wrong-visual] Placement card covers the middle of the screen at 1280x800 |
| 3 | Lay out fields | PASS | 145 | 1 assist(s) |
| 4 | First harvest | PASS | 193 | harvest wait: 858 sim s, until, encounters closed 2 |
| 5 | Run into winter | PASS | 111 | winter after 444 sim s: year 0 winter, 6 people (was 5), food 306 |
| 6 | Build a bridge and send a hauler across | **FAIL** | 155 | [blocked-flow] Bridge: clicking a valid site did not place it; 2 assist(s) |
| 7 | Dock and boat | **FAIL** | 252 | [blocked-flow] Dock: clicking a valid site did not place it; [blocked-flow] Boat: a paid hull ordered at the dock never launched; 1 assist(s) |
| 8 | Craft a tool | **FAIL** | 317 | [blocked-flow] Crafting shelter: clicking a valid site did not place it; [blocked-flow] Craft: "Make stone axe" stays disabled at a finished crafting shelter with materials in store; 1 assist(s) |
| 9 | Meet a neighbour and trade | **FAIL** | 362 | [blocked-flow] Trade: no fair bundle exchange was offered in the meeting; 3 assist(s) |
| 10 | First-person in and out | PASS | 36 | walking camera at [-26.3,44.9,223.5] |
| 11 | Tutorial start | **FAIL** | 112 | [blocked-flow] Tutorial: there is no way to start the tutorial from the game; [blocked-flow] Tutorial: Next does not advance the hint card; 1 assist(s) |
| 12 | Save, reload, continue | **FAIL** | 157 | [blocked-flow] Save: no visible "Save" button in the Menu; [data-loss] Save: pressing Save reports the village as damaged and does not save it; [data-loss] Save/reload: the reloaded village is older than the save; [data-loss] Save/reload: 1 building(s) missing after reload; [data-loss] Save/reload: tutorial progress lost on reload |

## Bugs, ranked (crash > data loss > blocked flow > wrong visual)

### 1. [Data loss] Save: pressing Save reports the village as damaged and does not save it

- Stop: `save-reload` (Save, reload, continue)  ·  evidence: `claude/bugs/evidence/12-save-reload.png`
- How the tour gets there: Press Save in the Menu, reload the page, check the same village comes back, then let it run on.

The Save button's status line says: "{"saved":false,"message":"Save is damaged or incompatible (![deer, boar, goat, sheep, horse, cattle, donkey, ox, bird, w…). The current village was not changed."}". The save validator (src/game/persistence.ts, SaveRejection) rejected the live village, so nothing was written and a reload brings back an older copy. Wildlife check from the page: {"wildlifeSpecies":{"deer":10,"boar":17,"goat":56,"bird":46,"wolf":9,"sheep":11,"horse":12,"cattle":12,"donkey":8},"unknownSpecies":[],"sheepVersion":1,"animalBehaviourVersion":1,"withCarcass":13,"withFleece":11,"carcasses":[{"id":3232,"species":"deer","hp":0,"carcass":{"meat":0,"diedAt":1756.5466666665163,"hides":0,"bones":0,"preparationWork":2,"prepared":true,"skinningWork":3},"futureDeath":false},{"id":3233,"species":"deer","hp":0,"carcass":{"meat":0,"diedAt":1885.986666666483,"hides":2,"bones":2},"futureDeath":false},{"id":3234,"species":"deer","hp":0,"carcass":{"meat":0,"diedAt":1486.7599999999147,"hides":0,"bones":0,"preparationWork":2,"prepared":true,"skinningWork":3},"futureDeath":false},{"id":3240,"species":"boar","hp":0,"carcass":{"meat":5,"diedAt":1929.2266666664723,"hides":0,"bones":0,"preparationWork":2,"prepared":true,"skinningWork":3},"futureDeath":false},{"id":3242,"species":"boar","hp":0,"carcass":{"meat":32,"diedAt":2071.4666666664534,"hides":2,"bones":3},"futureDeath":false},{"id":3246,"species":"boar","hp":0,"carcass":{"meat":5,"diedAt":1923.7866666664736,"hides":0,"bones":0,"preparationWork":2,"prepared":true,"skinningWork":3},"futureDeath":false},{"id":3248,"species":"boar","hp":0,"carcass":{"meat":0,"diedAt":1872.353333333153,"hides":0,"bones":0,"preparationWork":2,"prepared":true,"skinningWork":3},"futureDeath":false},{"id":3280,"species":"goat","hp":0,"carcass":{"meat":0,"diedAt":1514.6733333332413,"hides":0,"bones":0,"preparationWork":2,"prepared":true,"skinningWork":3},"futureDeath":false},{"id":3283,"species":"goat","hp":0,"carcass":{"meat":0,"diedAt":919.5066666666872,"hides":1,"bones":2},"futureDeath":false},{"id":3288,"species":"goat","hp":0,"carcass":{"meat":0,"diedAt":870.0866666666834,"hides":1,"bones":2},"futureDeath":false},{"id":3355,"species":"sheep","hp":0,"carcass":{"meat":0,"diedAt":1471.1199999999185,"hides":0,"bones":0,"preparationWork":2,"prepared":true,"skinningWork":3},"futureDeath":false},{"id":3358,"species":"sheep","hp":0,"carcass":{"meat":16,"diedAt":1904.0666666664783,"hides":1,"bones":2},"futureDeath":false}],"fleeces":[{"species"

### 2. [Data loss] Save/reload: the reloaded village is older than the save

- Stop: `save-reload` (Save, reload, continue)  ·  evidence: `claude/bugs/evidence/12-save-reload.png`
- How the tour gets there: Press Save in the Menu, reload the page, check the same village comes back, then let it run on.

Saved at 2080.6 s, reloaded at 1820.7 s.

### 3. [Data loss] Save/reload: 1 building(s) missing after reload

- Stop: `save-reload` (Save, reload, continue)  ·  evidence: `claude/bugs/evidence/12-save-reload.png`
- How the tour gets there: Press Save in the Menu, reload the page, check the same village comes back, then let it run on.

Missing: 4008:workshop

### 4. [Data loss] Save/reload: tutorial progress lost on reload

- Stop: `save-reload` (Save, reload, continue)  ·  evidence: `claude/bugs/evidence/12-save-reload.png`
- How the tour gets there: Press Save in the Menu, reload the page, check the same village comes back, then let it run on.

Save/reload: tutorial progress lost on reload

### 5. [Blocked flow] Bridge: clicking a valid site did not place it

- Stop: `bridge-hauler` (Build a bridge and send a hauler across)  ·  evidence: `claude/bugs/evidence/06-bridge-hauler.png`
- How the tour gets there: Find a narrow river, arm Bridge and click it (automatic crossing), wait for the build, then walk a villager over the deck to the far bank.

placementIssue() reported the site (-47, 236) as valid, the bridge tool was armed, the mouse was moved to the projected screen point (640, 771) and clicked, but no bridge appeared. Banner: "site not reachable on bare canvas (over div.hw-warpop-back)".

### 6. [Blocked flow] Dock: clicking a valid site did not place it

- Stop: `dock-boat` (Dock and boat)  ·  evidence: `claude/bugs/evidence/07-dock-boat.png`
- How the tour gets there: Place a fishing dock by the water, wait for it, select it and press "Build … seats" in the dock panel; wait for the hull.

placementIssue() reported the site (-38, 237) as valid, the dock tool was armed, the mouse was moved to the projected screen point (640, 727) and clicked, but no dock appeared. Banner: "site not reachable on bare canvas (over div.hw-warpop-back)".

### 7. [Blocked flow] Boat: a paid hull ordered at the dock never launched

- Stop: `dock-boat` (Dock and boat)  ·  evidence: `claude/bugs/evidence/07-dock-boat.png`
- How the tour gets there: Place a fishing dock by the water, wait for it, select it and press "Build … seats" in the dock panel; wait for the hull.

Waited 420 sim s (stop budget).

### 8. [Blocked flow] Crafting shelter: clicking a valid site did not place it

- Stop: `craft-tool` (Craft a tool)  ·  evidence: `claude/bugs/evidence/08-craft-tool.png`
- How the tour gets there: Raise a crafting shelter, select it, press "Make stone axe" in the production panel, wait for the axe.

placementIssue() reported the site (-56, 250) as valid, the workshop tool was armed, the mouse was moved to the projected screen point (640, 658) and clicked, but no workshop appeared. Banner: "site not reachable on bare canvas (over div.hw-warpop-back)".

### 9. [Blocked flow] Craft: "Make stone axe" stays disabled at a finished crafting shelter with materials in store

- Stop: `craft-tool` (Craft a tool)  ·  evidence: `claude/bugs/evidence/08-craft-tool.png`
- How the tour gets there: Raise a crafting shelter, select it, press "Make stone axe" in the production panel, wait for the axe.

Retried after 4 x 60 sim s. Recipe card text: Make stone axe 1 stone axes 2 logs 40s All workplace slots contain paid work; resume or finish those batches first

Open workplace projects: []

### 10. [Blocked flow] Trade: no fair bundle exchange was offered in the meeting

- Stop: `neighbour-trade` (Meet a neighbour and trade)  ·  evidence: `claude/bugs/evidence/09a-neighbour-meeting.png`
- How the tour gets there: Bring a villager next to a person of a neighbouring (non-hostile) community, answer the meeting dialog, open Trade, and confirm a fair bundle exchange.

Our villager stood 1.5 m away carrying wood in amounts from 0.35x to 4x their 10 food; the trade list never offered "Exchange your …". Dialog notes: Meet a qualified artisan while they demonstrate a method. | 

### 11. [Blocked flow] Tutorial: there is no way to start the tutorial from the game

- Stop: `tutorial` (Tutorial start)  ·  evidence: `claude/bugs/evidence/11a-tutorial.png`
- How the tour gets there: Look for a way to start the tutorial in the HUD, Menu and Help; start it, check the hint card, press Next.

No button mentioning "tutorial" in the HUD, the Menu or Help. The only caller of startTutorial() is the welcome overlay in src/ui/GameApp.tsx, which is switched off (SHOW_WELCOME=false), so a player can never start the tutorial.

### 12. [Blocked flow] Tutorial: Next does not advance the hint card

- Stop: `tutorial` (Tutorial start)  ·  evidence: `claude/bugs/evidence/11a-tutorial.png`
- How the tour gets there: Look for a way to start the tutorial in the HUD, Menu and Help; start it, check the hint card, press Next.

Before: "Step 1 of 12
Select a villager

Click a villager, or drag a box around several. Press C to select a gatherer. The comman" After: "Step 1 of 12
Select a villager

Click a villager, or drag a box around several. Press C to select a gatherer. The comman"

### 13. [Blocked flow] Save: no visible "Save" button in the Menu

- Stop: `save-reload` (Save, reload, continue)  ·  evidence: `claude/bugs/evidence/12-save-reload.png`
- How the tour gets there: Press Save in the Menu, reload the page, check the same village comes back, then let it run on.

The tour saved with engine.saveNow() instead.

### 14. [Wrong visual] First-visit world: home anchor and opening camera are ~101 m from the band, on unexplored fog

- Stop: `new-world` (New world)  ·  evidence: `claude/bugs/evidence/01a-first-visit-world.png`
- How the tour gets there: Boot a fresh profile (loading screen), open Menu > World, press "New world", watch the loading screen through to the first frame, then check the generation (21), the camera and the band.

On a fresh profile the game boots straight into a world (seed 12345). game.campOf(0) returns state.campSites[0] = [{"team":0,"x":156,"z":372}], but the villagers stand around (226, 444), next to world.camps[team 0] = [{"x":226,"z":448,"team":0}]. The camera opens on campOf(0) (look {"x":156,"z":372}), so the first screen is white fog with the band off to one side (see 01a-first-visit-world.png). This world is generation 18 (Engine.begin calls game.reset() with no seed, which defaults to worldgenVersion 18), while Menu > New world makes generation 21. Everything keyed on campOf(0) (Home focus, first-needs pins, camp seed patch / crop-trial anchor) aims at empty ground. Worlds made with Menu > World > New world do not show this.

### 15. [Wrong visual] Placement card covers the middle of the screen at 1280x800

- Stop: `place-hall` (Place the hall)  ·  evidence: `claude/bugs/evidence/02-place-hall.png`
- How the tour gets there: Arm the town hall, aim at a valid site near the band, click; wait for villagers to raise it.

While placing a townhall, the "Placing" card (.hw-place) is 376x286 px at (580, 396): it wraps into a tall box above the tray and covers the screen centre, where the camera puts the village and the build ghost. Clicks there hit the card, not the ground.

## Console and page errors

**First harvest**

```
CONSOLE Failed to load resource: net::ERR_CONNECTION_RESET
```

Environment noise (sandbox has no internet; not bugs): 2 message(s)

```
Failed to load resource: net::ERR_TUNNEL_CONNECTION_FAILED
Failed to load resource: net::ERR_TUNNEL_CONNECTION_FAILED
```

## Assists and notes per stop

**New world**

- boot loading screen: start > frame > hidden
- first-visit world generation: 18
- boot world seed 12345
- new world via ui: seed -1640543864, 5 people
- new world generation 21; loading screen: start@21.6s > terrain@22s > hidden@23.3s

**Place the hall**

- Auto work switched on from the rail
- Town hall finished by villagers after 9 sim s

**Lay out fields**

- ASSIST: Fields: cultivation gate skipped (tribe.cultivated=[grain], 60 seeds) — the seed-trial chain was not played
- Farm tool gated: "Bring home 8 wild crop food for 4 samples. Choose Test seeds in Knowledge, or enable Auto work; an available adult must reach the hearth."
- 2 field(s) laid out; banner "Field · 4 seeds · drag to size"

**First harvest**

- harvest wait: 858 sim s, until, encounters closed 2

**Run into winter**

- winter after 444 sim s: year 0 winter, 6 people (was 5), food 306

**Build a bridge and send a hauler across**

- ASSIST: Bridge: stores topped up by {"stone":44}
- ASSIST: Bridge: placed with Game.placeBuilding after the click failed
- Bridge finished by villagers after 22 sim s
- hauler 3161 ordered across from 3 m short of the near bank
- hauler walked over the deck; 1 m from target

**Dock and boat**

- ASSIST: Dock: placed with Game.placeBuilding after the click failed
- Dock finished by villagers after 18 sim s

**Craft a tool**

- ASSIST: Crafting shelter: placed with Game.placeBuilding after the click failed
- Crafting shelter finished by villagers after 11 sim s
- stone axe unavailable (try 1): Make stone axe 1 stone axes 2 logs 40s All workplace slots contain paid work; resume or finish those batches first
- stone axe unavailable (try 2): Make stone axe 1 stone axes 2 logs 40s All workplace slots contain paid work; resume or finish those batches first
- stone axe unavailable (try 3): Make stone axe 1 stone axes 2 logs 40s All workplace slots contain paid work; resume or finish those batches first
- stone axe unavailable (try 4): Make stone axe 1 stone axes 2 logs 40s All workplace slots contain paid work; resume or finish those batches first

**Meet a neighbour and trade**

- ASSIST: Neighbour: villager 3161 moved next to Ushenna person 3169 (was 636 m away)
- ASSIST: Trade: the neighbour carried nothing; the tour gave them 10 food to offer
- ASSIST: Trade: our villager was given carried goods to offer

**First-person in and out**

- walking camera at [-26.3,44.9,223.5]

**Tutorial start**

- ASSIST: Tutorial: started by writing state.tutorial (same shape as startTutorial())
- tutorial: "Step 1 of 12 / Select a villager" -> "Step 1 of 12 / Select a villager"

**Save, reload, continue**

- save: {"saved":false,"message":"Save is damaged or incompatible (![deer, boar, goat, sheep, horse, cattle, donkey, ox, bird, w…). The current village was not changed."}
- reload: {"seed":-1640543864,"time":1820.699999999834,"buildings":5,"people":6,"boats":0,"tutorial":false,"paused":false}

## Evidence

- `claude/bugs/evidence/01-new-world.png`
- `claude/bugs/evidence/02-place-hall.png`
- `claude/bugs/evidence/03-fields.png`
- `claude/bugs/evidence/06-bridge-hauler.png`
- `claude/bugs/evidence/07-dock-boat.png`
- `claude/bugs/evidence/08-craft-tool.png`
- `claude/bugs/evidence/09a-neighbour-meeting.png`
- `claude/bugs/evidence/11a-tutorial.png`
- `claude/bugs/evidence/12-save-reload.png`

## Run notes

- Overall wall budget exhausted; remaining stops skipped
- Stop 13 (top speed through several years) was cut by the old 35-minute overall budget in this run (budget raised to 65 min since). In the previous full run on the same build and seed (same day, run "c"), stop 13 FAILED: the 8x button did not set speed 8 (tour used engine.setSpeed(8)), and the village was already down to 1 person at the start of year 1 spring and ended `lose` in year 1 summer. That run's death watch saw 8 of 9 villagers die in year 0 winter, last seen at hp 0-1 with hunger 72-95 while village food was near 0 (starvation), during the craft-tool stop.
- Earlier same-day runs also saw: bridge and dock sites placed but never built by villagers (0% after 600 sim s) when the village had starved; "Save" button not found in the Menu on one of three runs (flaky Menu opening at ~1 fps).
