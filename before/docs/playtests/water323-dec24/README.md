# Dec 24 · Walking at the water’s edge

**Source only.** Walkers use the same shorelines and crossings. The game now checks the exact water level directly within the cell it already found. Repeated terrain queries keep their shared cache without thousands of one-off footstep coordinates displacing those entries. Weather, inland water and the sea tide are applied on each read.

## Evidence

- [Captured](base.log) 627,732 attempted step coordinates over 205 steps following 35 warm-ups in the [generated 323-person world](../update-map-dec24/large.mjs.txt), seed 1729, Auto on and 16× requested. The fixture has three towns, a clock moved to year 52 and no food at the start.
- [Replay](compare.log) used the same decoded world for each set of queries at its starting water levels. Every returned level matched the original byte for byte. Two runs per version in original, changed, changed, original order, with five timed passes each. The median fell from 194.21 to 179.97 ms per pass, **7.3% less**. Cache reports include initialization. The walking test separately verifies 20,000 fractional probes leave cache counters unchanged.
- The [original](base.log) and [changed](final.log) simulations took 12.26 and 11.75 seconds. The 240-step traces of orders, positions, waypoints, queues and budgets had identical hashes. Both 1,883,799-byte saves matched exactly and passed strict validation and reload. A single pair does not establish an overall gain.
- [50/50 passed](tests.log), including tide, bank, waterfall and descriptor replacement, legacy rasters, navigation and exact-coordinate checks. [Typecheck, production build and five bundle checks passed](build.log). Chunk size warning and 22 lint warnings, zero errors.
- [Disposable Chrome](browser.log), SwiftShader, 1280×720 with six seconds of warm-up and 15 measured. **11.57 FPS, 6.17× actual speed**, 138.7 ms p95. All 323 home residents present at the end. No page or simulation errors. V04 remains open.

![Generated village running with 16× selected](after1.jpg)

Every society uses the shared query in new and restored V17 worlds. Legacy water behavior, Auto-off default and save format are unchanged. No new behavior, controls or visual design. The speed hint remains clear of the stock and time rows. No owner acceptance change. Port 8126 stays on c2aa763. The owner's browser, village and Lab were untouched. Next profile the repeated population and danger checks during worker assignment. Keep same-step death, target and diplomacy changes visible.

## Reproduction

In a disposable Node 22 checkout, generate the linked fixture under .play/trade-dec24. Copy the attached mjs.txt files to .play/water323 without the .txt suffix.

```sh
for name in sim localWater exactWaterMemo indexedLocalWater; do
 git show "d72aff5a75508e0469c6097bce99dd540a4d9a07:src/game/$name.ts" > ".play/water323/$name.ts"
done
sed '/^  canStep(u: Unit, x: number, z: number) {/a\
    globalThis.recordStep?.(x,z);
' .play/water323/sim.ts > .play/water323/sample.ts
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/water323/collect.mjs .play/water323/record.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/water323/frozen.mjs .play/water323/bench.mjs original
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/water323/bench.mjs final
cmp .play/water323/{original,final}.trace
cmp .play/water323/{original,final}.json
set -e
for label in old1 new1 new2 old2; do
 opts=()
 if [[ $label == old* ]]; then opts=(--import ./.play/water323/frozen.mjs); fi
 node --experimental-strip-types --import ./scripts/game-loader.mjs "${opts[@]}" .play/water323/walk.mjs "$label"
done
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{walking-water,exact-water-memo,water-index-value,v17-water-invalidation,indexed-local-water,legacy-water-index,local-water-physics,tides,short-stream-water,river-surface-alignment,water-bank-obstruction,water-navigation-fixed-budget,water-navigation-preparation,water-navigation-shoals}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=water323 HW_LOCAL_STATIC=.play/water323/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/water323/static/local-play.html .play/water323/static/index.html && node scripts/bundle-smoke.mjs .play/water323 && ./node_modules/.bin/eslint src/game/sim.ts src/game/localWater.ts src/game/indexedLocalWater.ts scripts/walking-water.test.mjs
node .play/water323/measure.mjs after1
```
