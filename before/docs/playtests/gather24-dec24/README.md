# Dec 24 · Cutters keep a steady destination on slopes

A worker walking uphill or downhill can aim for the same trunk the whole way. The maximum height for **one step** used to move the destination as the worker climbed.

## What changed

In shared-route worlds, an ordinary cutter can target the foot of a tree at its own elevation if the ground passes the step checks there and the two positions share a walk region. Every actual step still has to pass the original height, obstacle and water checks. Cutting still requires contact within 3.2 m. The same rule applies to all societies, for manual and automatic jobs. Legacy worlds, haulage, boats and recovery keep the ordinary approach. No job selection, Auto defaults, controls, buildings or saved fields changed.

## Evidence

- [Controlled replay](replay.log) of the 39 worker/tree pairs that had more than one search destination in the baseline. Same starting positions and original terrain, individual worker updates every 0.2 s, no other world updates, fresh route cache per trip, room for wood. All 39 reached and took wood in both runs. Extra distinct steering destinations fell from 137 to zero and fresh shared searches from 331 to 68, with 117 versus 30 unsuccessful searches. Total simulated time to first pickup rose from 2,793 to 2,839 s. The worker sometimes used to approach a closer point on the edge. The sample deliberately selects affected trips.
- [Before](sites.log) and [after](final.log) in ten generated towns with 1,000 people, empty food stores, Auto on and 16× requested. After 12 warm-up steps, measure 48 then another 120 steps of 1/30 s. At 32.53 s tree searches fell from 533 to 501 and 65 versus 73 worker/tree pairs showed a carry increase. By 96.53 s tree pairs with changing search goals fell from 39 to zero, but tree searches rose from 801 to 846, unsuccessful searches from 226 to 233 and total searches from 3,111 to 3,387. Carry increased on 105 of 228 versus 106 of 239 tree pairs. Counts cover pairs requiring fresh searches. A carry increase is the first observed pickup during worker AI, not a delivery. One search can fail before a longer retry succeeds.
- The simulations diverge. Both validated and reloaded with their ending populations, 1,000 before and 999 after. The new run recorded a hunger death at 75.2 s. This deliberately hungry scenario does not establish survival balance or an overall speed gain.
- **Next** investigate short-looking trips with very long walks before assigning automatic work. In the baseline 28 pairs with paths of at least 200 cells took 990 of 1,009 ms of tree search time. Afterward 33 pairs took 1,030 of 1,053 ms. Neither group showed a pickup during the observation. Compare nearby reachable options, keep explicit orders and fallback access to scarce wood, check food and arrivals at equal simulated times.
- [21 passing checks, typecheck and focused lint](tests.log), including [player and rival on the same slope](../../../scripts/tree-approach.test.mjs). [Production build and six bundle checks](build.log) passed with build warnings.
- [Isolated Chrome](browser.log) at 1280×720 with SwiftShader, six seconds warm-up and 15 measured. 8.66 FPS, 174 ms p95, 4.62× at 16× requested. 994 people at 111.83 s. No page or simulation errors. V04 remains open. No live deployment, player data or acceptance change.

![Ten generated towns with empty food stores under load](after1.jpg)

## Reproduce

From this commit with Node 22 and dependencies installed, use a fresh ignored .play/gather24 directory. The preparation script copies the included harness and extracts the original simulation and navigation from be0f4f0. The baseline log predates the extra loss and long-path summary lines. The fixture refuses to overwrite an existing snapshot.

```sh
python3 docs/playtests/gather24-dec24/prepare.py.txt
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/gather24/large.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/gather24/old.mjs --import ./.play/gather24/inspect.mjs .play/gather24/sites.mjs before
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/gather24/inspect.mjs .play/gather24/sites.mjs final
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/gather24/old.mjs --import ./.play/gather24/inspect.mjs .play/gather24/replay.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/gather24/inspect.mjs .play/gather24/replay.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{tree-approach,tree-designation,work-allocation,assignment-candidates,workboard-district,wood-anchor,steer-target-bounds,stalled-detour}.test.mjs && npm run typecheck && ./node_modules/.bin/eslint --quiet src/game/treeApproach.ts scripts/tree-approach.test.mjs
HW_LOCAL_RELEASE=gather24 HW_LOCAL_STATIC=.play/gather24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/gather24/static/local-play.html .play/gather24/static/index.html && node scripts/bundle-smoke.mjs .play/gather24
node .play/gather24/measure.mjs after1
```
