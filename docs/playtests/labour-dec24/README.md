# Dec 24 · Worker priorities during construction

**Source only. V04 remains open.** Each Auto work decision now reads construction plans and population once. It uses the result for the stone shortage, crew bonuses and cooking fuel checks. The next resident still sees every live change. No cache survives the call.

The [original labour bonus](regression.log) visited the building list three times and counted the population twice, even before the separate stone check. The [regression tests](tests.log) cover the single read, mixed-material bills, paused and destroyed plans, players locking jobs, food and fuel emergencies, world switches and a worker taking the last spot on a crew. A blocked project contributes its entire bill to stock targets, but only materials it cannot afford widen the crew.

[2,800 stock and season combinations](matrix.log) compared 30,800 worker decisions with the parent implementation. Both builds produced identical totals, stock targets, fuel and stone flags and worker bonuses. Tests vary season, timber and stone, ready versus raw food, plan pauses and food supply around the 120 and 240 second boundaries. The candidate also compared the combined result with the separate public queries.

## Active wall construction

The [initial run](before1.log) and [three repeats](compare.log) used a seeded 265-person town under threat. Separate Node processes loaded the same code except for autoLabour.ts and settlement.ts, substituted from cc4c502 in both controls. Each run warmed up for 35 steps and measured 240 more steps of 1/30 second at requested 16×. Each step also recorded every unit's ID, job, order, node, building order, clearing site and load. The log's decisions counter counts observations, including unchanged orders.

| Run | Seconds |
| --- | ---: |
| Original 1 | 9.995 |
| Candidate 1 | 8.913 |
| Candidate 2 | 9.457 |
| Original 2 | 9.488 |

Average time fell from 9.741 to 9.185 seconds, **5.7%** in this sample. Each run produced the same 3,006,670-byte trace across 77,612 unit observations and the same 1,321,529-byte save. All passed strict write validation and reload with 265 residents after 146.67 simulated seconds. Three gates were built and one more site was active on a 58-cell wall. This constructed test town is independent of the owner's campaign.

## Rendered comparison

**No demonstrated FPS gain.** [First four runs](browser.log) and [reversed order](repeat.log) used the identical generated save in disposable headless Chrome contexts, SwiftShader and a 1280×720 viewport. Each warmed up six seconds and sampled 15 seconds at requested 16×. Startup and elapsed game time varied. All ended at 265 residents without page or simulation errors.

| Pair | Original FPS | Candidate FPS | Original rate | Candidate rate |
| --- | ---: | ---: | ---: | ---: |
| 1 | 14.21 | 12.78 | 7.58× | 6.82× |
| 2 | 12.90 | 12.91 | 6.88× | 6.88× |
| 3 | 9.33 | 9.24 | 4.97× | 4.93× |
| 4 | 14.44 | 14.31 | 7.70× | 7.63× |

Across all runs mean FPS was lower at 12.31 versus 12.72. Both builds varied considerably. The reduced number of reads is reproducible, but a small browser regression cannot be ruled out. Keep V04 open. In the [separate profile](profile.log), worker assignment took 24.9% of inclusive CPU samples and work board refresh 7.0%. Practice builder selection still accounts for 5.8% including callees. Next isolate repeated builder selection and preserve mastery, injury and emergency eligibility before considering reuse.

## Checks and scope

[58 of 60 initial checks passed](tests.log). Both failures [reproduce on cc4c502](baseline.log). The module initialization check flagged a namespace import in the methods package. The frozen work board comparison expects 100 for a farm during hunger where the current sowing order gives 110. Keep the historical reference and gameplay priorities intact. [Typecheck, production build, smoke and lint](build.log) passed with three existing unused imports and bundler warnings. [Control bundle](control.log) passed smoke checks too.

This is the existing player Auto work decision in shared-route games. Rivals retain their own planning. Plain New retains Auto off, and enabling it uses this path. No save fields, inventory transfers, goals, visuals or controls changed. Boris should see the same assignments and stocks. No owner session, campaign, Lab, live release or acceptance count changes.

## Reproduce

Use Node 22.15.0, Chrome, Playwright and a clean checkout with dependencies and an empty scratch directory. Run the timings before the subsequent stock work registration change. The browser uses fresh profiles, local generated data and disposable loopback servers. Run comparisons without tests or builds in parallel.

