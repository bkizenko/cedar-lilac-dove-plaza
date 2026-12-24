# Dec 24 · Long detours for 1,000 residents

**Source only.** When a worker needs a longer search to get around an obstacle, the game can continue from where the first attempt stopped. The route, wait and total search allowance stay the same.

## Results

- [Generated ten towns](large.mjs.txt) with 1,000 home residents, simulation clock set to year 52 and food removed. This is a stress test, not an observed campaign. Seed 1729, Auto on, 16× requested, 12 warm-up steps and 48 measured at 1/30 s each. [First profile](pre.log) put 19.5% of samples under shared pathfinding. The [capture](capture.log) recorded 796 fresh searches in 15,461 steering calls.
- [Six alternating replay rounds per version](alternate.log) reduced median time for those searches from 1,476.5 to 1,088.5 ms, **26.3% less**. 83 searches resumed. All 43,716 path cells and 210 failures matched b56299c. The replay includes cache management and uses captured grids in order, without game updates between searches.
- [Whole simulation pair](pair.log) measured 8.26 and 8.16 seconds, including trace and counter overhead. Including warm-up, 110 searches resumed, with the same 1,020 searches and 54 cache hits. All 60 steps produced identical trace hashes of orders, positions, paths, queues and budgets. Both 2,502,000-byte saves were identical, passed strict validation and reloaded with 1,000 residents.
- The [second profile](post.log) put 16.4% of samples under shared pathfinding, but took 8.36 seconds versus 6.73 for the first. No reliable whole-game speedup established. Ruler updates took 15.4% in this profile. The artificial calendar jump can trigger years of catch-up work, so measure a settled clock before treating it as a recurring cost.
- [43/43 focused tests and 97,950 direct comparisons passed](tests.log). Covers earlier and exact final budgets, ties, slope, identity, revisions, resizing, two games and 300 interleaved maps. [Typecheck, production build, six bundle checks and lint passed](build.log) with a chunk size warning.
- [Disposable Chrome](browser.log) at 1280×720 with SwiftShader, six seconds warm-up and 15 measured. **6.24 FPS and 3.33× actual at 16× requested**, 291 ms p95. No page or simulation errors. Home population fell from 1,000 to 999 in this separate run. Cause unconfirmed. V04 remains open.

![Ten towns at 16× with a clipped well completion notice above Journeys](after1.jpg)

## Scope and next step

Every society uses the same search. For one active actor pass, keep the most recent exhausted weighted search while trying plain terrain. Continue only for the same game, grid, slope, width, revision and endpoints with a larger budget. Count already popped entries toward the new limit. A fresh search invalidates the earlier frontier. A second reusable set of arrays costs up to 4.13 MiB plus its heap at 520×520. Larger maps keep the original search behavior.

No new rules, visuals, controls or saved fields. Plain New keeps Auto off. The owner's tab, village and Lab were untouched. No owner acceptance change. Port 8126 stays on c2aa763. Next address the clipped completion notice and dim selected speed at 1280×720. Repeat the 1,000-person timing with no calendar jump.

## Reproduction

Use a disposable checkout at this commit with Node 22, Chrome and Playwright. The preparation script copies the attached harnesses and restores the original navigation module from b56299c for comparison. No village save is required. The generator refuses to overwrite a previous fixture.

```sh
python3 docs/playtests/kilo24-dec24/prepare.py.txt
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/kilo24/large.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/kilo24/frozen.mjs .play/kilo24/profile.mjs before
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/kilo24/collect.mjs .play/kilo24/record.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/kilo24/alternate.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/kilo24/frozen.mjs .play/kilo24/bench.mjs original && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/kilo24/bench.mjs changed && (cd .play/kilo24 && cmp original.trace changed.trace && cmp original.json changed.json && cat original.trace && echo && wc -c original.json && echo 'identical traces and saves')
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/kilo24/profile.mjs after && cmp .play/kilo24/{before,after}.json
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/kilo24/check.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{navigation-resume,navigation-scratch,navigation-neighbor-labels,navigation-rebuild,steer-target-bounds,simulation-route-abstraction,intentional-ground-routes,flow-field-resume,flow-fields,water-navigation-fixed-budget,water-navigation-preparation,water-navigation-shoals}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=kilo24 HW_LOCAL_STATIC=.play/kilo24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/kilo24/static/local-play.html .play/kilo24/static/index.html && node scripts/bundle-smoke.mjs .play/kilo24 && ./node_modules/.bin/eslint src/game/navigation.ts scripts/navigation-resume.test.mjs
node .play/kilo24/measure.mjs after1
```
