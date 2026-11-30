# Village chains notes (snares, cisterns, water quality, wine/oil, migrants)

Constants are guesses; no real playtest. Each section is one landed step.

## 1. Snares: bait and hides
- `src/game/snares.ts` (SNARE_RULES v2). A catch now costs `baitFood` (1) taken from the real pantry (`takeFoodLot`); empty pantry means no catch and the animal stays alive.
- Goat, sheep and deer catches carry one raw hide (only when animal processing is on for the team). A worker collecting a snare gets meat as carried food and the hide in `itemCargo.rawHide`, which then follows the normal hide chain. Birds give meat only.
- Save: `snare.baitSpent` and `catch.hides` are optional and validated. Old saves load unchanged.

## 2. Carriers and cisterns (already on main before this pass)
- Carriers draw from a cistern that holds water (`drawFromCistern` in `survivalNeeds.ts`) and the great cistern (24000 L, stone 72) is the second tier. Covered by `scripts/cisterns.test.mjs`; no change needed.

## 3. Water contamination
- `src/game/waterQuality.ts` (pure read, no save field): animals standing at open water, crowded people and over-full pens foul it; a finished well removes 55 percent, a cistern holding water 80 percent.
- `healthRisk` water term is now the worse of scarcity and contamination; factors read "Animals foul the water" / "Crowding fouls the water". Test: `scripts/water-quality.test.mjs`.

## 4. Vineyard and olive grove (wine/oil chain)
- Vineyard and press already existed. Gap was olive oil having no grown feedstock. The vineyard plot now grows vines where wine suits, else olive trees where oil suits (`plotCrop`, stored as optional `vine.crop`, validated). Olives need 2 establishing years, vines 1; same finite autumn harvest, picked by food workers, pressed by the existing wine/oil pressing (press house still gives +1 jar).
- No new building type or mesh (renamed "Vineyard and olive grove"). Rival societies do not build plots; they still press from generic food. Test: `scripts/vineyard-press.test.mjs`. In the seeds tried wine and oil suit at the same times, so the olive-only climate branch is exercised via a forced `crop:oil` plot, not a natural one.

## 5. Willing migrants
- `src/game/willingMigrants.ts`, ticked from `sim.ts` beside snares. Every 240 s window (hash of world seed, window, donor; no Math.random) a prosperous player village may draw one free adult from a neighbour in trouble.
- Pull = food reserve (0.4), free housing (0.3), safety (0.3, zero with foes near, less per war). Needs pull >= 0.55. Push = neighbour hunger, poor fortune, full house, war (needs >= 0.15; foes of ours never send people). Person must consent (`migrantConsent`), pass `migrantBlocker`, and stand within 420 m on a connected land route; they change society and walk from where they stood.
- Caps: 1 per review, 4 per year (ledger), never past housing, donor keeps 4 adults, "stable" growth policy refuses, "eager" raises the chance 1.5x.
- Save: optional `state.willingMigrants` {version,arrivals,lastWindow}, validated; old saves have none. Test: `scripts/willing-migrants.test.mjs`. The older random sea-folk arrivals (`landSeaFolk`) are untouched and still use Math.random.

## 6. Rival growth (profiled rivals only; worlds without a competence profile are unchanged)
Diagnosis from simulated worlds (seeds 1 to 4): rivals sat at 7 to 16 people for an hour. The binding limits were, in order: (a) cereal processing, with no threshing floor ever built and one hand-thresher at a one-slot hearth (seed 3 at 1400 s held 2135 unthreshed sheaves while the village ate 170 food), (b) fields sized to feed exactly today's people so stores never reached the `growthFoodNeed` birth gate, (c) crops sown in late summer that cannot ripen before winter (lost yield and tired soil), (d) hungry hands all foraging while fields sat unsown, (e) wild food only within 70 m of the hall, (f) births on the player's shared timer. Poor-soil sites (field yield about 60 against 220 elsewhere) still starve whatever the society does.
- `src/game/rivalGrowth.ts`: `rivalForageReach` (70 to 180 m by economy; ground inside it counts as familiar), `rivalGrowthHeadroom` (fields planned for a few people of free beds), own birth clock `tickRivalBirths` (`rivalCompetence.nextBirth`, optional and validated; quicker with a full larder and free beds, 45 s retry when a gate fails), `rivalSowingStillPays`, `rivalSowingCrewShort` (about half the adults sow unsown fields in spring), `developRivalThreshing` (the ordinary threshing floor once two fields are finished, a second for a real backlog), `rivalCerealJobLimit` (2 to 4 concurrent cereal jobs).
- Births still need `attemptBirth`'s gates (housing, reserve, `growthFoodNeed`, household balance) and cost 16 food; fields still cost seeds and logs; no goods are created. Herding is not added for rivals (player-only taming in `husbandry.ts`).
- Intel: `noteNeighbourSites` in `rivalConquest.ts` records a neighbour's hall in the ordinary observed-settlement memory when one of the rival's own people or buildings is within `rivalAwarenessRadius` (300 to 1000 m by expansion and diplomacy). Conquest reach is now 400 + 600 x military, capped at 95 percent of the map. Default 2-rival maps put halls 850 to 1200 m apart, so only far-sighted, strong-military rivals can start an annexation there.
- Harness: `scripts/novice-player-bot.mjs` is the baseline player (Auto work plus a novice's huts, fields, floor and store through public calls); `--player flat` keeps the old do-nothing baseline. Tests: `scripts/rival-growth.test.mjs`. All constants are guesses; no real playtest.
