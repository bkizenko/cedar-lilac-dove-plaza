# Codex: next jobs

**BLUF:** Make every age real in play, not only in tests. Take the jobs in order. One small commit each to `main`. Never weaken a test, never touch Boris's save, release or game tab, no force push, no old history.

1. **Play every age through.** From a ready-made town of each age (`scripts/helpers/future.mjs` `town`, `scripts/helpers/age-buildings.mjs`), let the player on Auto and a rival go on to the next age by work alone, Iron to Solar. `scripts/future-play.test.mjs` does it for Electric to Atomic; `scripts/future-stars.test.mjs` builds a ship from raw goods and settles another world. Add one such test for each age. Fix what stops them.
2. **Goods nobody needs.** A few late goods have no use after they are made: arc lamps, telegraph sets, robots, batteries, marble slabs, blue and purple cloth. Check each one: if nothing in the game uses it, give it one real use.
3. **Long games.** 20 worlds for 40 years: how many peoples stay one city (`townsWanted`), how many spread, how specialised towns do (`settlements/speciality.ts`). Report numbers in `docs/NOW.md`. Do not tune without numbers.
4. **Known failing tests:** `ages-late-steel-arms` 1 and 4, `skills-model` apprentice, `trade-needs`, `settlements-speciality-no-goods` 3. Find the cause of each.
5. **Speed:** the village at 1x and 16x on an 8 GB M1.

Visual work, design and battle feel stay with Claude.
