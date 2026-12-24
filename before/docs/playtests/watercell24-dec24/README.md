# Dec 24 · Fishing bank water queries

Source only. The [Declare war release](../declare24-dec24/README.md) stays on 8126. The test base is 2d184bb. The incoming change through 65b4961 updated only docs/NOW.md.

## What was expensive

In the [last 48 seconds of the generated map 42 trace](trace.log), fishing bank searches triggered 2,117,213 surface evaluations in populated water cells. Of these, 2,061,586 repeated the exact x and z from one of the last 128 visits to that cell. Most were previews of jobs. Moving feet, including route clearance checks, sample many different points.

Every society now uses the existing bounded cache of exact raw water surfaces for the fixed fishing offsets in V17 water worlds. Weather, sea tide and base level are applied on every probe. The existing cache tracks water bodies, falls, size and index replacement. Workers still check the live ground, distance, access and path. The rule for keeping a bank while walking is unchanged. Legacy water and fractional footsteps still use the direct call.

## Measurements

- [Before](trace.log) and [after](after.log) on map 42, a generated ten-town game with 1,000 residents, Auto enabled and 16× selected. Over 192 simulated seconds bank surface evaluations in populated cells fell from 3,652,286 to 122,149. Triangle candidates fell from 385,015,762 to 10,484,091, down 97.28%. Other lookups evaluated the same 127,241,958 candidates. These counts include dry samples within populated cells. Cache hits and empty cells require no triangle tests.
- [Comparison](compare.log) against [the prior three-map results](../search24-dec24/after.log) matched all 255,413 assignments, deliveries, losses, random states and complete save digests. Strict reloads ended at 986, 996 and 999 people. This change does not solve hunger.
- [Isolated bank benchmark](bench.log) on 215 captured positions on map 42, repeated 20 times per measurement. With one warm-up and five timed samples per run, baseline medians were 294.53 and 312.10 ms. Updated medians were 108.40 and 109.38 ms. Same checksum in all four processes.
- [Chrome](browser.log) at 1280×720 with SwiftShader, six seconds of warm-up and 15.04 measured seconds, ran at **6.12 FPS and 3.26×** actual speed at 16× requested. Frame p95 was 258.9 ms and worst was 670.8 ms. The [prior run](../search24-dec24/README.md) was 6.27 FPS and 3.34×. No demonstrated overall speed gain. The browser sample ended before the heaviest repeat period. No browser or simulation errors. [Screenshot](candidate.jpg).
- [62 tests](tests.log) passed including six full physical bank returns, 2,500 bank comparisons, changes to tide, falls, weather and moving sites, legacy raster edits and walking probes. [Type check and focused lint](type.log) and [six bundle checks](build.log) passed.

## Player impact and next step

On in ordinary games with indexed water. Auto remains off at the start. No new behavior, materials, appearance, controls, overlap or save fields. A fisher still chooses the same reachable bank and carries the catch home. All runs used generated fixtures. No owner session or private save was opened.

[The 07:05 roadmap](../../NOW.md) prioritizes the seven villages lost to hunger. Coordinate with the study owner on an unclaimed generated replay before changing labor rules. For V04, compare 96–192 seconds in Chrome against the same window on the original build, then profile work allocation and navigation there.

## Reproduction

Use Node 22. Copy the .mjs.txt files here to .play/watercell24 with the .txt extension removed. Use [the fish24 inputs](../fish24-dec24/README.md) including baseline42-all.json and copy [the prior result](../search24-dec24/after.log) to .play/search24/after.log. Take the original trace on the baseline checkout before running the updated replays. The observer counts exact points and periodically samples call stacks. Wall times from instrumented replays are unsuitable for comparisons.

```sh
# On the 2d184bb baseline
git show 2d184bb:src/game/fishing.ts > .play/watercell24/base.ts
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/watercell24/hook.mjs .play/watercell24/probe.mjs base 42 360 > .play/watercell24/trace.log
# On the candidate with the same generated inputs and trace
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/watercell24/hook.mjs .play/watercell24/probe.mjs current ${pair%:*} ${pair#*:} || break;done) > .play/watercell24/after.log
node .play/watercell24/compare.mjs
for ver in base current current base;do echo "$ver"; if [[ "$ver" = base ]];then BANK_VARIANT=base node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/watercell24/variant.mjs .play/watercell24/bench.mjs 42;else node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/watercell24/variant.mjs .play/watercell24/bench.mjs 42;fi || exit 1;done
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{water-cell-probes,walking-water,exact-water-memo,water-index-value,v17-water-invalidation,indexed-local-water,legacy-water-index,local-water-physics,tides,short-stream-water,river-surface-alignment,water-bank-obstruction,water-navigation-fixed-budget,water-navigation-preparation,water-navigation-shoals,fish-detour,integrated-bank-fishing,v19-current-bank-fishing}.test.mjs
npm run typecheck && ./node_modules/.bin/eslint src/game/fishing.ts scripts/water-cell-probes.test.mjs
test ! -e .play/watercell24/static && HW_LOCAL_RELEASE=watercell24 HW_LOCAL_STATIC=.play/watercell24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/watercell24/static/local-play.html .play/watercell24/static/index.html && node scripts/bundle-smoke.mjs .play/watercell24
node .play/watercell24/measure.mjs candidate
```
