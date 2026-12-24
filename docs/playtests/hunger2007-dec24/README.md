# December 24 · Four defenders at the edge of sight

[Play on 8126](http://127.0.0.1:8126/) · f61e6cf509ddef08574699e625b3f3d8dc0f7f74 · 2026-12-24T12-47-35-048Z. An already running game can use **Update ready**. This release includes the [water carrier](../hunger2030-dec24/README.md) and [borrowed weapon](../waterorders24-dec24/README.md) changes. No owner tab, personal save or Lab session used.

## Seed 2007

Normal difficulty, 600 seconds per year, full Auto, matching the settings confirmed on issue 4. [Generated samples](generated-sample.log) from 1f677b5 include four militia standing idle under the alarm from 2115.1 through 2456.4 seconds. The trace was stopped at 4322.2 seconds after seven strict annual checkpoints to free resources for the release. The lowest sampled ready stock was 54.2. Explorer 2118 went hungry while the village still had food. The reported collapse remains unconfirmed.

On a [strict year 4 replay](guards.mjs.txt), the four tried to fight two unseen camp guards 25.5–31.7 m away. Defense kept refreshing the alarm. Combat dropped the target immediately. [Before](guardBefore.log) all four stayed put for another minute. [After](guardAfter.log) all four were walking home. Both runs ended at 2465.5 seconds with 26 residents and passed strict validation and reload. The longer [replay](replay-sample.log) reached 3000.1 seconds and 33 residents. All four were observed back as civilians by 2595.8. The game recorded two wildlife deaths during that replay.

The trace now separates hunger among people eating village meals from people provisioned independently, using the same demand calculation as the simulation. It captures job records, commitments, spoilage, seconds of reserve and recorded causes of death. Receipts, deliveries and production overlap. Do not add them together. Sample worker columns are id, order, reason, stationary seconds, hunger, armed and defending. The original run predates the additional fields.

## Gameplay and design

Automatic defense now checks the same visibility as combat before selecting a target or interrupting an explicit order. Player fog applies only to player units. Other societies continue to use their own combat rules, independent of the player's view. This applies in ordinary play, including loaded games. Auto defaults off. No new visual assets, controls, balance values or save fields. Players should see temporary defenders return their weapons and resume work when the last threat disappears.

[Chrome at 1280 × 720](later.jpg) used a disposable copy of the same checkpoint. The [first run](browser.log) moved the four home but caught another alarm at the final sample, failing the civilian check. A [longer independent run](long.log) with [intermediate observations](long.mjs.txt) saw all four working as civilians after 175 and 300 seconds. The original assertions were retained. The existing Resume tooltip covers part of a war notice while hovering. No UI changes.

## Verification

- [Three targeted tests failed before](before.log) and [passed after](after.log). [Wider checks](tests.log) passed 73 of 82. [All nine failures](comparison.log) reproduced with the parent defense code in [native orders](nativeBase.log), [priorities](priorityBase.log) and [raid balance](raidBase.log). Eight assertion messages matched. The finite camp raid had a different combat outcome and failed the same condition. These older failures remain open, including a food delivery expectation after stand-down. No test was weakened.
- [Typecheck and lint](type.log) had two existing warnings. [86 release checks](releaseTests.log), [bundle smoke](stage.log) and [two strict round trips](strict.log) at 300, 323 and 1,000 residents passed.
- [Update check](switch.log) kept the old village paused through four polls. After an explicit click in a disposable browser the game restored population, time and terrain and ran again. [Live verification](live.log) checked the release, HTML, entry and retained files. The previous release 2026-12-24T11-55-08-167Z remains available.

## Next

Continue seed 2007 from the generated year 7 checkpoint. Compare local meal deficits with ripe fields, worker commitments and food receipts. Keep 2030 with Codex Mac. Claude is checking 2016 and 2024.

```sh
HUNGER_CHECKPOINTS=.play/hunger2007/generated HUNGER_DETAILS=1 node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/hunger-work-trace.mjs 2007 5 600 4
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{priority-defense,defense-empire-rally,defense-neighbors,defense-civilian-alarm,defense-horn,defense-native-orders,post-defense-reload,water-work-resume,demobilization-full-cache,mass-raid,raid-balance,food-guard-starvation}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=3 scripts/{age-medieval-buildings,post-defense-reload,defense-civilian-alarm,auto-hut-cost,age-classical-buildings,age-iron-buildings,henhouse,bronze-batch-orders,iron-batch-orders,local-update-guard,play-release,play-server,retain-release-assets,conflict-stand-down,defense-horn,demobilization-full-cache}.test.mjs
```
