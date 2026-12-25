# C00 · Visitors at the weapon store and two working towns

A passive scout or a camp water carrier could let the alarm expire and still keep a defender armed at the hall. An armed trader or a surrendered fighter could do the same. A peace envoy could even prolong the personal alarm. On adf57102, an automatic handoff recognizes peaceful visitors. Attacking the receiving village, a second hostile nearby, or an active emergency still prevents the return.

## Controlled checks

[Before](before.txt), 14 new cases failed on e08cf73e. [All 56 focused checks](focused.txt) passed on the final study revision 161dd585. The tests use real stock, an expired alarm and a person standing at a store. They cover both sides, scouts, carriers, armed traders, envoys, surrender and society messengers. A visitor attacking the village blocks deposit. Once safe, the defender returns one spear and keeps the locked food job. A second return cannot increase stock.

A disposable observer now reads the reason at the actual handoff attempt. It reports cargo, approach, alarm or danger, with the actual store and blocking foe when known. It avoids a second navigation search. Identical wait samples are limited to one per 30 game seconds per person. Food receipts use the last 180 seconds of native cargo events. The stricter test of local work also checks the resident and store against the same town.

## A naturally grown pair

[Fresh Normal campaign](study.jsonl) on adf57102, Full Auto, Expansion, 128×, generation seed −1173128550. The only observed emergency loan in this segment was Varurond's spear. Taken at 561.6 and returned at 573.9, it was followed by another call before a qualifying local delivery. Three failed handoff observations across the campaign were approach checks. This run did not reproduce the [earlier 1,119-second loan](../defense-growth-dec25/README.md).

The wall limit arrived between 100-second reports. The final summary showed 27 people with both towns working, but the study had already chosen to save a partial checkpoint. Revision 161dd585 now checks the same conditions after every public step. The [strict continuation](resume.jsonl) started with an empty receipt history at 4,774.48. It qualified at 4,804 with **28 people** and two finished halls. Only fresh deliveries counted.

| Hall | Adults assigned | Adults nearby | Local deliverers | Last delivery |
| --- | ---: | ---: | ---: | --- |
| 3442 | 23 | 17 | 2 | 40 food to warehouse 4137 at 4,799.55 |
| 3467 | 5 | 2 | 1 | 12 copper to its own hall at 4,803.28 |

The study requires 24 people, two assigned adults present per town and a local delivery in each town within 180 seconds. The smaller town's estimated local food supply was still below demand. The synthetic snapshot is retained locally at `.play/return25/continued.json` for the next repeated-raid test. No village save is in this report.

## Wider checks and open work

[Wider run](broader.txt) on adf57102 passed 122 of 133. [Comparisons](comparison.txt) reproduced the native horn and raid-order failures, hall placement failure, patrol warning failure, four trader incident failures and the player's excessive peak alarm count on e08cf73e. The unseeded candidate also briefly called 53 rival defenders against a limit of 52. The rival check passed on both revisions with random seed 70711. The player peaked at 54 in both seeded runs. Leave those failures open. No limits were changed.

[TypeScript, local and hosted builds](build.txt) passed, including both workers. Isolated Chrome at 1280×720 opened New Game and Village → Work → Expansion, saved and continued with matching population and no page errors. The tests used a temporary profile and a separate port. The owner release remains on 73021bda.

The rule applies to ordinary games for player and rival defenders, using the visit's actual recipient. It adds no controls, art, inventory, saved fields or AI goals. Boris should see a defender resume the assigned job after returning a borrowed weapon even with a peaceful visitor beside the store. Owner review remains pending. Next, replay repeated defense in the natural two-town snapshot and investigate the three native order failures before release. C00 remains open.

## Repeat

Use Node 22.15. The original fresh run used adf57102 and returned 2 at the wall limit. The continuation used 161dd585 and returned 0. Fresh worlds may diverge. Resume only when the first process produced a partial checkpoint.

```sh
export NODE_OPTIONS=--experimental-strip-types
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-civilian-alarm,demobilization-full-cache,defense-grow,defense-work-trace,defense-retreat,defense-horn,food-clearing}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-civilian-alarm,demobilization-full-cache,defense-grow,defense-work-trace,defense-retreat,defense-horn,defense-empire-rally,defense-native-orders,post-defense-work,post-defense-towns,food-clearing,alarm-proportion,raid-scouting,bf3-trader-war,trader-interaction,conflict-stand-down,frontier-defense}.test.mjs
R=$(mktemp -d)
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$R/qualified.json" 235 5200 --partial "$R/first.json"
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$R/continued.json" 100 5650 --resume "$R/first.json" --partial "$R/second.json"
```
