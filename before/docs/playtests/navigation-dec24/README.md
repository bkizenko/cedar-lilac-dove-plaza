# Dec 24 · Coastal navigation and shared destinations

Isolated Mac runs on 4ba002d. No owner browser, campaign, saves, Lab or release changes. Port 8126 remains on 58ea50a.

## Sea routes across tide changes

Sea-only tides change the sea surface while leaving the weather level alone. Rebuilding the walk grid cleared the old route but allowed a new route to reuse depths from the previous tide. The tide now participates in the checks for completed grids, pending work and reusable terrain. Each fresh grid uses two rows of height and water samples for exact neighboring coordinates. Custom sample functions and neighbors whose coordinates differ through rounding take the direct path. The number of cells processed between yields is unchanged.

[Native comparison](compare.log) against the independent synchronous reference on a 520 × 520 grid, generation 18, seed 4, 1040 m Pangaea. Each entry counts cells that disagree with the reference.

| Tide offset | Original water only | Original mixed travel | Changed water only | Changed mixed travel |
| --- | ---: | ---: | ---: | ---: |
| +0.25 m | 321 | 321 | 0 | 0 |
| −0.15 m | 207 | 171 | 0 | 0 |
| 0 m | 0 | 0 | 0 | 0 |

All changed component labels matched too. Across eight paired synchronous builds alternating the weather level, median build time fell from **85.39 to 66.32 ms** (22.3%). Run order alternated in pairs after warmup. Both versions produced identical grids and labels for all eight. This measures building the navigation grid alone. The full 265-person speed and frame-rate targets remain open.

[Before](base.log), three new tests failed on the high tide shoal, a pending build and duplicate sampling. The prior open-water build made 49,668 height calls for 16,900 cells. All four new cases including fractional spacing pass now. [Broader checks](water.log) passed 41/42. The blocked boat maker check expects the first resume attempt to fail. It succeeds with both the changed and [original navigation code](boat.log). Preserve paid progress and distinguish player orders from automated retries when reviewing it. No change to production or haulage here.

## Why the 120-person test counted so few people

The old setup wrote a temporary move directly to each worker. In the [diagnostic run](orders.log), 76 reached the circle at least once but only eight were there at the end. The first emergency food assignment came at 31.2 seconds. By 70 seconds many workers had left to find food. Some people were still following lengthy detours. This explains why a final headcount alone overstated travel failure.

The test now issues the game's real Move command to each person individually. It asserts the exact same goal coordinates and the order to wait on arrival. Issuing a single group command would give everyone separate formation slots. Same seed, start positions, deadlines, A* comparison, destination radius, cache limits, speed and arrival thresholds. The game still sends idle workers to find food. No change to movement or emergency behavior.

[First real orders](station.log) and [13 shared-route checks](flows.log) passed. With one destination, 76 of 120 were present vs 75 with A*. With three destinations, 61 of 120 were present with either algorithm. These results cover shared goals, not an entire mass raid or the experience of walking in formation. Investigate the remaining long detours separately.

[Final integrated checks](final.log) passed 19/19. [Typecheck, client build, four bundle evaluations and scoped lint](build.log) passed.

## Design review and next step

The shared water grid serves all societies in normal games. New games retain Auto work off. Worlds without tides have a zero offset. No new goals, incentives, materials, visuals, controls or save fields. A boat can find a newly flooded passage and avoid a shoal that dried at low tide. Owner review is pending and the acceptance count is unchanged.

Next check automatic retries for stuck boat makers alongside direct Resume, then return to worker assignment and measure the full 265-person run.

## Reproduction

Run consecutively on Node 22.15.0 from this checkout. The diagnostic reads the original movement fixture, so extract it alongside the original water module first.

```sh
mkdir -p .play/group120
for f in docs/playtests/navigation-dec24/*.mjs.txt; do
  cp "$f" ".play/group120/$(basename "$f" .txt)"
done
git show 4ba002d:src/game/waterNavigation.ts | sed "s|from '\./|from '../../src/game/|g" > .play/group120/old.ts
git show 4ba002d:scripts/flow-fields.test.mjs > .play/group120/original.txt
sed -i.bak 's|scripts/flow-fields.test.mjs|.play/group120/original.txt|' .play/group120/trace.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test .play/group120/trace.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/group120/compare.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/flow-field-memo.test.mjs scripts/flow-field-resume.test.mjs scripts/flow-fields.test.mjs scripts/flow-options-native.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/flow-fields.test.mjs scripts/flow-options-native.test.mjs scripts/water-navigation-shoals.test.mjs scripts/water-navigation-fixed-budget.test.mjs scripts/water-navigation-preparation.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=2026-12-24T03-35-00-000Z HW_LOCAL_STATIC=.play/group120/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/group120/static/local-play.html .play/group120/static/index.html && node scripts/bundle-smoke.mjs .play/group120 && ./node_modules/.bin/eslint src/game/waterNavigation.ts scripts/water-navigation-shoals.test.mjs scripts/flow-fields.test.mjs
```

The following checks include the known failures described above. Run each separately.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/group120/frozen.mjs --test scripts/water-navigation-shoals.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/group120/frozen.mjs --test --test-name-pattern='a blocked boat maker' scripts/water-pack.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/water-navigation-shoals.test.mjs scripts/water-navigation-fixed-budget.test.mjs scripts/water-navigation-preparation.test.mjs scripts/tides.test.mjs scripts/tide-render-wiring.test.mjs scripts/water-pack.test.mjs scripts/local-water-physics.test.mjs
```
