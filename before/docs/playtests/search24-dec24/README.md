# Dec 24 · Exploration retries and search party limits

Source change only. [Port 8126](../declare24-dec24/README.md) runs the Declare war release e0ade2a. The three-map measurements were made against b2c2135 before that release. The work assignment source still matched byte for byte when the patch was integrated.

## Why the search repeats

Across three generated worlds, exploration called the work board 173,076 times. The existing retry timer allowed 76,862 of those calls to reach a new assessment. In 3,466 cases a worker found a task. Another 73,396 reviews continued toward the same destination, including 48,069 repeats within 1.5 simulated seconds of the previous recorded review of that worker and destination. A repeat does not imply that food, danger or other assignments were unchanged. The retry interval remains intact so workers can respond when a job opens.

When a job reaches the danger check the game already looks at the whole population. That same pass can count adult workers and people searching for food, herds, timber and stone. Of 102,745 party decisions, 101,543 reused the current worker's danger scan. The remaining 1,202 used a dedicated count. The alternative search for building materials reuses the same counts. All counts expire at the end of that one decision.

## Three 1,000-person replays

Population entries visited for danger, party limits and alternative material searches, including all passes. [Before](before.log) and [after](after.log) use ten towns per map, empty stores, ordinary Auto and 16× requested.

| Seed | Simulated interval | Before | After | Reduction |
| --- | --- | ---: | ---: | ---: |
| 42 | First 96 s | 52,205,275 | 27,347,335 | 47.62% |
| 42 | Next 96 s | 92,889,903 | 47,732,380 | 48.61% |
| 7 | First 96 s | 47,683,043 | 24,902,528 | 47.77% |
| -1173128550 | First 96 s | 31,330,162 | 19,451,229 | 37.92% |
| **Total** | | **224,108,383** | **119,433,472** | **46.71%** |

[The comparison](verified.log) matched the histories of 255,413 assignment calls across all teams, including target coordinates, search jobs, reasons and next retry times. Counts, deliveries, losses, random states and full save digests matched too. Strict saves reloaded with 986, 996 and 999 residents. The losses still need attention.

All 102,745 primary party decisions here were for food. Separate [focused tests](integrated.log) cover hunters, ongoing timber and stone searches, changes to orders between assignments, and fallback priority. The 46.71% figure describes visits to population entries in these loops only.

## What still slows down a crowded village

[Chrome at 1280×720](candidate.jpg) on map 42 averaged 6.27 FPS and 3.34× actual simulation speed with 16× selected over 14.992 seconds after warmup. Mean frame time was 159.5 ms, p95 285.3 ms and worst 671.7 ms. The [previous sample](../prey24-dec24/README.md) reached 6.30 FPS and 3.36×. There is no measurable speed gain here. No new controls or overlaps were introduced.

[Sampling the simulation](cost.log) from 96 to 192 seconds on map 42 gave 16,166 samples with the same final save digest. Assignment appeared on 6,504 stacks. Counting residents took 1,209 direct samples, waterInCell 1,074, navigation search 858 and foes 809. Next, measure repeated local water queries during fishing bank and path decisions. Retest against changing water surfaces and moving positions before sharing any answer between queries.

[Build and six bundle checks](build.log) and [focused tests](final.log) passed on the candidate. After the war release, the [type check](integrated-type.log) and [102 tests](integrated.log) passed again. The optional personal checkpoint test stayed disabled in both runs.

## Design and tests

Work assignment still follows known sites, real supplies and danger for every society. Only the player's search parties use the one-third food limit and two-person material limits. An ongoing timber search counts its own cutter. Food, hunting, stone and fallback decisions exclude the current worker. No new appearance, goods, controls or save fields. Plain games use the change automatically and Auto starts off. A searcher keeps walking toward the same destination until a suitable task becomes available.

The [first run](tests.log) found two existing fixture mismatches. On b2c2135 the [crop test](original.log) assumed a village began without seeds and the [famine test](original-fam.log) expected losses alone to trigger collapse. The delivery case now starts empty and checks the carrier, the failed premature trial, the exact receipt, payment and legacy save durations. The famine cases compare hunger 44 and 45 with the same losses and check that disabling collapse leaves the separate hunger emergency intact. The production rules for these systems are unchanged.

## Reproduction

Use Node 22 and the [generated fixtures](../fire24-dec24/README.md) in .play/fish24. Copy the provided scripts into .play/search24 without the .txt suffix. Run the replays for outcomes and work counts only, as their timings include other checks. The browser and native CPU sampler ran separately. No personal saves, live campaign or Lab checkpoint were opened.

```sh
git show b2c2135:src/game/settlement.ts > .play/search24/base.ts
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/search24/inspect.mjs .play/search24/probe.mjs base ${pair%:*} ${pair#*:} || exit 1;done) > .play/search24/before.log
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/search24/inspect.mjs .play/search24/probe.mjs current ${pair%:*} ${pair#*:} || exit 1;done) > .play/search24/after.log
node .play/search24/compare.mjs
unset HEARTHWILD_ORIGINAL53
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{food-task-range,assignment-candidates,assignment-food-query,assignment-range,assignment-scans,workboard-cache,workboard-district,workboard-task-invalidation,work-allocation,water-workboard,explore-target-cache,daylight-food,carrier-recovery,food-search-arrival,automatic-food-search-native,fam5-safeguards,hen-trip-commitment}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=search24 HW_LOCAL_STATIC=.play/search24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/search24/static/local-play.html .play/search24/static/index.html && node scripts/bundle-smoke.mjs .play/search24
node .play/search24/measure.mjs candidate
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/search24/cost.mjs
```
