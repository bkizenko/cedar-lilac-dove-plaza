# Dec 24 · Idle water carriers and a failed rival migration save

Source only, built against 8f3f3f9. [8126](../declare24-dec24/README.md) remains on e0ade2a. The study world was generated locally with the default normal settings from scripts/study.mjs, seed 2030, 600 seconds per year, 512× requested and full Auto. No private village, owner session or Lab checkpoint was used.

## Where the food workers went

Nine of 50 people were idle with active water trips at the start of year 8. One already held 24 litres. The job board kept all nine reserved. The collection routine only advanced people on a hold order. Temporary defense interrupted some of them, leaving the original trips unchanged even a year later.

The water routine now restores the same live trip when its worker is idle and available. It keeps the bank, progress and load. The existing checks still control physical travel, filling, obstruction, delivery and breakage. A paused trip, movement order, recall, emergency or competing commitment keeps priority. The rule works for all societies in ordinary games, including old saves with an interrupted trip. No new goods, materials, color, controls or save fields. A player should see the carrier finish the trip and return to other work without a click.

## What blocked the save

The first run stopped at the [year 11 strict check](first.log). Replaying from year 8 on the baseline also failed the clay check. [Tracking the transfer](transfer.log) showed worker 2815 leaving society 1 for society 2 at 5310.68 s with a paused claim on deposit 2565, surveyed only by society 1. The decline routine now skips workers with reserved jobs and people carrying cargo. It can select a free adult or make no move. This preserves the existing survey and the actual goods. The validator is unchanged. The earlier year 11 rejection shared the same validation label. Its exact triggering actor was not captured.

## Same year 8 checkpoint

[Paired result](final.log) from the same generated strict save, population 50, at 4800.08 s. Both arms include the migration fix. Each ran 32 samples through 5401.32 s and passed strict write validation and reload.

| Outcome | [Migration fix alone](migrationOnly.log) | [Both fixes](both.log) |
| --- | ---: | ---: |
| Original idle carriers still stranded | 9 | 0 |
| Original carriers observed in other activities | 0 | 9 |
| Water delivered by the village | 408 L | 480 L |
| Ready food at end | 230.4 | 426 |
| Residents at end | 47 | 57 |
| Combat losses during replay | 3 | 0 |
| Hunger deaths during replay | 0 | 0 |

The direct result is nine recovered workers. Food, population and combat outcomes can diverge as soon as assignments change. Both runs briefly reached zero ready food. Neither reproduces the reported collapse, so the seven-world hunger issue remains open. Reloading also reconstructs transient plans. An uninterrupted run can differ from the checkpoint replay.

A [separate replay from year 10](later.log) with both changes crossed year 11 and finished year 12 with 68 residents and 916.8 units of ready food. The final strict save reloaded. This replay began with 60 people and recorded two losses outside the hunger category.

## Verification

[58 water and food checks](tests.log) and [31 civilization, clay and recovery checks](civs.log) passed, including three overlapping water tests. [Type check and focused lint](verified.log) passed with one existing unused variable warning. [All six bundle checks](build.log) passed.

[Disposable Chrome at 1280×720](browser.log) ran the generated year 8 village into autumn. [Screenshot](recovered.jpg). All nine were out of idle water duty at the end. Seven no longer had water work, two still had a collection record while returning or gathering. Follow those other orders separately before expanding the recovery rule. No simulation or page errors. The existing pause tooltip covers part of the war notice and the map cuts into the status strip at this size.

Next, identify the exact run settings and first food shortfall for the seven reported losses. Trace overlapping orders separately from idle workers. Use another independent study seed if the original checkpoint is unavailable.

## Reproduction

On Node 22 use a new .play/hunger2030 folder. Copy the provided .mjs.txt files into it without .txt. To recreate the annual inputs, run the tracing script from this change with game sources at 8f3f3f9. The first exploratory log used fewer output columns. Restrict this run to ten years to avoid the original year 11 rejection. Switch to this change for the paired comparison. The extra argument is the year to load. Checkpoints are exclusive writes, and replays never write back.

```sh
HUNGER_CHECKPOINTS=.play/hunger2030/generated node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/hunger-work-trace.mjs 2030 10 600
git show 8f3f3f9:src/game/survivalNeeds.ts > .play/hunger2030/old.ts
# With both source changes applied
HUNGER_CHECKPOINTS=.play/hunger2030/generated HUNGER_DETAILS=1 node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/hunger2030/base.mjs scripts/hunger-work-trace.mjs 2030 9 600 8 > .play/hunger2030/migrationOnly.log
HUNGER_CHECKPOINTS=.play/hunger2030/generated HUNGER_DETAILS=1 node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/hunger-work-trace.mjs 2030 9 600 8 > .play/hunger2030/both.log
node .play/hunger2030/final-compare.mjs
HUNGER_CHECKPOINTS=.play/hunger2030/generated HUNGER_DETAILS=0 node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/hunger-work-trace.mjs 2030 12 600 10
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{water-work-resume,survival-needs,water-workboard,short-stream-water,finite-camp,water-bank-obstruction,food3,local-water-physics,cisterns,food-guard-starvation}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{decline-commitments,civs-budget,civs-phase,civs-vigour,pottery,gate-pottery-release,clay-home-command,water-work-resume}.test.mjs
test ! -e .play/hunger2030/static && HW_LOCAL_RELEASE=hunger2030 HW_LOCAL_STATIC=.play/hunger2030/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/hunger2030/static/local-play.html .play/hunger2030/static/index.html && node scripts/bundle-smoke.mjs .play/hunger2030
node .play/hunger2030/browser.mjs recovered
```
