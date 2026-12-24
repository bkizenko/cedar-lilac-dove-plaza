# Dec 24 · Work assignment at 265 residents and 16× speed

**V04 remains open.** Tested in isolation on the Mac. The current 8126 snapshot is 58ea50a. The candidate is d072ad1 with this work assignment change. No owner session, village, save or Lab interaction.

## Rendered builds

| Build | FPS | Actual rate | Mean frame | p95 | p99 | Stalls | Simulation mean | Scene mean | Draw mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [389984f](first.log) | 13.72 | 7.32× | 72.90 ms | 129.5 ms | 204 ms | 19 | 46.01 ms | 13.33 ms | 4.09 ms |
| [58ea50a](recent.log) | 15.04 | 8.02× | 66.48 ms | 103.3 ms | 126 ms | 14 | 46.71 ms | 11.00 ms | 4.25 ms |
| [Candidate](candidate2.log) | 16.92 | 9.02× | 59.10 ms | 93.7 ms | 129.4 ms | 10 | 41.48 ms | 10.14 ms | 3.66 ms |

One short run per build in headless Chrome with SwiftShader enabled at 1280×720. Each disposable context continued the [same generated village](fixture.mjs.txt) with three home halls, Auto work enabled, seed -1173128550 and clock set to year 35. It did not grow naturally for 35 years. The harness selected 16× through the speed control, warmed up for six seconds and sampled for 15 seconds. No concurrent builds or tests. All ended at 265 residents with no console or simulation errors. The [first](first-stages.json), [recent](recent-stages.json) and [candidate](candidate2-stages.json) reports include sample counts for each timer.

These readings don't reproduce the reported 4 FPS. The candidate also includes the reserve order fix since 58ea50a. Mean frame time improved but the 99th percentile increased slightly. Both the 30 FPS minimum and full 16× advancement remain unmet. No conclusions about input delay, the owner's specific save or sustained performance.

## Isolated simulation comparison

[Four fresh Node 22 processes](bench.log) ran the same seeded state in original / changed / changed / original order, swapping only settlement.ts. Each warmed up for 35 steps then measured 205 steps of 1/30 second at 16×. Original times were 9.646 and 10.324 seconds. Changed times were 8.861 and 8.871 seconds. Mean simulation time fell **11.2%**, from 9.985 to 8.866 seconds. Every encoded save matched all 1,528,559 bytes of the first run. All reloaded with the same time and population and all four runs reported random state 291415186.

Separate CPU profiles on e5783e9 [before](before16.log) and [after](after16.log) show the inclusive share of assignment falling from 37.7% to 31.2%. Both snapshots matched each other and the later benchmark byte for byte. The simulation timed above ran without the profiler.

## What changed

- Timber searches write one bit per eligible tree. Reading the bits in index order replaces sorting, keeps ties stable and clears the marks for the next worker.
- The existing quick range check for forage also applies to bank fishing. Emergency food reach and districts extended by cornerstones still apply. Rival outpost searches keep their own range rules.
- A single scan counts the relevant search party from current orders for each worker. Food and hunting share a limit. Timber still counts a returning searcher and stone excludes the current worker. No counts persist between assignments.

## Checks and next step

[Focused tests](focused.log) passed 45 of 46 including all three new cases. The frozen refresh comparison expects 100 for a hungry-season farm where current sowing priority returns 110. [Unchanged assignment code](baseline.log) reproduced it. Leave the frozen check in place and review that priority separately. [Integrated checks](integrated.log) passed 21 of 21 on d072ad1 with the patch. [Typecheck, local build, bundle smoke and scoped lint](build.log) passed with three existing unused imports reported by lint.

Shared work assignment runs for all societies in a plain new game. Auto work still starts off. The existing player-only search limits and priorities are intact. No new goals, balance rules, colors, shapes, materials, controls, dock changes or save fields. Boris may see fewer pauses as workers choose jobs in a busy town. Live review and the frozen gate count remain unchanged.

Next trace the [120-person group movement failure](../routes-dec24/after.log) with 15 arrivals on shared routes. Check order changes and navigation revisions first. Then revisit remaining assignment scans and water navigation preparation, which accounted for 9.2% of the changed profile.

## Reproduction

Use a clean checkout of this patch with dependencies installed under Node 22.15.0, an empty scratch directory and no other benchmarks running.

```sh
mkdir -p .play/fast265
for f in docs/playtests/fast265-dec24/*.mjs.txt; do
  cp "$f" ".play/fast265/$(basename "$f" .txt)"
done
git show d072ad1:src/game/settlement.ts > .play/fast265/base.ts
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fast265/fixture.mjs
set -e
for arm in before1 after1 after2 before2; do
 if [[ "$arm" == before* ]]; then
  node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fast265/frozen.mjs .play/fast265/bench.mjs "$arm"
 else
  node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fast265/bench.mjs "$arm"
 fi
done
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fast265/frozen.mjs .play/fast265/profile.mjs b16
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fast265/profile.mjs a16
cmp .play/fast265/b16.json .play/fast265/a16.json
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/assignment-candidates.test.mjs scripts/food-search-arrival.test.mjs scripts/workboard-cache.test.mjs scripts/workboard-task-invalidation.test.mjs scripts/iron-batch-orders.test.mjs
npm run typecheck
./node_modules/.bin/eslint src/game/settlement.ts scripts/assignment-candidates.test.mjs
HW_LOCAL_RELEASE=2026-12-24T03-20-00-000Z HW_LOCAL_STATIC=.play/fast265/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/fast265/static/local-play.html .play/fast265/static/index.html && node scripts/bundle-smoke.mjs .play/fast265
```

For the browser comparison, use a copy of the local publisher's server wrapper and the built static files under a separate directory. Use a free test port and a fresh Chrome profile. Leave the live release link alone.

```sh
mkdir .play/fast265/candidate
cp -R .play/current/functions .play/fast265/candidate/functions
cp -R .play/fast265/static .play/fast265/candidate/static
PLAY_PORT=8159 node scripts/play-server.mjs .play/fast265/candidate
```

From a second terminal run `node .play/fast265/measure.mjs candidate`. Stop the isolated server when finished. Repeat with the two archived release directories in place of the candidate directory and the labels first and recent. For the broader suite and its known failing comparison, run these separately.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/assignment-candidates.test.mjs scripts/workboard-cache.test.mjs scripts/workboard-refresh-invariants.test.mjs scripts/workboard-task-invalidation.test.mjs scripts/population-search.test.mjs scripts/food-search-arrival.test.mjs scripts/food-guard-starvation.test.mjs scripts/food3.test.mjs scripts/rival-material-needs.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fast265/frozen.mjs --test scripts/workboard-refresh-invariants.test.mjs
```
