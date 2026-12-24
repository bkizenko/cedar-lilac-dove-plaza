# Dec 24 · Worker assignments in a 265-person village

**V04 remains open.** Isolated runs on the Mac against f728ac1. The initial measurements used isolated builds. The subsequent release is recorded below.

## Integrated release

[7dda698](https://github.com/bkizenko/cedar-lilac-dove-plaza/commit/7dda69841bfb52f814dfcc1b2bedf4e6d1d840ec) includes d672bd9, the timber fix and worker changes. [72 tests](integrated.log) passed after integration, alongside [typecheck, build, bundle checks and scoped lint](build3.log). The three existing warnings remain. The performance measurements below predate the concurrent changes to farming and movement. Remeasure on this build before drawing conclusions about live speed.

- [300 residents](combined.log) passed two successive strict write and reload cycles. The [synthetic scenario](combined.mjs.txt) uses a cleared, level test map. It reclaims a hall and warehouse through the reclaim orders. It keeps a cornerstone outpost, a completed wide store, two 75-wood reservations including one rival project, six soldiers drilling and six ordered to raid. This checks persistence, not a full campaign.
- [Disposable browser switch](switch.log) on 8159 from 58ea50a using **Update ready**. Four polls, no unsolicited reload, all 49 predecessor scripts and styles fetched byte for byte. On the requested reload the 323-person village retained its exact time, pause, island, terrain, water and landforms. [Resume worked](updated.jpg) without simulation or console errors.
- [Staged build](stage.log) and [live checks](live.log) verified 8126 serving 2026-12-24T04-07-36-906Z. The HTML and entry match and all previous assets and rollback remain available. No interaction with the owner's browser, saves or Lab.
- The earlier build can refuse a checkpoint while a warehouse has reserved more timber than its base price. Save & update needs a verified write before reloading. If refused, stay in the village and let the builder start the extension before retrying. A refusal does not prove any loss.

For the integrated checks at 7dda698, copy combined.mjs.txt into .play/assignment2/combined.mjs and run the commands below. The [switch script](switch.mjs.txt) additionally requires the exact two local release folders, an isolated test-current symlink on 8159 and the earlier synthetic late52.json. Never point the browser test at 8126.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/assignment-range.test.mjs scripts/assignment-candidates.test.mjs scripts/assignment-food-query.test.mjs scripts/workboard-cache.test.mjs scripts/workboard-task-invalidation.test.mjs scripts/food-search-arrival.test.mjs scripts/food-guard-starvation.test.mjs scripts/hunt-order.test.mjs scripts/rival-material-needs.test.mjs scripts/population-search.test.mjs scripts/extension-post-save.test.mjs scripts/enlarged-stores-stand.test.mjs scripts/plot-expansion.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/assignment2/combined.mjs
```

## What changed

[Diagnostic counts](counts.log) found more than four million timber candidates for food-locked workers during a 205-step sample. The work board now skips timber for a locked job that cannot use it. It still scans when necessary to refresh the player's food guard. Explicit timber assignments and their slot reservations remain unchanged.

The board rejects distant food sources before scoring them. This includes animals, using live coordinates at the time each resident looks for work. Buildings still receive all field and preservation checks. Existing 100 m and emergency 200 m ranges, finished cornerstones, visibility, task order and tie handling still apply. Rivals retain their own outpost rules.

## Isolated simulation

The [same synthetic year 35 fixture](../fast265-dec24/fixture.mjs.txt) has 265 home residents across three halls with Auto work enabled. On Node 22.15.0 the work assignment share of CPU samples fell from [32.3%](pre.log) to [22.6%](trial.log) including callees. The two profiled runs ended with the same encoded state.

[Four unprofiled processes](bench.log) ran original / changed / changed / original in sequence. Each warmed up for 35 steps and measured 205 steps at 1/30 second, 16× selected. The original took 8.063 and 8.664 seconds. The change took 7.703 and 7.543 seconds. Mean time fell **8.9%** from 8.363 to 7.623 seconds. All four encoded saves matched byte for byte (1,528,559 bytes), reloaded with the same time and population and had the same random state.

## Browser comparison

Four fresh disposable Chrome contexts on a separate local server, 1280 × 720, SwiftShader enabled. Each continued the synthetic save, selected 16×, warmed up for six seconds and measured for 15 seconds. Tests and builds ran separately.

| Run | FPS | Actual rate | Mean frame | p95 | p99 | Stalls | Simulation mean | End population |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original 1](prior.log) | 21.34 | 11.38× | 46.86 ms | 73.8 ms | 91.8 ms | 1 | 32.37 ms | 265 |
| [Changed 1](changed.log) | 21.14 | 11.17× | 47.31 ms | 72.9 ms | 91.2 ms | 2 | 33.21 ms | 264 |
| [Changed 2](changed2.log) | 21.34 | 11.38× | 46.87 ms | 77.2 ms | 91.7 ms | 2 | 32.25 ms | 264 |
| [Original 2](prior2.log) | 21.15 | 11.28× | 47.27 ms | 74.6 ms | 89.8 ms | 1 | 33.22 ms | 265 |

**No demonstrated browser speedup.** Both builds averaged about 21.24 FPS. The changed build had two stalls per sample versus one on the original. The browser runs use wall time and unseeded randomness. Original runs ended at game time 61437.6 and 61440.2, changed runs at 61444.6 and 61447.7. All four started at 265 with no simulation or console errors. [Two seeded replays](long.log) using the corrected validator for both versions compared the original and changed work boards at steps 240, 440, 450, 460 and 520. Both seeds lost one resident at step 447 (game time 61440.4) in both versions. That falls between the two groups of browser end times. All ten paired states matched byte for byte and the four final saves reloaded.

## Warehouse save integrity

The longer replay exposed a [failed reload on the original build](rejected.log). A rival warehouse grew from 6.6 × 6 m to a planned 6.6 × 12 m. It reserved 60 wood for floor space and 15 for roof posts. The save check capped the total at 60, rejecting the entire village while the project waited for its builder.

The validator now includes the original post charge, checking it against possible roof spans and existing rows. Technology or a retrofit can change after planning. Plans without a post charge still use the legacy quote. The [exact previously rejected file](strict.log) passed the strict write check and loaded with the full 75 wood reserved. [18 extension tests](extensions.log) passed. Player and rival stores retained their partial and full balances through reload, spent nothing twice and refunded only once. Impossible post charges and excess refunds were rejected. The [final typecheck, build and four bundle checks](build2.log) passed with the same three existing lint warnings.

## Review

[54 tests](focused.log) passed, including fresh and stale guard behavior, live animal movement, visibility, cornerstones, emergency reach, tied priorities, rivals, locked wood and food searches. [Typecheck, client build and four bundle checks](build.log) passed. Scoped lint found only the three existing unused imports in settlement.ts. The older frozen farm priority discrepancy is tracked [separately](../fast265-dec24/README.md).

Shared job locks apply to all societies in a normal new game. Auto work still starts off. No new society goals, rules, materials, visuals, controls or persisted fields. Boris should see the same assignments and be able to save while a store awaits construction. No owner review or acceptance count change. Next profile the running browser to separate simulation, scene sync and rendering costs before the next performance change. The minimum 30 FPS and 16× advancement remain unmet.

## Reproduction

Use a fresh scratch directory with the historical fixture produced by the [earlier instructions](../fast265-dec24/README.md). Keep this synthetic save local.

```sh
mkdir -p .play/assignment2
cp .play/fast265/active.json .play/assignment2/
git show f728ac1:src/game/settlement.ts > .play/assignment2/base.ts
for f in docs/playtests/assignment-dec24/*.mjs.txt; do
  cp "$f" ".play/assignment2/$(basename "$f" .txt)"
done
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/assignment2/frozen.mjs .play/assignment2/count.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/assignment2/frozen.mjs .play/assignment2/profile.mjs pre
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/assignment2/profile.mjs trial
cmp .play/assignment2/pre.json .play/assignment2/trial.json
set -e
for arm in before1 after1 after2 before2; do
 if [[ "$arm" == before* ]]; then
  node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/assignment2/frozen.mjs .play/assignment2/bench.mjs "$arm"
 else
  node --experimental-strip-types --import ./scripts/game-loader.mjs .play/assignment2/bench.mjs "$arm"
 fi
done
set -e
for seed in 1729 314159; do
 node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/assignment2/frozen.mjs .play/assignment2/long.mjs base "$seed"
 node --experimental-strip-types --import ./scripts/game-loader.mjs .play/assignment2/long.mjs changed "$seed"
done
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/assignment-range.test.mjs scripts/assignment-candidates.test.mjs scripts/assignment-food-query.test.mjs scripts/workboard-cache.test.mjs scripts/workboard-task-invalidation.test.mjs scripts/food-search-arrival.test.mjs scripts/food-guard-starvation.test.mjs scripts/hunt-order.test.mjs scripts/rival-material-needs.test.mjs scripts/population-search.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/extension-post-save.test.mjs scripts/enlarged-stores-stand.test.mjs scripts/plot-expansion.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=2026-12-24T03-54-00-000Z HW_LOCAL_STATIC=.play/assignment2/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/assignment2/static/local-play.html .play/assignment2/static/index.html && node scripts/bundle-smoke.mjs .play/assignment2 && ./node_modules/.bin/eslint src/game/settlement.ts scripts/assignment-range.test.mjs src/game/persistence.ts scripts/extension-post-save.test.mjs
```

To reproduce the original rejection before the fix, run the first 1729 replay at f728ac1 and preserve the resulting long-1729-520.json as rejected.json in the scratch directory. On the fixed version, compare it with the replay output using `cmp` and check it directly.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --input-type=module <<'JS'
import {readFileSync} from 'node:fs';
import {validateGameSnapshotForWrite,decodeGame} from './src/game/persistence.ts';
import assert from 'node:assert/strict';
const raw=JSON.parse(readFileSync('.play/assignment2/rejected.json','utf8'));
validateGameSnapshotForWrite(raw);
const g=decodeGame(raw);
const b=g.state.buildings.find(b=>b.id===3601);
assert.equal(b.expansion.posts,15);
assert.equal(b.expansion.reserved.wood,75);
assert.equal(g.popNow(),264);
console.log(JSON.stringify({team:b.team,type:b.type,width:b.w,depth:b.d,expansion:b.expansion,time:g.state.time,people:g.popNow()}));
JS
```

Use the [transport build](../transport-dec24/README.md) from f728ac1 as the original client. The rendered comparison used the assignment change before the separate save fix. For each build, follow the [isolated server procedure](../fast265-dec24/README.md) with its own static files and server wrapper on 8159. Run `node .play/assignment2/measure.mjs LABEL` once per fresh context in order prior, changed, changed2, prior2. Stop the isolated server after use.
