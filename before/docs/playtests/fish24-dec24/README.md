# Dec 24 · Fishing and meals in three crowded worlds

Fishers keep their existing orders. Bank selection now reuses the 80 fixed offsets, skips points already too far away on one axis and still checks current water, clearance and connectivity. Cutters check for a clear walk on the grid before expanding the bounded search. A blocked step still invokes the original search. No changes to jobs, populations, controls, costs, Auto defaults, saves or live service.

## Three matched runs

Generated ten-town scenarios, 1,000 starting residents each, food stores emptied, Auto enabled, 16× requested, 180 calls to step at 1/30 s. Search tracing began after 12 warm-up steps. [Baseline](baseline.log) and [updated](same.log) matched all 2,107 traced gathering pairs, their start and target coordinates, recorded pickups, search counts, deliveries, consumption, losses, random states and populations after strict reload at 96.53 seconds. [Comparison](compare.log) omits elapsed time. A pickup is an increase in carried goods during a recorded job.

| Map seed | Fishing pairs | Walks of 200+ cells | Food delivered | Ready food received | Ready food produced | Remaining people |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| -1173128550 | 307 | 19 | 897.81 | 62.81 | 0 | 999 |
| 7 | 200 | 18 | 769.42 | 44.42 | 16 | 991 |
| 42 | 215 | 27 | 791.51 | 136.51 | 0 | 997 |

None of the 64 long fishing trips showed a pickup during the window. Food delivery includes raw cargo. The ready-food counter excludes grain and fish and includes production. These columns overlap. All three runs ended with empty food stores.

**Rejected experiment.** A [separate trial](short.log) preferred another eligible local fish site after fishing won if the first bank required a large loop. Food deliveries rose from 2,458.74 to 2,648.62, but production stayed at 16, searches rose from 12,963 to 13,399, and hunger losses rose from two to six. The trial was removed. These short stressed runs do not establish long-term survival.

## Verification

- [Replay](bench.log) of first-map positions on the initial terrain, one warm-up then seven measurements per version. Median for 307 bank queries repeated 40 times fell from 692.92 to 650.83 ms. For 196 tree queries repeated four times, 22.75 to 12.94 ms. Checksums matched. Total measured simulation time across three maps was 74.62 s before and 76.85 s after. **No overall speedup established.**
- [27/29 checks](checks.log) included 2,500 comparisons with exhaustive bank selection, live changes to water and navigation, and 26,340 grid checks against an independent flood. The slope test now seeds worker generation after an intermittent failure, keeping its assertions. The [original modules](previous.log) reproduce both outstanding failures. An exploration boat had an undefined foraged record and a V16 coastal worker retained three fish on recall. All four V19 bank cases passed. Next trace the V16 return from recall to the store before changing delivery logic.
- [TypeScript and focused lint](verify.log), [build and six bundle checks](build.log) passed with a bundle size warning. [Isolated Chrome](browser.log), 1280×720 with SwiftShader, ran at 8.25 FPS, 190.2 ms p95 and 4.40× at 16× requested. 995 residents at 104.8 seconds. No page or simulation errors. V04 stays open. 8126 unchanged.

![Generated ten-town test in disposable Chrome](after.jpg)

## Reproduce

Use Node 22.15 and a fresh ignored .play/fish24 folder. The harness copies the scripts and extracts the 4773662 baseline modules. For exact inputs run the included large.mjs at 07bca49 for seed -1173128550 and bd263e7 for 7 and 42, then use the same files on both sides. The first fixture is the previous timber benchmark. The generator refuses to overwrite a snapshot. Run each line independently as two checks have known failures.

```sh
python3 docs/playtests/fish24-dec24/prepare.py.txt
for map in -1173128550 7 42; do node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fish24/large.mjs $map || break; done
for map in -1173128550 7 42; do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fish24/old.mjs --import ./.play/fish24/inspect.mjs .play/fish24/sites.mjs baseline $map || break; done
for map in -1173128550 7 42; do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fish24/inspect.mjs .play/fish24/sites.mjs same $map || break; done
node .play/fish24/compare.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fish24/old.mjs .play/fish24/bench.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fish24/bench.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{fish-detour,timber-detour,assignment-candidates,integrated-bank-fishing,v19-current-bank-fishing,fish-stock-conservation,fishing-rest-recovery,boat-fishing,workboard-district,tree-approach}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fish24/old.mjs --test --test-concurrency=2 scripts/{boat-fishing,integrated-bank-fishing,tree-approach}.test.mjs
npm run typecheck && ./node_modules/.bin/eslint --quiet src/game/timberDetour.ts scripts/{tree-approach,timber-detour,fish-detour}.test.mjs
HW_LOCAL_RELEASE=fish24 HW_LOCAL_STATIC=.play/fish24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/fish24/static/local-play.html .play/fish24/static/index.html && node scripts/bundle-smoke.mjs .play/fish24
node .play/fish24/measure.mjs after
```
