# Dec 24 · Clearing construction sites at 265 residents

**Source only, V04 open.** In the threatened town, the same 240 simulation steps now took **25.3% less time** in a four-run comparison. This measures simulation with active walls. A timed simulation alone cannot establish delivered frame rate or elapsed game speed.

## Crew assignment

A site used to look up all its trees, rocks and forage again for every available adult. The [old code](regression.log) read the resource list 49 times for 48 available adults. The [new tests](tests.log) check for a single read, nearest-first selection, moving between sources, loaded workers, paused queues, forced reviews and the last-minute removal of an unreachable source.

The assignment pass now checks one site's live resources, remaining crew places and people already gathering at each node. A new assignment updates the local counts only when it succeeds. The next site starts over. Manual orders and individual retries keep their own live checks. Waiting for a clear footprint still considers everyone inside, even if no additional clearers may join. No persistent cache, new saved fields or changed crew limit.

## Same town, active construction

The [first control](before1.log) and [three follow-ups](compare.log) start the same seeded game on 1040 m terrain. This is a constructed town of 265 residents under threat with Auto work on, not a player save. Each Node process ran 35 warm-up steps and measured 240 more at 1/30 second and 16×. Only the original sitePreparation.ts from cdab03c was substituted in the control. Time includes the same crew trace in both conditions.

| Run | Seconds | Steps with clearing crews | Population after reload |
| --- | ---: | ---: | ---: |
| Original 1 | 13.183 | 275 | 265 |
| Candidate 1 | 9.990 | 275 | 265 |
| Candidate 2 | 10.180 | 275 | 265 |
| Original 2 | 13.810 | 275 | 265 |

Mean time fell from 13.497 to 10.085 seconds. Each run matched the full **1,321,529-byte save** and **50,535-byte crew trace** of the first. The trace records worker ID, site, order, node and load after every step. Each save passed strict write validation and reload after 146.67 game seconds. All runs had 25 walking grid revisions, three gates built and one site active in a 58-cell ring. The longer wall tests check completion separately.

[CPU sampling](profile.log) put site review at 2.2% of inclusive samples, down from [26.8% previously](../flow-demand-dec24/wall.log) on this scenario. Worker assignment accounted for 26.2% of the new sample. These percentages overlap with callees. Next inspect repeated work in settlement assignment, including labour priorities and settlement refreshes.

## Browser comparison

[Chrome at 1280×720 with SwiftShader](browser.log) continued the same generated control snapshot in a fresh context each time. Each run warmed up for six seconds then measured for 15 seconds at requested 16×. No simulation or page errors. All ended at 265 residents. Simulated time advances during startup, so the measured intervals cover slightly different game states. These are short local samples without interactive input.

| Run | FPS | Actual speed | p95 frame, ms | Stalls | Mean simulation, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original 1 | 12.01 | 6.40× | 120.9 | 37 | 64.39 |
| Candidate 1 | 14.15 | 7.55× | 103.5 | 13 | 52.77 |
| Candidate 2 | 14.23 | 7.59× | 107.9 | 16 | 52.11 |
| Original 2 | 11.54 | 6.16× | 128.7 | 49 | 67.61 |

Average FPS rose from **11.8 to 14.2** and average game speed from 6.28× to 7.57×. The 30 FPS and full 16× targets remain unmet.

## Verification

The [construction, allocation and settlement tests](tests.log) passed 65 of 67, including all four new checks and all six wall tests. In the closure cases the player finished 58 sections in 588 simulated seconds and the rival finished 64 in 212. The [new-game food reserve and crew cap check](guards.log) also passed. [TypeScript, lint, candidate build](build.log) and [control build](control.log) passed with existing bundler warnings. Both builds loaded the main chunks and both workers.

Both failing assertions [also fail with the original code](oldhalls.log). The distant desert hall's crew gather food instead of finishing construction with Auto off. The interrupted founders test expects work to resume after explicitly pausing every queue and locking every worker. Investigate these cases separately, preserving player pauses. No test was weakened.

## Design and scope

This applies equally to all societies clearing sites, including plain New. Auto work still starts off. The goal remains to clear the reserved footprint with the available crew, subject to food, commitments, reservations and access. No new behaviour, material, visual, control or layout change. Boris should see the same villagers gathering the same supplies for the same walls with less simulation time spent selecting them. No owner sign-off or acceptance count change. The owner session, saves, release link and Lab were left alone.

## Reproduce

Use this revision in a clean checkout with dependencies, Node 22.15.0, Chrome, Playwright and an empty .play/clear265. The test server uses ephemeral loopback ports and disposable browser contexts. Run the timed commands without other tests or builds active.

```sh
mkdir -p .play/clear265
for f in docs/playtests/clearing-dec24/*.mjs.txt; do
  cp "$f" ".play/clear265/$(basename "$f" .txt)"
done
git show cdab03c:src/game/sitePreparation.ts > .play/clear265/base.ts
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/clear265/frozen.mjs .play/clear265/compare.mjs before1
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/clear265/compare.mjs after1 && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/clear265/compare.mjs after2 && node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/clear265/frozen.mjs .play/clear265/compare.mjs before2 && for arm in after1 after2 before2; do cmp .play/clear265/before1.json .play/clear265/$arm.json && cmp .play/clear265/before1.trace .play/clear265/$arm.trace || exit 1;echo "$arm matches before1 save and trace";done
# CPU sample using the previously recorded scenario
mkdir -p .play/flowtrace
cp docs/playtests/flow-demand-dec24/wallprofile.mjs.txt .play/flowtrace/wallprofile.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/flowtrace/wallprofile.mjs
# Original expected to fail the resource read count
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/clear265/frozen.mjs --test scripts/site-preparation-crews.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-name-pattern='real new-game request' scripts/start1-early-survival.test.mjs
# Includes two pre-existing manual hall failures
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/clear265/frozen.mjs --test --test-concurrency=1 scripts/settlements-manual-hall.test.mjs scripts/settlements-site-reach.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/site-preparation-crews.test.mjs scripts/site-preparation.test.mjs scripts/site-preparation-runtime.test.mjs scripts/stab3-builders.test.mjs scripts/work-allocation.test.mjs scripts/construction-ownership.test.mjs scripts/construction-queue.test.mjs scripts/rival-construction-clearance.test.mjs scripts/settlements-manual-hall.test.mjs scripts/settlements-site-reach.test.mjs scripts/plan-ahead.test.mjs scripts/town-walls.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=clear265 HW_LOCAL_STATIC=.play/clear265/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/clear265/static/local-play.html .play/clear265/static/index.html && node scripts/bundle-smoke.mjs .play/clear265 && ./node_modules/.bin/eslint src/game/sitePreparation.ts scripts/site-preparation-crews.test.mjs
mkdir -p .play/clear265/control && HW_LOCAL_RELEASE=control HW_LOCAL_STATIC=.play/clear265/control/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config .play/clear265/control.mjs && cp .play/clear265/control/static/local-play.html .play/clear265/control/static/index.html && node scripts/bundle-smoke.mjs .play/clear265/control
node .play/clear265/browser.mjs before1 after1 after2 before2
```