```sh
mkdir -p .play/lab265 .play/flowtrace
for f in docs/playtests/labour-dec24/*.mjs.txt; do
  cp "$f" ".play/lab265/$(basename "$f" .txt)"
done
cp docs/playtests/flow-demand-dec24/wallprofile.mjs.txt .play/flowtrace/wallprofile.mjs
git show cc4c502:src/game/autoLabour.ts > .play/lab265/autoLabour.ts
git show cc4c502:src/game/settlement.ts > .play/lab265/settlement.ts
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/lab265/frozen.mjs .play/lab265/compare.mjs before1
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/lab265/compare.mjs after1 && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/lab265/compare.mjs after2 && node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/lab265/frozen.mjs .play/lab265/compare.mjs before2 && for arm in after1 after2 before2; do cmp .play/lab265/before1.json .play/lab265/$arm.json && cmp .play/lab265/before1.trace .play/lab265/$arm.trace || exit 1;echo "$arm matches before1 save and trace";done
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/lab265/frozen.mjs .play/lab265/matrix.mjs before && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/lab265/matrix.mjs after && cmp .play/lab265/before.matrix .play/lab265/after.matrix && echo "all matched"
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/flowtrace/wallprofile.mjs
npm run typecheck && HW_LOCAL_RELEASE=lab265 HW_LOCAL_STATIC=.play/lab265/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/lab265/static/local-play.html .play/lab265/static/index.html && node scripts/bundle-smoke.mjs .play/lab265 && ./node_modules/.bin/eslint src/game/autoLabour.ts src/game/settlement.ts scripts/labour-priorities.test.mjs
mkdir -p .play/lab265/control && HW_LOCAL_RELEASE=control HW_LOCAL_STATIC=.play/lab265/control/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config .play/lab265/control.mjs && cp .play/lab265/control/static/local-play.html .play/lab265/control/static/index.html && node scripts/bundle-smoke.mjs .play/lab265/control
node .play/lab265/browser.mjs before1 after1 after2 before2
node .play/lab265/browser.mjs after3 before3 before4 after4
# Expected read-count failure with the original labour code
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/lab265/frozen.mjs --test --test-name-pattern='one labour decision' scripts/labour-priorities.test.mjs
# The original load-order check and the old farm priority comparison also fail
mkdir -p .play/lab265/original && git archive cc4c502 src/game scripts/module-load-order.test.mjs | tar -x -C .play/lab265/original
node --experimental-strip-types --import ./scripts/game-loader.mjs --test .play/lab265/original/scripts/module-load-order.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/lab265/frozen.mjs --test scripts/workboard-refresh-invariants.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/labour-priorities.test.mjs scripts/auto5-fixes.test.mjs scripts/auto6-fixes.test.mjs scripts/auto7-fixes.test.mjs scripts/play1-fixes.test.mjs scripts/assignment-candidates.test.mjs scripts/assignment-food-query.test.mjs scripts/assignment-range.test.mjs scripts/workboard-cache.test.mjs scripts/workboard-refresh-invariants.test.mjs scripts/workboard-task-invalidation.test.mjs scripts/food-guard-bread.test.mjs scripts/food-guard-starvation.test.mjs scripts/module-load-order.test.mjs scripts/site-preparation-crews.test.mjs
```

## Follow-up · Craft rules at startup

[The original check](baseline.log) showed that methods/index.ts copied a whole namespace during module initialization despite a dependency cycle. The methods package now passes three hoisted function declarations to a typed registration function in stockWork.ts. It can register them without reading rule data during startup. The existing rule bodies and age fallback are unchanged. The guard remains unmodified.

[All 81 focused checks passed](finaltests.log), including module order, the fallback before registration, all three function identities, ladder practice, methods, food safety, work assignments and clearing crews. This suite excludes the separate historical farm priority comparison documented above. [Typecheck, production build, lint and all five bundle chunks](finalbuild.log) passed. A [browser smoke run](integrated.log) started with 265 residents and ended with 264 without reporting runtime errors. It ran alongside tests and is excluded from the timing comparison. The [seeded integrated replay](integratedsave.log) retained 265 residents and matched the original full save and assignment trace byte for byte.

For all societies and plain New, the same age and learned-method rules should govern crafts. No balances, assets, controls or save formats changed. This is a startup safeguard in source. No new player-visible feature or live release. Run the following after the setup above on the integrated revision.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/labour-priorities.test.mjs scripts/auto5-fixes.test.mjs scripts/auto6-fixes.test.mjs scripts/auto7-fixes.test.mjs scripts/play1-fixes.test.mjs scripts/assignment-candidates.test.mjs scripts/assignment-food-query.test.mjs scripts/assignment-range.test.mjs scripts/workboard-cache.test.mjs scripts/stock-work-registration.test.mjs scripts/ladder-methods.test.mjs scripts/methods-gates-wired.test.mjs scripts/methods-core.test.mjs scripts/workboard-task-invalidation.test.mjs scripts/food-guard-bread.test.mjs scripts/food-guard-starvation.test.mjs scripts/module-load-order.test.mjs scripts/site-preparation-crews.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=lab265 HW_LOCAL_STATIC=.play/lab265/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/lab265/static/local-play.html .play/lab265/static/index.html && node scripts/bundle-smoke.mjs .play/lab265 && ./node_modules/.bin/eslint src/game/methods/index.ts src/game/methods/stockWork.ts scripts/stock-work-registration.test.mjs
node .play/lab265/browser.mjs integrated
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/lab265/compare.mjs integrated && cmp .play/lab265/{before1,integrated}.json && cmp .play/lab265/{before1,integrated}.trace && echo 'Integrated save and trace match original'
```
