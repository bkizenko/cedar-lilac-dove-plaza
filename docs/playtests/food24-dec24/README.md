# Dec 24 · Searching for food in crowded towns

Residents keep their destinations. When either coordinate alone makes a site too distant to win, the search skips the full distance calculation. It consumes the same random draw. A site closer than 12 metres cannot reach this shortcut because a winning score is always at least 12. Goat searches keep their full habitat scoring.

## Two alternatives rejected

Using three ten-town scenarios with 1,000 residents and empty food stores, [the original](../paths24-dec24/changed.log) and [final run](exact.log) matched all 13,495 shared requests, path digests, delivered food, consumption, population losses, random states and strict reload counts. [Comparison](summary.log) columns are variant, seed, requests, food delivered, ready food received, ready food produced, food consumed, hunger losses and final population.

| Seed 42 | Food delivered | Ready food produced | Hunger losses | Residents left |
| --- | ---: | ---: | ---: | ---: |
| Original and final | 791.51 | 0 | 1 | 997 |
| [Nearby ground after first failed route](trial.log) | 717.56 | 0 | 3 | 995 |
| [Nearby ground after a stalled repeat](retry.log) | 818.51 | 0 | 2 | 996 |

Both experiments used a bounded walk over dry cells to an unexplored area. Both left manual expeditions alone. The first reduced paired exploration failures on seed 42 from 232 to 182 but lost more people. The second raised deliveries but also lost another resident to hunger. On seed 7 neither trial redirected anyone. On -1173128550 neither improved deliveries. These short scenarios cannot establish campaign survival. Both alternatives remain outside the game.

## Verification

[Eight alternating runs per map](bench.log) compared the original and updated destination scan for 2,995 walkers, including those with no valid destination. All targets and random states matched. On seed 42 the median for 1,000 scans fell from 105.05 to 51.75 ms. This measures only the scan.

[21 checks passed](tests.log) with one optional private checkpoint skipped. [Typecheck, build, six bundle checks and disposable Chrome](build.log) passed. Seed 42 at 1280×720 and 16× requested ran at 3.91×, 7.33 FPS, 214 ms p95. There were no page or simulation errors. The prior Chrome run used another seed. No whole-game speedup claimed.

![Crowded ten-town food stress scenario on seed 42](after.jpg)

**Design.** The shared search applies wherever ordinary exploration is used, including plain starts. Search goals, terrain knowledge, costs, orders, saved data, art and controls are unchanged. Players still see the same routes. V04 remains open. Next trace raw food receipts, cooking capacity and actual consumption before changing the labor mix. Separately check the offscreen direction arrow drawn inside the raid count. No local release or owner data touched.

## Repeat

Use the matching synthetic inputs, navigation capture and changed.log from the [three-map run](../paths24-dec24/README.md). For a fresh checkout, regenerate those first. All variants use the same saves. The two patch files apply only to scratch copies of the original source.

```sh
python3 docs/playtests/food24-dec24/prepare.py.txt
(for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/food24/trial.mjs .play/food24/compare.mjs trial $map || exit 1;done) >.play/food24/trial.log
(for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/food24/retry.mjs .play/food24/compare.mjs trial $map || exit 1;done) >.play/food24/retry.log
(for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/paths24/inspect.mjs .play/food24/compare.mjs exact $map || exit 1;done) >.play/food24/exact.log
node .play/food24/summary.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/food24/bench.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{explore-target-cache,food-search-arrival,automatic-food-search-native,explore-loaded,goat-search-purpose,goat-search-queue}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=food24 HW_LOCAL_STATIC=.play/food24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/food24/static/local-play.html .play/food24/static/index.html && node scripts/bundle-smoke.mjs .play/food24 && node .play/food24/measure.mjs after
```
