# Dec 24 · Native defense return with a real attacker

Two [older reload cases](baseline.log) failed because their unarmed, stationary target was protected by the civilian targeting rule. The cases now activate a reachable armed raider with an attack order on the original generated terrain. They still require the raider to fall and the resident to be physically carrying the only spear back at the moment of strict save validation. After reload, both require the same resident to start new gathering with empty hands, deliver real cargo, and leave exactly one spear in stock. The standing guard and trained spear protections remain covered.

[First passing replay](attempt.log) recorded 28 wood at game second 84.3 and 22.44 food at second 159.2 after the reassigned job. These are controlled threat tests. The raider and initial stock are fixture inputs. They do not reproduce the owner’s reported lock or establish two mature towns surviving natural attacks.

## Other evidence

The [old two-town cases](towns-baseline.log) still fail on current gameplay. [Clearing residual generated water](towns-attempt.log) left the same waiting-at-cache failure even with walkable and connected attacker tiles. An [armed attack trial](towns-attack.log) and a [synchronized muster trial](towns-cohort.log) produced combat. The earlier count still saw 15 distinct armed residents while the stock-plus-carriers check stayed at 12 weapons each step. The two-town assertions and fixture remain unchanged. Follow individual return and reborrowing events before changing the scenario or game.

The [wider integrated run](verified.log) passed the three reload cases and the civilian-alarm check. Five unchanged paid-production cases stopped before the scripted foe was defeated. They still need a reachable active attacker and the existing exact fibre and pause checks. [Focused rerun and build on 3352d592](build.log). [Final integrated rerun](integrated.log) includes the subsequent Medieval changes. [The ordinary campaign](growth.log) on 3352d592 ran 185 wall seconds at requested 128× and reached about 1,801 game seconds. Its first recorded frontier wave at 1,737.27 showed three hostile actors in raid phase. At the limit, 19 people lived around one finished hall, 13 assigned adults were present and eight residents had recent local deliveries. The second hall was an unpaid plan at zero build progress. This run did not track donor weapon custody per actor, reach two productive towns, or generate a checkpoint. This batch changes testing and evidence only. No controls, visual assets, gameplay or save format changed, and no live save was opened.

## Next evidence

1. Continue this native seed until the second hall is funded, occupied and supplying local deliveries. Then follow the same temporary defenders through a wave, weapon return, fresh work receipts and strict reload.
2. Trace individual borrowers and alarms in the controlled two-town trial. Determine whether a returned spear is legitimately borrowed again by a different worker or the prior threat keeps drawing idle defenders back in. Keep the existing finite conservation and cargo assertions.


## Repeat

Run each command separately in a disposable checkout. The growth command exits 2 on a partial run.

```sh
node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/post-defense-reload.test.mjs scripts/defense-civilian-alarm.test.mjs
scratch="$(mktemp -d)"
node --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$scratch/grown.json" 185 2400
```
