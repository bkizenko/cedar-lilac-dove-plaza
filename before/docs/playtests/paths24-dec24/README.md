# Dec 24 · Walking routes in ten towns

When a route already reaches a cell as cheaply as a flat step could, the search skips checking its slope. All current slope costs are at least the flat cost. The first route keeps ties. No change to movement, budgets, priorities, stored routes or saves.

## What took time

The three generated stress scenarios start with 1,000 people, empty food stores and Auto on. Each ran 180 steps at 1/30 second, 16× requested. The [profile](profile.log) covers shared A* requests after 12 warm-up steps. Flow field hits are separate. A search that returns no path may have used its budget and succeeded on a later retry.

| Seed | Requests | Cache hits | Searches returning no path | Time in those searches | All search time |
| --- | ---: | ---: | ---: | ---: | ---: |
| -1173128550 | 3,837 | 155 | 356 | 960 ms | 2,119 ms |
| 7 | 5,170 | 209 | 855 | 1,028 ms | 2,938 ms |
| 42 | 4,488 | 168 | 1,059 | 2,753 ms | 3,644 ms |

The cache handled 3.9% of requests. There were 24–31 different navigation revisions per map. Keeping old routes across those changes risks sending residents through new buildings. The chosen check works within each search, with no additional cache.

[Before](base.log) and [after](changed.log) matched on all [13,495 requests](compare.log), including a digest of each map's ordered paths, failures, retries, deliveries, consumption, losses, reload population and random state. The digest covers paths and requests. The other measures are compared separately. The updated runs overlapped with other checks, so their total times are unsuitable for comparison.

[Isolated replay](speed.log) matched 794 recorded requests and averaged 832.75 → 821.25 ms over eight alternating pairs, faster in seven. The result is small. Another 97,950 direct comparisons matched. [45 of 46 checks](tests.log) passed. The granary floor height failure also [reproduced on the old module](control.log). [Lint, typecheck, build and bundle smoke](build.log) passed.

[Disposable Chrome](browser.log) at 1280×720 measured 4.62× simulation speed with 16× requested, 8.67 FPS and 161 ms p95 over 15 seconds. Population ended at 993, food at zero. No page or simulation errors. This is a stressed village with deliberately insufficient housing. V04 and survival remain open.

![Ten towns at requested 16× speed](after.jpg)

## Design and next work

Every society uses the same search in ordinary games. People still walk to their jobs on the same routes. No new behavior, art, control or saved field. The existing First steps panel covers part of the mobilization count. First trace which seed 42 searches need both slope and unweighted retries and which eventually deliver. Then check the mobilization count with the tutorial open. Source only, no release or owner data.

## Repeat

Use a disposable checkout with Node 22, Python 3, Chrome and Playwright. Reuse the generated fixtures and replay corpus from the earlier reports if available. The generation commands below are for a fresh checkout. Current world generation may vary from earlier snapshots.

```sh
python3 docs/playtests/fish24-dec24/prepare.py.txt
for map in -1173128550 7 42; do node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fish24/large.mjs $map || break; done
python3 docs/playtests/trails24-dec24/prepare.py.txt
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/trails24/large.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/trails24/inspect.mjs .play/trails24/record.mjs
python3 docs/playtests/paths24-dec24/prepare.py.txt
(export BASE=1; for map in -1173128550 7 42; do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/paths24/inspect.mjs .play/paths24/profile.mjs base $map || exit 1; done) >.play/paths24/base.log
(for map in -1173128550 7 42; do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/paths24/inspect.mjs .play/paths24/profile.mjs changed $map || exit 1; done) >.play/paths24/changed.log
node .play/paths24/report.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/paths24/check.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/paths24/replay.mjs updated 8 >.play/paths24/speed.log
node .play/paths24/compare.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{navigation-step-bound,navigation-open,navigation-resume,navigation-scratch,navigation-neighbor-labels,simulation-route-abstraction,flow-field-resume,flow-field-memo,flow-field-demand,flow-fields,steer-target-bounds,farm-terrain-walking}.test.mjs
BASE=1 node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/paths24/inspect.mjs --test --test-name-pattern='foundations:' scripts/farm-terrain-walking.test.mjs
./node_modules/.bin/eslint --quiet src/game/navigation.ts scripts/navigation-step-bound.test.mjs && npm run typecheck && HW_LOCAL_RELEASE=paths24 HW_LOCAL_STATIC=.play/paths24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/paths24/static/local-play.html .play/paths24/static/index.html && node scripts/bundle-smoke.mjs .play/paths24
node .play/paths24/measure.mjs after
```
