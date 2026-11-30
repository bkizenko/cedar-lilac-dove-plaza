# Village chains notes (snares, cisterns, water quality, wine/oil, migrants)

Constants are guesses; no real playtest. Each section is one landed step.

## 1. Snares: bait and hides
- `src/game/snares.ts` (SNARE_RULES v2). A catch now costs `baitFood` (1) taken from the real pantry (`takeFoodLot`); empty pantry means no catch and the animal stays alive.
- Goat, sheep and deer catches carry one raw hide (only when animal processing is on for the team). A worker collecting a snare gets meat as carried food and the hide in `itemCargo.rawHide`, which then follows the normal hide chain. Birds give meat only.
- Save: `snare.baitSpent` and `catch.hides` are optional and validated. Old saves load unchanged.
