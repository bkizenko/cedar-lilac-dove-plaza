# Dec 24 · Practice builder and material crews

**Source only, V04 open.** Selecting a trainee and counting material crews now share a walk through the residents. The current worker is excluded from the gatherer count. A separate count still runs when the lookout is learned or no training system is active. People temporarily unavailable for training still count for the material rules as before.

No result lasts beyond one decision. Health, emergency orders, trips, maturity, captivity, skill gains, method progress and the prior trainee's three-point preference are checked again each time. In a world using skills, a missing building entry or zero experience contributes zero mastery. With skills disabled the original methods fallback still applies.

## Behaviour and measurements

- The [original code](regression.log) read the unit list three times in the focused test with a known food reserve. The new test expects two reads, one for population and one for the combined selection. It also checks a training change before time advances, job reassignment, cutoff health, same-score ID order, minimum adults, learned lookouts and legacy skills.
- [1,600 states](matrix.log) varied duties, injury, mastery, roster order, resources and methods without advancing game time. The original and candidate chose the same trainees and returned identical results on all **51,200 worker decisions**. The run selected 22 different trainees.
- Four independent runs of the [seeded construction town](compare.mjs.txt) at 265 residents and 16× produced identical 1,321,529-byte saves and 3,006,670-byte traces over 77,612 unit observations. Each trace includes ID, job, order, node, building and clearing assignments and cargo. All passed strict validation and reload. Timings cover 240 steps of 1/30 second after 35 warm-up steps. The [first control](before1.log) took 8.681 seconds. The [candidate runs and final control](tuned.log) took 8.439, 8.779 and 8.550 seconds. **No material difference in full simulation time** on this workload.

The [isolated labour benchmark](micro.log) ran 61,920 decisions per process on 258 unlocked workers from that save. It forced material shortages, held the reserve at 600 seconds and rotated an emergency assignment. Original times were 3.967 and 3.952 seconds. Candidate times were 2.873 and 3.004 seconds. **25.8% less time for that decision** with the same aggregate result. This measures selection under heavy demand, not overall gameplay.

[CPU sampling](profile.log) measured 24.3% inclusive in worker assignment, including 7.1% in labour priorities and 7.0% in work board refresh. The builder picker now includes the crew count, so its new 6.3% share is not directly comparable to the old picker alone. Next profile refresh, particularly repeated obstruction checks and per-society task generation. Use the current source as the comparison for task order and scores, keeping the historical farm priority assertion intact.

## Rendered results

[Four headless Chrome runs](browser.log) at 1280×720 with SwiftShader started from the same generated snapshot, warmed for six seconds and measured 15 seconds at requested 16×. All ended with 265 residents and no reported browser or simulation errors.

| Run | FPS | Actual speed | p95 frame, ms |
| --- | ---: | ---: | ---: |
| Original 1 | 15.15 | 8.08× | 100.9 |
| Candidate 1 | 14.72 | 7.85× | 105.1 |
| Candidate 2 | 12.12 | 6.46× | 121.9 |
| Original 2 | 9.66 | 5.15× | 155.2 |

FPS declined throughout the sequence, including time spent on scene updates and drawing. The difference between means, 12.41 versus 13.42 FPS, is smaller than the variation between controls. No reliable overall frame rate gain. The 30 FPS and 16× targets remain open.

## Verification and design

[75 of 77 checks passed](tests.log), including the five new cases, defence, training and worker assignments. [Both failures also occur with the original code](baseline.log). The growth test expects welcome while the default is eager and stops before its long run. The pottery apprenticeship comparison misses its teaching threshold. Neither assertion changed. [Typecheck, lint, isolated production build and bundle smoke](build.log) passed. The [control](control.log) also loaded all five chunks. Bundler warnings remain.

