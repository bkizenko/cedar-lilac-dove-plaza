# Dec 24 · Gathering routes at 1,000 residents

Workers take the same paths. When all eight neighbouring cells are open, the route search can check them together.

## Findings

- [Capture](capture.log) at the normal calendar start in ten generated towns, 1,000 residents, empty food, Auto on and 16× requested. After 12 warm-up steps, 48 calls to step at 1/30 s yielded 15,376 steering calls and 794 fresh searches. Of 208 searches returning no path, 195 were gathering trips and nine were looking for food during exploration. A search can run out of budget before another attempt succeeds. These counts do not imply stranded residents.
- **Gathering took 94% of measured search time**, 1,255 of 1,331 ms. The revisioned walk grid changed often, and identical trips were uncommon. The open-ground check uses existing terrain bytes without storing more data. A common set bit proves all eight are nonzero, including the side cells needed for legal diagonal moves. Edges, obstacles and mixed flags without a common bit keep the previous checks. The start may be blocked.
- [Alternating replay](speed.log) of those 794 queries gave identical paths, failures and waypoint counts. Median time fell from 999 to 976 ms across six runs per version with sharing and from 1,248.5 to 1,215.5 ms across four runs without sharing. The small differences are within run-to-run variation. Heap, direction order, budgets and slope costs are unchanged.
- [Paired simulation](pair.log) with the previous navigation module and this version gave identical worker and route traces, random state and save bytes. Both validated and reloaded with 1,000 residents. The first run shared the machine with other tests. No whole-game speedup established.
- [35/35 checks](tests.log) include [open ground and boundaries](../../../scripts/navigation-open.test.mjs), shared fields, weighted retries and movement. A further [97,950 direct comparisons](check.mjs.txt) against 402f26c passed. [Lint, typecheck, build and six bundle checks](build.log) passed with a bundle size warning.
- [Disposable Chrome](browser.log) at 1280×720 using SwiftShader, six seconds warm-up and 15 measured. 5.43 FPS, 318 ms p95, 2.89× simulation at 16× requested. All 1,000 remained. No page or simulation errors.

![Ten generated towns at 16× requested](after1.jpg)

## Scope

Every society uses the same search, including plain New with Auto off. No new decisions, materials, visible controls, state or saved fields. Owner browser, village, Lab and release untouched. 8126 stays on c2aa763. V04 remains open. Next measure which gathering sites cause long detours and how often people arrive before claiming a larger speed gain.

## Reproduction

Use a disposable checkout with project dependencies, Node 22, Python 3, Playwright and Chrome. The generator refuses to overwrite a prior fixture. The preparation script reads the original navigation code from 402f26c and adds capture hooks only to a scratch copy.

```sh
python3 docs/playtests/trails24-dec24/prepare.py.txt
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/trails24/large.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/trails24/inspect.mjs .play/trails24/record.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/trails24/check.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/trails24/alternate.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/trails24/cold.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/trails24/frozen.mjs .play/trails24/bench.mjs original && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/trails24/bench.mjs changed && cmp .play/trails24/{original,changed}.trace && cmp .play/trails24/{original,changed}.json && echo "Identical traces and save bytes"
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{navigation-open,navigation-resume,navigation-scratch,navigation-neighbor-labels,simulation-route-abstraction,flow-field-resume,flow-field-memo,flow-field-demand,flow-fields,steer-target-bounds}.test.mjs
./node_modules/.bin/eslint src/game/navigation.ts scripts/navigation-open.test.mjs && npm run typecheck && HW_LOCAL_RELEASE=trails24 HW_LOCAL_STATIC=.play/trails24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/trails24/static/local-play.html .play/trails24/static/index.html && node scripts/bundle-smoke.mjs .play/trails24
node .play/trails24/measure.mjs after1
```
