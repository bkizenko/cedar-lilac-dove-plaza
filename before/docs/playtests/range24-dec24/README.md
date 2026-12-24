# Dec 24 · Fewer distant food sites checked per worker

Source change only. The [gate and keeper release](../gate24-dec24/README.md) stays live on port 8126.

## Results

Across 117,307 player assignment scans, fish and forage entries examined fell from 40,111,913 to 23,949,175 **including the cost of building the lists**. That is 40.29% fewer checks. Of the new total, 9,411,190 were reads for 27,618 shortlists and 14,537,985 were worker visits. The same 11,928,575 entries reached the next scoring stage. Moving prey still took 23,564,137 checks and 4,313,460 reached scoring.

| Seed | Simulated interval | Before | After | Saved |
| --- | --- | ---: | ---: | ---: |
| 42 | First 96 s | 9,201,278 | 3,969,615 | 56.86% |
| 42 | Next 96 s | 15,955,306 | 10,751,842 | 32.61% |
| 7 | First 96 s | 8,206,294 | 5,424,247 | 33.90% |
| -1173128550 | First 96 s | 6,749,035 | 3,803,471 | 43.64% |

[Before](gatebase.log) and [after](gateafter.log) use the same generated ten towns per map, 1,000 residents, empty stores, ordinary Auto and 16× requested. [The comparison](verified.log) checks assignment histories across societies, stock, losses, random state, reported survivors by task kind and full encoded save digests. All matched. Strict validation and reload succeeded with 986, 996 and 999 people respectively. The survival problem remains open. An earlier comparison on 6337c5f [saved 45.46%](comparison.log) before the route and keeper changes.

[Disposable Chrome](integrated.jpg) at 1280×720 ran 15 seconds after warmup at 6.27 FPS and 3.34× actual speed with 16× selected. The p95 frame was 263.1 ms. No new control overlaps, browser errors or simulation errors were observed. The preceding sample measured 6.63 FPS and 3.54×. This establishes fewer checks but no frame rate gain.

## Verification

The [32 focused checks](integrated.log) include three new cases for exact reach, depleted stock, source order, negative coordinates, urgent hunger, list replacement, completed and destroyed cornerstones, and moving prey. [Typecheck and six bundle checks](integrated-build.log) passed.

Two additional suites passed five of seven tests on [the unchanged assignment code](base-reference.log) and [the candidate](new-reference.log). The timber case expects 1,205 and observes 1,165 after the [40-log housing expense](../banks24-dec24/ledger.log). The frozen task reference expects priority 100 and sees 110. Both discrepancies remain open. No assertions changed in either suite.

## Design check

All societies retain their existing decisions. Only player work lists have this routine food radius. Rival outpost rules are unchanged. Ordinary games use the same search when assigning work. Auto starts off. Large lists with at least 64 stationary food tasks use a per-list cache for each 50 m worker cell and range. Each worker's actual position, live amounts and original task order still determine the winner. A finished cornerstone restores the full search. Wildlife stays on the live path. No new goods, visuals, controls or save fields. A player should see the same work orders with fewer distant places checked.

Next measure the live wildlife search. A moving animal must be able to enter and leave reach between two assignments. Keep the strict replay comparison and investigate the two reference differences separately.

## Reproduction

Use Node 22 with the [generated map fixtures](../fire24-dec24/README.md) and restore the attached .mjs.txt files under .play/range24, dropping the .txt suffix. Run from the repository root at this change. The time samples overlap other test processes. Compare work counts and outcomes only.

```sh
git show 13667f5:src/game/settlement.ts >.play/range24/base.ts
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/range24/inspect.mjs .play/range24/probe.mjs base ${pair%:*} ${pair#*:} || exit 1;done) > .play/range24/gatebase.log
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/range24/inspect.mjs .play/range24/probe.mjs current ${pair%:*} ${pair#*:} || exit 1;done) > .play/range24/gateafter.log
node .play/range24/integrated.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{food-task-range,assignment-candidates,assignment-food-query,assignment-range,assignment-scans,workboard-cache,workboard-district,workboard-refresh-invariants,workboard-task-invalidation,work-allocation,rival-material-needs}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/range24/original.mjs --test --test-concurrency=1 scripts/{rival-material-needs,workboard-refresh-invariants}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=range24 HW_LOCAL_STATIC=.play/range24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/range24/static/local-play.html .play/range24/static/index.html && node scripts/bundle-smoke.mjs .play/range24
node .play/range24/measure.mjs integrated
```
