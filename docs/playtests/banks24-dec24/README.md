# Dec 24 · Local timber and river detours

Automatic cutters prefer a nearby walk when two trees offer comparable work. A distant walk remains available if it leads to the only usable timber or a higher priority tree. This is a source change after [release 88578ef](../ship885-dec24/README.md).

## Method

A single bounded search expands from the worker on the current walk grid, only for local trees that could win. The search uses cardinal steps and allows the extra distance of replacing legal diagonals with two steps plus rounding. It compares against the existing route limits of twice straight distance or 50 m extra, whichever is larger. The board retains the best detour for fallback. Step checks, food and construction priorities, marked trees, locked jobs, carriers, reservations and district boundaries retain their own rules. Legacy worlds skip the estimate. Both player and rival workers use the same rule. No saved fields, controls, costs or Auto defaults changed.

## Matched simulation

Ten generated towns, 1,000 residents, starting food removed, Auto on, 16× requested. After 12 warm-up steps the tracer measures 48 then 120 more steps at 1/30 s. Delivery totals run from the start. Results at 96.53 game seconds follow.

| Measure | [88578ef](current.log) | [Local timber](final.log) |
|---|---:|---:|
| All fresh searches | 3,889 | 3,682 |
| Tree searches | 765 | 617 |
| Unsuccessful tree searches | 185 | 167 |
| Worker/tree pairs with routes of 200+ cells | 31 | 24 |
| Worker/tree pairs showing a pickup | 100 | 104 |
| Wood delivered | 8,126 | 8,181 |
| Food delivered | 1,057.72 | 897.81 |
| Food consumed | 1,273.66 | 1,201.76 |
| Residents after strict reload | 998 | 999 |

At 32.53 seconds deliveries lagged for both wood (80 to 61) and food (282.41 to 279.41). At 96.53 seconds the baseline recorded two hunger deaths, the change one wildlife death. Both ran out of food. Outcomes diverged and one seeded run cannot establish balance. Pickups count carry increases on jobs seen by the tracer. No long timber pair showed one. Matched elapsed times were 22.24 and 22.04 seconds, too close to claim an overall win. **V04 remains open.** Next trace fishing approaches, meals and deliveries across seeds before considering release. Fishing had 129 unsuccessful searches against 87 previously.

- [30/31 focused checks](tests.log), including [player and rival choices](../../../scripts/timber-detour.test.mjs). The same [existing assertion](previous.log) expected 1,205 timber and found 1,165 on the original board. [Transaction trace](ledger.log) shows automatic housing spent 40 before the worker delivered all five logs. The tree remained at 100. No test or cargo rule was relaxed.
- [TypeScript and focused lint](type.log) and [six production bundle checks](build.log) passed, with a bundle size warning. [Disposable Chrome](browser.log) at 1280×720 ran at 8.82 FPS and 4.70× with 16× requested. It ended with 997 people at 111.83 game seconds without page or simulation errors.

![Ten generated towns in a disposable session](after.jpg)

## Repeat

Use Node 22.15 and a fresh .play/banks24 directory. Generate the fixture at 07bca49 with the included large.mjs, then use that same synthetic early.json for both runs. Its SHA-256 was 817fd1d1068fb69242072b4f332e7df0b6cc29fa7176f0ac735f93fb174c40f0. The preparation script copies the harness and extracts the baseline modules. The old hook substitutes only settlement.ts. Run the commands individually as the comparison tests include the known failure.

```sh
python3 docs/playtests/banks24-dec24/prepare.py.txt
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/banks24/old.mjs --import ./.play/banks24/inspect.mjs .play/banks24/sites.mjs current
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/banks24/inspect.mjs .play/banks24/sites.mjs final
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{timber-detour,tree-approach,tree-designation,work-allocation,assignment-candidates,workboard-district,wood-anchor,rival-material-needs,rival-range-context,food-guard-starvation}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/banks24/old.mjs --test scripts/rival-material-needs.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/banks24/ledger.mjs
npm run typecheck && ./node_modules/.bin/eslint --quiet src/game/timberDetour.ts scripts/timber-detour.test.mjs
HW_LOCAL_RELEASE=banks24 HW_LOCAL_STATIC=.play/banks24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/banks24/static/local-play.html .play/banks24/static/index.html && node scripts/bundle-smoke.mjs .play/banks24
node .play/banks24/measure.mjs after
```
