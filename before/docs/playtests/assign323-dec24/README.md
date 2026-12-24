# Dec 24 · Choosing safe work in a large village

**Source only.** Workers still avoid danger and leave breeding animals alone. The game repeats fewer population counts and diplomacy checks while choosing jobs.

- Each assignment checks the current units. Consecutive residents of the same foreign society share a hostility result for that scan only. The 14 m boundary stays exact. A death or truce affects the very next assignment.
- Each society checks protection once per species when rebuilding its own job list. Taming and usable meat remain individual decisions.
- An urgent worker who ignores stone targets can skip the population and plan checks below both labour thresholds when there is too little total food for a fuel crew. Raw stock, waiting sites and practice builders retain their normal rules.

## Checks

The [generated village](../update-map-dec24/large.mjs.txt) has 323 home residents across three towns, the clock set to year 52 and no food at the start. Replay seed 1729 with Auto work on and 16× requested. Warm up 35 steps, measure 205 at 1/30 s.

| Whole simulation calls in the [paired replay](pair.log) | 7dfd177 | Changed |
|---|---:|---:|
| Assign work | 18,295 | 18,295 |
| Count living population | 35,828 | 12,671 |
| Check hostility | 3,412,371 | 558,302 |

- Population calls fell 64.6% and hostility calls fell 83.6%. All 240 steps produced matching trace hashes covering orders, movement, paths, queues and budgets. Both 1,883,799-byte saves matched exactly and passed strict write validation and reload.
- Timing remains inconclusive. The instrumented replay went from 13.30 to 12.96 seconds. The separate sampled profiles took [10.93](profile.log) and [12.99](post.log) seconds. The proportion of samples in assignment dropped from 18.0% to 16.7%. Repeated labour counts during exploration still show up.
- [44/44 tests passed](retest.log), including the fuel exception, herd size, taming, carcasses, war, peace, deaths and exact danger boundary. [Typecheck, build, bundle smoke and lint](build.log) passed with five evaluated chunks, three unused-import warnings and build size and timing warnings.
- [Disposable Chrome](browser.log) at 1280×720, SwiftShader, six seconds warm-up and 15 measured. **11.65 FPS, 6.21× actual at 16× requested**, 129.5 ms p95. No page or simulation errors and all 323 home residents remained. V04 stays open.

![Generated three-town village with a raid warning and the speed hint visible](after1.jpg)

Shared work checks apply to every society in new and restored games. Home Auto rules retain their existing scope and plain New starts with Auto off. No new behavior, art, controls or save fields. The speed hint clears the stock, clock and raid notices at 1280×720. The selected 16× label still looks dim. No owner acceptance change. Port 8126 stays on c2aa763. No owner tab, saves or Lab touched.

Next isolate repeated population counts for explorers seeking jobs. Preserve same-step deaths, recruits and worker availability.

## Reproduction

Use a disposable checkout and Node 22. Copy the four attached mjs.txt files to .play/assign323, dropping the .txt suffix. The fixture script refuses to overwrite an existing file.

```sh
mkdir -p .play/trade-dec24
cp docs/playtests/update-map-dec24/large.mjs.txt .play/trade-dec24/large.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/trade-dec24/large.mjs
for name in settlement autoLabour hunting; do
 git show "7dfd177b196a4d3f74a8b94af1dc6bdd959f52d5:src/game/$name.ts" > ".play/assign323/$name.ts"
done
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/assign323/frozen.mjs .play/assign323/profile.mjs before
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/assign323/profile.mjs after && cmp .play/assign323/{before,after}.json
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/assign323/frozen.mjs .play/assign323/bench.mjs original && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/assign323/bench.mjs changed && (cd .play/assign323 && cmp original.trace changed.trace && cmp original.json changed.json && cat original.trace && echo && wc -c original.json && echo 'identical traces and saves')
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{assignment-scans,assignment-candidates,assignment-food-query,assignment-range,labour-priorities,practice-builder,workboard-cache,workboard-task-invalidation,raw-meat-limits,wood-anchor,wool1-chain}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=assign323 HW_LOCAL_STATIC=.play/assign323/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/assign323/static/local-play.html .play/assign323/static/index.html && node scripts/bundle-smoke.mjs .play/assign323 && ./node_modules/.bin/eslint src/game/settlement.ts src/game/autoLabour.ts src/game/hunting.ts scripts/assignment-scans.test.mjs
node .play/assign323/measure.mjs after1
```
