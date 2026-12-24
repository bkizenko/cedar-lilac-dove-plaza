# Dec 24 · Town walls, movement costs and Fight controls

## Installed release

Port 8126 serves [a1d3ad3](https://github.com/bkizenko/cedar-lilac-dove-plaza/commit/a1d3ad30ed2f566830adec35c63ffcc189e816a8) as 2026-12-24T04-16-00-285Z. [Typecheck](type.log), [build and bundle evaluation](wallstage.log), [nine tests](walls.log), [isolated switch](switch.log), [resumed village](updated.jpg) and [health, entry and 54 retained assets](live.log) passed. The wall tests covered both societies, gates, stone facing, towers and two worksites claiming one tree. A disposable Chrome session on 8159 continued a synthetic 323-person save from the previous client, remained open during four polls, then switched on command. Seed, terrain, water, landforms, population, pause and time matched. The simulation advanced after Resume. The prior release remains available. No owner browser, saves or Lab were used.

## Source changes awaiting a later release

The [live Fight panel](panel.png) showed Shield wall and Open order running together. The war notice covered the left rail and [outpost](outpost.png) heading. Both outpost actions were present. [Surrender](surrender.png) and [attack goals](choose.png) fit at 1280 × 720. The map square was visible. A fresh war declaration also covered map controls.

The selection card now leaves a row for the notice. Formation controls have their own layout separate from settings forms. The declaration uses the space between the selected group and the map on laptop screens. [Fight at 1280](panel1280.jpg) and [1024](panel1024.jpg), [outpost at 1280](outpost1280.jpg) and [1024](outpost1024.jpg), [rectangle and Escape checks](latest.log). The hint yields while the declaration is visible. Smaller screens were not evaluated.

The walking budget, waiting priority, path costs, corner rules and all society goals stay intact. A* stores frontier and closed states in one signed array, saving 1,081,600 bytes on a 520 × 520 grid. A single private copy now follows each precise segment instead of copying a full resident every quarter metre. The live resident stays put during the check. These changes apply to all societies in ordinary new and restored games. No new options, resources, visuals for buildings or persisted fields. Auto work remains off by default. Boris should see clearer army controls and the same movement orders. No owner signoff or acceptance count change.

## 265 residents at 16×

The [seeded profile](pre.log) of 7dda698 attributed 7.9% of samples to A* and 4.1% to precise segments including callees. [Capture](record.log) recorded 1,481 route searches over 205 steps after 35 warm-up steps. [Replay and simulation](pairs.log) used separate original / changed / changed / original processes against 7dda698. All 59,968 route cells and 102 failures matched exactly. Eight timed replays per build averaged 813.19 and 761.90 ms, 6.3% less. Four full simulation runs averaged 11.160 and 10.760 seconds per pair, 3.6% less. Each ended with 264 residents, the same random state, the same 1,641,733-byte save and a successful reload.

| Client | Mean frame ms | FPS | Actual speed | p95 ms | Stalls | Simulation ms | Scene ms | Drawing ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [58ea50a](older16.log) | 45.18 | 22.14 | 11.81× | 69.9 | 0 | 32.09 | 6.64 | 2.81 |
| [7dda698](release.log) | 55.49 | 18.02 | 9.61× | 88.0 | 12 | 40.20 | 8.68 | 3.28 |
| [a1d3ad3 first](walls16.log) | 64.58 | 15.48 | 8.26× | 96.2 | 10 | 45.80 | 9.94 | 3.60 |
| [Candidate first](candidate.log) | 67.76 | 14.76 | 7.87× | 108.9 | 18 | 49.28 | 10.01 | 3.54 |
| [Candidate second](candidate2.log) | 70.02 | 14.28 | 7.62× | 112.9 | 21 | 48.90 | 11.81 | 3.81 |
| [a1d3ad3 second](walls2.log) | 71.73 | 13.94 | 7.44× | 112.8 | 23 | 50.56 | 11.61 | 3.87 |

These are isolated Chrome sessions at 1280 × 720 with SwiftShader, six seconds of warm-up and 15 seconds measured. Machine load varies. The candidate included the first layout corrections before the separate declaration adjustment. The releases also differ in economics, combat and town planning. The results do not isolate the effect of walking budgets. **No measured browser speedup.** V04 remains open. Next profile a1d3ad3 by subsystem and investigate repeated grid changes with active walls, without cutting the routes available to workers.

## Tests and reproduction

[19 checks](ui.log) passed, including the three new scratch-state and body tests, council notices and HUD layout. [Final typecheck, build, four bundle checks and scoped lint](buildUI.log) passed. [Broader suite](tests.log) passed 39 of 41. Both failures [reproduced on the original navigation code](baseline.log). A raised store test expects 12.03 m while the current cut-and-fill rule returns 11.03 m. The 120-person crowd reached 75 arrivals using shared paths versus 76 using A*. Both original and candidate built 13 fields against a ceiling of 12. Neither test nor threshold changed. That suite ran alongside other checks and is unsuitable for timing comparisons.

Run in isolated scratch space using Node 22.15.0. For the seeded comparison use the 7dda698 source with only the two movement changes applied. Use the [same synthetic active.json](../fast265-dec24/README.md). The capture hook only records search inputs and outputs. Never use personal saves or point these checks at the play port.

```sh
mkdir -p .play/nav265
cp .play/fast265/active.json .play/nav265/
for f in docs/playtests/routes265-dec24/*.mjs.txt; do
 cp "$f" ".play/nav265/$(basename "$f" .txt)"
done
git show 7dda698:src/game/navigation.ts >.play/nav265/base.ts
git show 7dda698:src/game/routeProgress.ts >.play/nav265/route.ts
sed '/const path=findPath(grid,width,start,goal,budget,slope),cells=/a\
 if(globalThis.capture)globalThis.capture(revision,grid,width,start,goal,budget,slope,path);
' .play/nav265/base.ts >.play/nav265/capture.ts
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/nav265/frozen.mjs .play/nav265/profile.mjs pre
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/nav265/collect.mjs .play/nav265/record.mjs
set -e
for arm in before1 after1 after2 before2; do
 if [[ "$arm" == before* ]]; then
  node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/nav265/frozen.mjs .play/nav265/replay.mjs "$arm"
 else
  node --experimental-strip-types --import ./scripts/game-loader.mjs .play/nav265/replay.mjs "$arm"
 fi
done
set -e
for arm in before1 after1 after2 before2; do
 if [[ "$arm" == before* ]]; then
  node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/nav265/frozen.mjs .play/nav265/bench.mjs "$arm"
 else
  node --experimental-strip-types --import ./scripts/game-loader.mjs .play/nav265/bench.mjs "$arm"
 fi
done
```

Run the final checks separately with the integrated source. Use the [disposable server procedure](../fast265-dec24/README.md), pointing the separate test server on 8159 at each static build with its own server wrapper. Run measure.mjs with a single label per process. The switch script requires the two named local snapshots, a separate test-current symlink and the synthetic late52.json. Review and checkwar operate only on invented scenarios.

```sh
npm run typecheck && HW_LOCAL_RELEASE=nav265 HW_LOCAL_STATIC=.play/nav265/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/nav265/static/local-play.html .play/nav265/static/index.html && node scripts/bundle-smoke.mjs .play/nav265 && ./node_modules/.bin/eslint src/game/navigation.ts src/game/routeProgress.ts scripts/navigation-scratch.test.mjs src/ui/hearth/WarPopup.tsx
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/navigation-scratch.test.mjs scripts/dispute-chip.test.mjs scripts/hearth-layout-contract.test.mjs scripts/hud-docks-layout.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/navigation-scratch.test.mjs scripts/simulation-route-abstraction.test.mjs scripts/tight-space-routing.test.mjs scripts/flow-fields.test.mjs scripts/flow-field-resume.test.mjs scripts/flow-field-memo.test.mjs scripts/stab3-builders.test.mjs scripts/farm-terrain-walking.test.mjs scripts/transport-retry.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/nav265/frozen.mjs --test --test-concurrency=1 --test-name-pattern='native terrain, 120 residents|foundations: a building raised' scripts/flow-fields.test.mjs scripts/farm-terrain-walking.test.mjs
```
