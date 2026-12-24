# Dec 24 · Steering in a town of 323

Source only. Every society follows the same routes and waiting order. Finding those routes took less time in the alternating replay. **V04 remains open** because the complete village still falls well short of 16×. Port 8126 stays on c2aa763. The owner's game, saves and Lab were untouched.

## Evidence

- [Steering breakdown](direct.log) on aa5a2f6 with Auto on and 16× requested. Of 12.62 seconds over 205 measured steps, 47,268 steering calls took 2.52 seconds. That included 1.14 seconds for 1,692 fresh A* searches, 428 ms for 510,841 checks of possible steps, 329 ms for 37,361 speed calculations, 40 ms for walkability and 4 ms for entrances. Instrumentation adds overhead.
- The priority queue now checks whether a parent has children once per level. Where the last parent has just one child, the other slot still contains the value being put back into the queue. Comparing with it can only stop the search at the same parent. Equal scores still choose the left child.
- [Alternating replay](alternate.log) in one process, ten rounds per version with order reversed each round. Median time for 1,692 searches dropped from 1,103 to 951.5 ms (13.7%). Every one of 67,390 route cells and 154 failures matched. [Separate processes](pairs.log) gave mixed timings with two slow starts in each changed run. Full simulation times were essentially tied at 12.557 and 12.573 seconds. No claim of a measurable whole-game gain.
- [Same 240 steps](pairs.log) including 35 warm-ups, seeded with 1729. The 15,486,738-byte traces matched byte for byte, including orders, destinations, positions, next waypoints, waiting queue, budgets and failures. The 1,883,799-byte saves matched and both passed strict validation and reload with 323 people. [97,950 more route comparisons](check.log) covered every 3×3 map, variable slopes, budgets, rectangular grids and queue growth.
- [42/42 tests passed](final.log). Three tests in the [initial run](tests.log) also failed on the [original revision](control.log). The prototype-only fixture lacked the navigation queue and bridge list. [Restored those inputs](target.log) without changing assertions. Added fixed paths and minimum search budgets from the old heap. [Typecheck, production build, five bundle checks and lint passed](build.log) with build size and plugin timing warnings.
- [Disposable Chrome](browser.log) at 1280×720, SwiftShader, six seconds of warm-up and 15 measured. 11.11 FPS, 5.93× actual speed, 142.2 ms p95 frame time. No simulation or browser errors. This separate real-time run started at 323 and ended at 322 with a raid and empty food stores. The cause of the population change was not established. The fixture is a generated three-town settlement with its clock advanced to year 52 and food removed.

![Generated town at 1280×720 with the speed tooltip obscuring the top bar](after1.jpg)

## Design and next step

Applies to every society in ordinary New and restored games. No change to movement costs, objectives, budgets, controls, materials, colors, save format or the Auto-off default. No owner acceptance change. Next fix the Pause and 16× hints covering the stock bar at 1280×720. Then isolate the cost of testing local steps and calculating speed.

## Reproduce in a disposable checkout

Generate the [fixture](../update-map-dec24/large.mjs.txt) under a fresh .play/trade-dec24 using Node 22. The helper extracts the original navigation source and prepares the local comparison scripts. No saved village or route corpus is included.

```sh
python3 docs/playtests/steer323-dec24/prepare.py.txt
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/steer323/collect.mjs .play/steer323/record.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/steer323/alternate.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/steer323/check.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{navigation-scratch,navigation-neighbor-labels,local-corridor,steer-target-bounds,simulation-route-abstraction,flow-field-demand,flow-field-memo,flow-field-resume,tight-space-routing,gate-routing,transport-retry}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=steer323 HW_LOCAL_STATIC=.play/steer323/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/steer323/static/local-play.html .play/steer323/static/index.html && node scripts/bundle-smoke.mjs .play/steer323 && ./node_modules/.bin/eslint src/game/navigation.ts scripts/navigation-scratch.test.mjs
node .play/steer323/measure.mjs after1
set -e
for label in before1 after1 after2 before2; do
  opts=()
  if [[ $label == before* ]]; then opts=(--import ./.play/steer323/frozen.mjs); fi
  node --experimental-strip-types --import ./scripts/game-loader.mjs "${opts[@]}" .play/steer323/replay.mjs "$label"
  if [[ $label == before1 || $label == after1 ]]; then node --experimental-strip-types --import ./scripts/game-loader.mjs "${opts[@]}" .play/steer323/bench.mjs "$label"; fi
done
cd .play/steer323
cmp before1.trace after1.trace
cmp before1.json after1.json
echo "same traces and save"
wc -c before1.trace before1.json
```
