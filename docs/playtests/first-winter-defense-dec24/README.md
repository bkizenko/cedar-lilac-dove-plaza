# Walls and work through the first winter

Game c87f6c9f. The [observer](../../../scripts/first-winter-defense.mjs) and [checks](../../../scripts/first-winter-defense.test.mjs) are in 2e746428. Retreat fix cdd6fb96. The two initial campaigns exposed a lost weapon return and explain some of the delay before the first walls appear.

## One person was still standing armed a season later

In [Normal before the fix](normal.jsonl), worker 2984 borrowed a spear and was badly hurt. Ending the sea raid sent the defender back at 1,762.3 seconds. At 1,775.1, the automatic retreat after rallying canceled the trip to stores. The [trace of the interruption](flight.txt) shows the exact change. At 2,600.8 the person still held a spear, had no guard assignment and was waiting for orders. A settlement-wide count of people gathering would have missed this.

An automatic retreat now keeps an active emergency weapon loan or pending return. The fighter still runs for safety and the usual stand-down procedure still requires physical arrival and checks for danger. The player can still order a retreat and take command. [Before](retreat-before.txt) and [after](retreat-after.txt) checks cover active loans, a fresh rout during the return, the wounded fallback, delivery of timber from the original locked job and a manual override. The spear count must balance at each step.

In the [Normal replay on cdd6fb96](normal-replay.jsonl) the same person started back at 1,762.3, became an unarmed worker at 1,776.7 and deposited one wood at 1,838.1. Both borrowers returned to civilian status. No unresolved player loan remained at the end. Later events diverged between the two runs, so their final populations and wall totals are not an estimate of the effect on growth.

## The two initial campaigns

| Observation | [Normal](normal.jsonl) | [Apocalypse](apocalypse.jsonl) |
| --- | ---: | ---: |
| Seed | −1456170963 | 411105602 |
| Population at start, first spring after winter, end | 5, 15, 14 | 5, 5, 5 |
| Ready food in seconds at that spring | 426 | 13 |
| Wave counter at end | 2 | 7 |
| Finished player sections including gates at end | 12 | 0 |
| First sampled complete main ring for rival 4 | 2,400.2 s | 1,560.2 s |

Normal had a plan at 1,080.5 seconds, one unfinished site at 1,800.2 and the first completed gate at 1,860.5. Two natural barriers and twelve completed sections covered 28% of the final 50-cell plan. In Apocalypse the player never reached the ten-person minimum in any sample. Rival 4 finished an enclosure with four gates. No threshold was changed.

In a [separate controlled test](walls.txt) towns had 24 residents, ample replenished stock and a recorded alarm. Both closed their lines. Four gates in 58 sections for the player and two in 62 for the rival let residents pass, excluded a raider when closed and allowed access after a breach. These tests establish path behavior under controlled conditions. The natural campaigns measured construction only.

## How the study works

These are new, disposable games on the two seeds from the [earlier browser runs](../auto-campaigns-dec24/README.md). Each uses the ordinary New game settings for its difficulty. Full autonomy was turned on once. The simulation ran at 16× in 1/30-second steps through the first 1,800-second year and another 800 seconds. No free buildings, resource top-ups, injected enemies or stand-down commands. A seeded random stream and fixed steps make these separate runs from the browser sessions. Exact populations and dates can differ.

The script samples each living society except raiders every 60 simulated seconds. A planned line can include natural barriers and unbuilt cells. Only finished structures count as built. Gates are included in that count. Counts cover the whole society. The closure fraction describes only the main town's current line and can fall when the town redraws it. A plan requires at least ten residents and five core buildings. The council also weighs danger, competing work, shelter and food. Low ready food alone cannot establish a veto because the planner also considers harvests and cooking.

The observer follows each adult at every step, recording the start of a defense or stand-down, any emergency weapon loan, the end of emergency and return orders, and the first subsequent civilian cargo deposit by that same person. A new call ends attribution to the prior call. Returning to civilian status alone proves no deposit. A hold can mean other work. Guards, escorts, dependent children, captives and militia do not count as civilian gatherers. The wave counter is global. An individual call can also come from a local encounter.

Each JSONL file contains one header, periodic sample arrays, an individual line for each defense episode and the final unresolved loans. Only positive cargo journal entries count. The end time of a return order does not guarantee a returned weapon, so the observer also records the person's type, militia flag and duties at that moment.

## Checks and remaining work

The [wider run](recheck.txt) passed 32 of 38, including all 12 battle checks, all three retreat checks and all four observer checks. Six failures also occurred [before the gameplay change](regression.txt). Both constructed Iron Age towns scenarios timed out waiting for the raid to finish. Four earlier work cases failed around a hunter, a patrol, a second attack and a switch to logging. The two gate path assertions passed but each printed a world simulation error about reading “match”. The fresh campaigns and retreat tests check simulation errors on every step and recorded none. Next, isolate the two-town raid end condition, then review the four work cases and the gate test clock.

[Typecheck](gates.txt), [hosted](production.txt) and [local](local.txt) builds passed. [Isolated Chrome at 1280 by 720](browser.txt) saved and continued a new five-person village with the same seed and no simulation or page errors. This verifies startup and Continue only. No personal campaign or Lab was opened. Release 8126 remains pinned to 73021bda.

This rule applies to every society with emergency loans or automatic stand-down. It is active by default. Full autonomy remains off initially. Retreat still responds to real injuries or battle pressure and preserves the existing job. No new materials, colors, shapes, controls or saved fields. Boris should see a badly hurt temporary defender put away the weapon and return to work after reaching safety. Owner review remains pending.

## Reproduction

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/first-winter-defense.mjs -1456170963 normal 2600
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/first-winter-defense.mjs 411105602 apocalypse 2600
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{first-winter-defense,defense-retreat,battle,post-defense-work,post-defense-towns,gate-integration,gate-routing}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 --test-name-pattern='a raided town closes|no wall while food' scripts/town-walls.test.mjs
```
