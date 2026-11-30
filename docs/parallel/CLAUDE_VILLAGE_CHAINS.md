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
