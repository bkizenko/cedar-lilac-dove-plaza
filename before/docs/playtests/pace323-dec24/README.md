# Dec 24 · Walking on worn routes

**Source only.** Residents use the same paths and speeds. When one path changes, the game now reuses the shape of unchanged routes to update walking speeds. The live build on 8126 remains c2aa763. The owner's game, saves and Lab were untouched.

## What changed

The [original profile](profile.log) attributed 160 of 345 travel speed samples to rebuilding the ground under worn paths. Earthworks accounted for 11. The simulation now keeps each route's grid cells while its points and world size match. It checks actual coordinates so edits to an existing point array are visible. Wear, paving and rail priority are still recomputed. Only the non-meandering walking line is reused. Visible path shapes and all persisted data are unchanged.

- [Isolated timing](paint.log) used the generated village's 192 routes, 83 above the visibility threshold. Each block changed one trip count per rebuild and one coordinate every second rebuild. Across 12 blocks per version the median for 200 rebuilds fell from **113.31 to 6.31 ms**. The pace and wear totals matched. [Follow-up profile](post.log) found 26 of 275 travel speed samples in that rebuild.
- The full [original](original.log) and [changed](changed.log) runs took 10.55 and 11.17 seconds. This pair shows no overall speedup. The 240-step traces of orders, positions, route status, queues and budgets matched byte for byte. Both 1,883,799-byte snapshots matched, passed strict validation and reloaded with 323 residents.
- [45/45 tests](tests.log) passed including road construction, rails, weather, wayside stops and the new comparison with the previous per-cell calculation. Tests cover crossing routes, repeated points, removing a route, fading, world size and in-place coordinate changes. [Typecheck, production build, five bundle checks and lint](build.log) passed with a chunk size warning.
- [Disposable Chrome](browser.log) with SwiftShader ran a separate 1280×720 trial at requested 16× with Auto enabled. Six seconds of warm-up and 15 measured. **10.18 FPS and 5.43× actual speed**, 152.2 ms p95, all 323 still present and no runtime errors. This is a generated three-town stress test with its clock advanced to year 52 and food removed.

![Clock and active village at requested 16×](after1.jpg)

Every society uses this calculation in normal new and restored worlds. No new goals, controls, visual changes, save fields or defaults. The speed hint clears the alert and time row. No owner acceptance change. V04 remains open. Next investigate water lookups, which accounted for 263 of 495 original canStep samples. Preserve exact coordinates, tides and bank changes.

## Reproduce

Use a disposable checkout with Node 22. Copy the attached mjs.txt files to .play/pace323 without the .txt suffix. Run the [fixture generator](../update-map-dec24/large.mjs.txt) under .play/trade-dec24. All browser checks use an isolated temporary origin.

```sh
git show 600e23408aaf6c6327c5ac770b47dd492143786d:src/game/routeWear.ts > .play/pace323/routeWear.ts
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/pace323/frozen.mjs .play/pace323/profile.mjs before
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/pace323/profile.mjs after
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/pace323/frozen.mjs .play/pace323/bench.mjs original
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/pace323/bench.mjs changed
cmp .play/pace323/{original,changed}.trace
cmp .play/pace323/{original,changed}.json
set -e
for label in before1 after1 after2 before2; do
 opts=()
 if [[ $label == before* ]]; then opts=(--import ./.play/pace323/frozen.mjs); fi
 node --experimental-strip-types --import ./scripts/game-loader.mjs "${opts[@]}" .play/pace323/paint.mjs "$label"
done
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{route-surface-cells,routes-waystations,forces-pace,late2-rail,forces-mud-sail,road-and-shipwright,trail-ribbons}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=pace323 HW_LOCAL_STATIC=.play/pace323/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/pace323/static/local-play.html .play/pace323/static/index.html && node scripts/bundle-smoke.mjs .play/pace323 && ./node_modules/.bin/eslint src/game/routeWear.ts scripts/route-surface-cells.test.mjs
node .play/pace323/measure.mjs after1
```
