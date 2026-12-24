# Dec 24 · Checking ingredients before ranking cooks

When a recipe was short of fish or meat, every cook received the same rejection. In the second 96 seconds of map 42, the scheduler ran 7,853 full checks. Of those, 6,232 rejected a batch for lack of fish and 1,602 for lack of raw meat. There were only 19 successful starts.

A kitchen comparing multiple adults now checks actual ingredients at that site before sorting workers. The test uses the same input rules as paid production. That includes the workplace's own supplies, food scaled to the real pantry total, clean grain and malt freshness. The original order of recipes, workplaces and workers is unchanged. A single candidate still goes straight to the usual check. No availability result is retained between sites or admissions. Every start checks again before it can spend goods.

## Measured work

[Before](before.log) and [after](after.log) use ordinary Auto, empty stores and ten towns of 1,000 residents total per map. Requested speed 16×. One run per map and version, each sampled every 90 steps at 1/30 second. Map 42 runs for 360 steps, the others for 180.

| Map and interval | Full checks before → after | Worker entries before → after |
| --- | ---: | ---: |
| 42, first 96 s | 1,249 → 36 | 2,083 → 870 |
| 42, next 96 s | 7,853 → 30 | 13,601 → 5,778 |
| 7, first 96 s | 1,284 → 42 | 2,524 → 1,282 |
| -1173128550, first 96 s | 7 → 7 | 7 → 7 |
| Total | 10,393 → 115 | 18,215 → 7,937 |

[Comparison](comparison.log) checks all recorded starts, stock changes, losses, trip counts, random states, reloads and full encoded save digests. It also compares the counts of reviews, delivery reviews and production actor searches. No differences. All snapshots passed strict write validation. The counts in the table cover calls to the full production check from the meal worker loop. They exclude the new ingredient-only checks. The worker column counts entries passed to sorting, including single workers. Repeated appearances count separately. The diagnostic runs overlapped, so raw elapsed times do not measure overall speedup.

## Remaining cost

A separate [sampling profile](cost.log) ran on map 42 between 96.53 and 192.53 seconds on fcb1e78. Work assignment appeared in 8,860 of 23,874 samples (37%). Within that work, scanning the task list appeared in 5,173 samples (22% of all samples). Meal review appeared in 235 samples (1%). The profile includes instrumentation and nested costs overlap. **Next** measure how many candidates the task list rejects for distance and how often it reevaluates stationary resources versus moving animals. Keep task order, live movement and cornerstone access exact.

[Focused checks](tests.log) passed 56 of 56. The new regressions cover 23 versus 24 fish for a large batch, a pantry with less physical food than listed and a workplace with supplies unavailable at a neighbouring fire. [Typecheck and six bundle checks](build.log) passed. [Disposable Chrome](browser.log) measured 7.29 FPS and 3.89× actual speed with 16× selected over 15 seconds. The 95th percentile frame was 225.7 ms and the longest was 319.3 ms. The V04 performance goal remains open.

**Design check.** Production uses the same ingredient requirements for every society, including rivals. The early check runs in the player settlement meal scheduler. It uses the existing goal of feeding the village from real stores. No change to starting Auto, which is off in a plain new game. No change to materials, appearance, controls, priorities, or saves. Boris should see the same cooks and meals. The [1280×720 view](after.jpg) shows no overlap between the guide, raid count, horn alert and docks. Source only. The live build, village and Lab were untouched.

## Repeat

Use Node 22 and the three [generated maps](../fire24-dec24/README.md). The loader substitutes only the two named source files for the original run. It adds observation hooks to both versions.

```sh
mkdir -p .play/review24
for name in inspect probe cost compare measure;do cp docs/playtests/review24-dec24/$name.mjs.txt .play/review24/$name.mjs;done
for name in cerealProcessing production;do git show fcb1e78:src/game/$name.ts >.play/review24/$name.ts;done
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/review24/inspect.mjs .play/review24/probe.mjs base ${pair%:*} ${pair#*:} || exit 1;done) >.play/review24/before.log 2>&1
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/review24/inspect.mjs .play/review24/probe.mjs current ${pair%:*} ${pair#*:} || exit 1;done) >.play/review24/after.log 2>&1
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/review24/inspect.mjs .play/review24/cost.mjs base >.play/review24/cost.log 2>&1
node .play/review24/compare.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{local-auto-kitchen,production-carrier-unload,building-stores,brewing-production,production-no-cache,production-delivery,meal-residue-fuel,fam9-hearth-hold,urgent-parallel-meals,council-kitchen,production-slot-snapshot,auto-hut-cost}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=review24 HW_LOCAL_STATIC=.play/review24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/review24/static/local-play.html .play/review24/static/index.html && node scripts/bundle-smoke.mjs .play/review24
node .play/review24/measure.mjs after
```