The player village uses these checks in plain New when Auto work is enabled. Auto work still starts off. Rival societies keep their own training rules. The intended player result is unchanged trainee choice and supply crew sizes, including when someone is called to defend the town. No new goals, materials, controls, visuals, saved state or inventory transfers. No player review or acceptance change. Tests left the live release, village, saves and Lab untouched.

## Reproduce

Use a clean checkout with Node 22.15.0, dependencies, Chrome and Playwright. Start with empty scratch directories. Run timings without other tests or builds. Only autoLabour.ts, autoDefence.ts and practiceBuilderRegistry.ts are replaced in the control. The browser uses isolated loopback servers and fresh contexts with the generated snapshot.

```sh
mkdir -p .play/pick265 .play/flowtrace
for f in docs/playtests/builder-dec24/*.mjs.txt; do
  cp "$f" ".play/pick265/$(basename "$f" .txt)"
done
for n in autoLabour autoDefence practiceBuilderRegistry; do
  git show "ff63f21:src/game/$n.ts" > ".play/pick265/$n.ts"
done
cp docs/playtests/flow-demand-dec24/wallprofile.mjs.txt .play/flowtrace/wallprofile.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/pick265/frozen.mjs .play/pick265/compare.mjs before1
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/pick265/compare.mjs tuned1 && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/pick265/compare.mjs tuned2 && node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/pick265/frozen.mjs .play/pick265/compare.mjs before3 && for arm in tuned1 tuned2 before3; do cmp .play/pick265/before1.json .play/pick265/$arm.json && cmp .play/pick265/before1.trace .play/pick265/$arm.trace || exit 1;echo "$arm matches before1 save and trace";done
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/pick265/frozen.mjs .play/pick265/matrix.mjs before && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/pick265/matrix.mjs after && cmp .play/pick265/before.matrix .play/pick265/after.matrix && echo "all matched"
for arm in before1 after1 after2 before2; do
 if [[ "$arm" == before* ]]; then
  node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/pick265/frozen.mjs .play/pick265/micro.mjs "$arm" || break
 else
  node --experimental-strip-types --import ./scripts/game-loader.mjs .play/pick265/micro.mjs "$arm" || break
 fi
done
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/flowtrace/wallprofile.mjs
# Control expected to fail the scan count
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/pick265/frozen.mjs --test scripts/practice-builder.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/practice-builder.test.mjs scripts/labour-priorities.test.mjs scripts/auto-defence.test.mjs scripts/auto4-defence-growth.test.mjs scripts/auto5-fixes.test.mjs scripts/auto6-fixes.test.mjs scripts/auto7-fixes.test.mjs scripts/play1-fixes.test.mjs scripts/assignment-candidates.test.mjs scripts/assignment-food-query.test.mjs scripts/assignment-range.test.mjs scripts/workboard-cache.test.mjs scripts/workboard-task-invalidation.test.mjs scripts/module-load-order.test.mjs scripts/site-preparation-crews.test.mjs scripts/skills-model.test.mjs scripts/settlement-skills.test.mjs scripts/stock-work-registration.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/pick265/frozen.mjs --test --test-concurrency=1 --test-name-pattern='BT7 seed|apprentice working beside' scripts/auto4-defence-growth.test.mjs scripts/skills-model.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=pick265 HW_LOCAL_STATIC=.play/pick265/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/pick265/static/local-play.html .play/pick265/static/index.html && node scripts/bundle-smoke.mjs .play/pick265 && ./node_modules/.bin/eslint src/game/autoLabour.ts src/game/autoDefence.ts src/game/practiceBuilderRegistry.ts scripts/practice-builder.test.mjs
mkdir -p .play/pick265/control && HW_LOCAL_RELEASE=control HW_LOCAL_STATIC=.play/pick265/control/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config .play/pick265/control.mjs && cp .play/pick265/control/static/local-play.html .play/pick265/control/static/index.html && node scripts/bundle-smoke.mjs .play/pick265/control
node .play/pick265/browser.mjs before1 after1 after2 before2
```
