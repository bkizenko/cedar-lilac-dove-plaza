# Dec 24 · Which town works each tree

Automatic woodcutters choose the same trees with fewer checks when several towns share a forest.

## What we measured

- Ten generated towns and 1,000 people, with food removed. Same [generator](large.mjs.txt) as the [year 52 experiment](../kilo24-dec24/README.md), except the clock stays in year one. The [first profile](pre.log) put pathfinding at 19.6% and work assignment at 16.9%. Yearly dynasty work dropped out of the leading costs. A calendar jump can distort a short test.
- [Original board](count.log) checked 1,288,548 tree candidates against town boundaries in 60 calls to step at 16×. The [new board](collect.log) calculated the nearest town 21,423 times. It rejected the same 780,323 candidates before constructing or updating a task. No timber, urgency, food guard or worker slot rules changed.
- [Replay and second profile](post.log). Across eight alternating runs after two warmups, checking the captured districts alone took **12.33 ms instead of 32.34 ms** at the median, down 61.9%. All 1,288,548 decisions matched. The [replay](replay.mjs.txt) groups consecutive queries by home and snapshot. It omits per-worker setup, scoring and other game work. The new profile put assignment at 14.8% and pathfinding at 20.1%.
- [First pair](pair.log) and [repeats](repeat.log) with 12 warm-up steps and 48 measured. Same seed, Auto enabled, identical worker and navigation traces and byte-identical saves, including successful validation and reload. The original runs took 5.59, 7.47 and 7.91 seconds and the changed runs took 5.83, 7.01 and 7.43. Variation exceeds the difference between medians. These timings include tracing, so an overall speedup is unproven.
- [Disposable Chrome](build.log), 1280×720, SwiftShader, 6 s warm-up and 15 s measured. 5.64 FPS, 271 ms p95 and **3.01× at 16× requested**. All 1,000 remained, with no simulation or page errors. This is a stress case with severe shortages. V04 remains open.

![Year one, ten towns and 1,000 residents, including the longer illness notice cut off below the second line](after1.jpg)

## Checks and limits

[47 of 49 tests passed](tests.log), including both [new checks](../../../scripts/workboard-district.test.mjs) for ties, changing halls, marks, locked crews and selection before refresh. Two existing failures were reproduced separately with the original board at 7d6f6a0. [Town approval](control.log) expects a third hall immediately and finds two. [Frozen refresh](control2.log) expects priority 100 and receives 110. The old reference predates sowing priorities. Both tests remain unchanged and open. Typecheck and six bundle checks passed. Three existing unused imports and bundle size warnings remain.

Only workers already covered by the automatic town rule use this lookup. Other societies and workers without a home keep their existing work ranges. Tree positions stay fixed for a tree snapshot. Recheck finished hall IDs and coordinates per worker and read live marks. A new snapshot or changed hall list starts a new table. No persistence changes, new visuals, decisions or controls. Plain New still starts with Auto off. No owner tab, Lab, save or release changes. 8126 stays on c2aa763. No acceptance count change.

Next address the long illness notice at 1280×720. The two-line completion notice fits, but this warning clips the remedy. Continue V04 by measuring repeated failed searches during exploration.

## Reproduction

Use a disposable checkout with dependencies, Node 22, Python 3, Chrome and Playwright. The generator refuses to overwrite its fixture. The last three test commands include the two known failures.

```sh
python3 docs/playtests/steady24-dec24/prepare.py.txt
cp docs/playtests/steady24-dec24/repeat.sh.txt .play/steady24/repeat.sh
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/steady24/large.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/steady24/frozen.mjs .play/steady24/profile.mjs before
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/steady24/inspect.mjs .play/steady24/count.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/steady24/sample.mjs .play/steady24/collect.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/steady24/replay.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/steady24/profile.mjs after
cmp .play/steady24/{before,after}.json
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/steady24/frozen.mjs .play/steady24/bench.mjs original && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/steady24/bench.mjs changed && cmp .play/steady24/{original,changed}.trace && cmp .play/steady24/{original,changed}.json && echo "Identical traces and save bytes"
sh .play/steady24/repeat.sh
./node_modules/.bin/eslint src/game/settlement.ts scripts/workboard-district.test.mjs && npm run typecheck && HW_LOCAL_RELEASE=steady24 HW_LOCAL_STATIC=.play/steady24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/steady24/static/local-play.html .play/steady24/static/index.html && node scripts/bundle-smoke.mjs .play/steady24
node .play/steady24/measure.mjs after1
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{workboard-district,assignment-candidates,assignment-food-query,assignment-range,assignment-scans,workboard-cache,workboard-refresh-invariants,workboard-task-invalidation,work-allocation,wood-anchor,tree-designation,food-guard-starvation,labour-priorities,town-auto}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/steady24/frozen.mjs --test --test-name-pattern='a live settlement decision' scripts/town-auto.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/steady24/frozen.mjs --test scripts/workboard-refresh-invariants.test.mjs
```
