# Dec 24 · Water trips and job selection at 323 residents

**Source only.** Carriers still walk to a bank and bring back the same water. Sending, pausing or unloading them no longer makes the next worker rebuild unchanged tree and navigation data. Port 8126 remains on c2aa763. No interaction with the owner's game, saves or Lab.

## What took time

On the [generated three-town world](../update-map-dec24/large.mjs.txt) with 323 home residents, the clock set to year 52, food removed, Auto work on and 16× requested, [9,388 explorer checks on cooldown](count.log) took 11 ms total. The 7,538 checks due for real assignments took 1,386 ms. Changing the retry interval would change play and miss the main cost. Of 136 full work board resets, 72 came from water deliveries and 14 from dispatch.

- [Same 240 steps on both revisions](pair.log) including 35 warm-up steps. Full resets fell to **50**. All 274 job rebuilds still ran. The traces of every unit's identity, order, job, node, destination, position, carried amount and next job check matched byte for byte. Final saves also matched and passed strict write and reload with 323 residents. Moving targets, territory claims and occupied jobs are checked afresh. Real building changes still replace obstruction data.
- [Isolated comparison](refresh.log) with 2,276 trees and eight alternating pairs of 50 refreshes. Median cost of refreshing jobs and checking connectivity after a water event fell from **4.04 to 3.30 ms**. Job lists, timber eligibility, priorities, slots and navigation labels matched for every pair.
- [Chrome at 1280×720](browser.log) used fresh disposable profiles, six seconds of warm-up and 15 seconds measured with SwiftShader. Before runs gave 8.60 and 13.81 FPS at 4.59× and 7.36×. Changed runs gave 9.42 and 9.73 FPS at 5.03× and 5.19×. All four ended with 323 and zero page or simulation errors. Variation exceeds the isolated saving. **No demonstrated overall speedup.** V04 remains open.

![Generated settlement running at requested 16×](after1.jpg)

## Checks and reproduction

[Final suite](final.log) passed 46 checks covering dispatch, blocked banks, normal and interrupted delivery, construction, searches and assignment. The private checkpoint case stays skipped. The [first run](tests.log) and [unchanged base](control.log) both exposed a timber test reading an empty list after trees moved into a separate array. It now reads included trees, requires multiple candidates and keeps the original priority and slot assertions. [Focused rerun](wood.log). [TypeScript, production build and five bundle checks](build.log) passed with large chunk and plugin warnings. Lint had 26 warnings, zero errors.

Use Node 22 in a disposable checkout. Generate the fixture using the linked script in a fresh .play/trade-dec24 folder. Copy the attached mjs.txt scripts to .play/explore323 without the .txt suffix and save sim.ts, settlement.ts and survivalNeeds.ts from 9d8a374 under that folder for the frozen loader. For the browser use disposable static builds and point the release path in measure.mjs to the base.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=3 scripts/{water-workboard,water-bank-obstruction,survival-needs,workboard-cache,workboard-task-invalidation,assignment-candidates,assignment-food-query,assignment-range,automatic-food-search-native,water-commands,water-vessel-identity,wood-anchor,raw-meat-limits}.test.mjs
runner=(node --experimental-strip-types --import ./scripts/game-loader.mjs)
dir=.play/explore323
"${runner[@]}" --import "./$dir/frozen.mjs" "$dir/count.mjs"
"${runner[@]}" "$dir/count.mjs"
"${runner[@]}" "$dir/refresh.mjs"
"${runner[@]}" "$dir/bench.mjs" changed
"${runner[@]}" --import "./$dir/frozen.mjs" "$dir/bench.mjs" base
cmp "$dir/base.trace" "$dir/changed.trace" && cmp "$dir/base.json" "$dir/changed.json"
node "$dir/measure.mjs" before1 after1 after2 before2
```

## Design and next work

Applies to all societies with drinking water trips, including ordinary New games. Auto remains optional. No new behavior, controls, art, materials or save fields. The speed tooltip still covers the top bar at 1280×720. No owner review or acceptance count change. Next isolate path search and local walking checks during the 47,268 steering calls. Compare actual routes and per-step orders before considering a change. Follow with the Pause and 16× tooltip overlap.
