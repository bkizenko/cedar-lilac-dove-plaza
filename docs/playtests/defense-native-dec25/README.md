# Two raids in a naturally grown pair of towns · December 25

All **17 borrowed spears** came back in the [controlled replay](replay.jsonl). Nine people borrowed them, sometimes more than once. Each return restored the same stock that the loan took. The longest recorded loan lasted 17.5 game seconds. Six additional returns had no corresponding observed loan. Including those returns, we recorded 23 physical handoffs.

| Wave | Seconds until campaign closed | Loans returned | Interrupted batches delivered by original maker | Ready food delivered | Pending at 120 seconds after closure |
| --- | ---: | ---: | ---: | --- | ---: |
| 6 | 12.75 | 13 of 13 | 6 | 8 bread | 0 |
| 7 | 18.75 | 4 of 4 | 2 | 4 cooked fish | 0 |

At 4,952.60, resident 3450 returned a spear at hall 3442. At 4,957.10 the same person finished delivering the interrupted fish order. Resident 3538 at the smaller town returned a spear and delivered four cordage. Resident 3524 later gathered and unloaded one unit of wood at the home hall. This was the only fresh gathering receipt with an uninterrupted record through unloading. The food evidence comes from interrupted production. Fresh food gathering in both towns remains unproven here.

## Delays worth following up

* At 4,956.10, resident 3371 was near hall 3467 with no loose cargo. Thirty seconds later the destination was by home hall 3442, over 200 metres away. The weapon came back at 5,065.35, **109.25 seconds** after the first recorded approach. This handoff had no matched loan. Check whether a nearer store was actually reachable and eligible, including its frontage and the resident's commitments. Reproduce before changing routing.
* Raider 5610 withdrew wounded, then attacked gate 3457. All eight recorded danger waits involved that attacker and gate. The first campaign had closed, yet local defense still had work to do. Keep the distinction between leaving peacefully and attacking an obstacle. Measure repeat call-ups during breaching before changing alarms.

## What the tests cover

[Before](before.txt), three of five native cases failed on ed6e81d3. A team 3 worker on Hold took no damage. The horn ignores ordinary unarmed workers who have no attack order. The three cases now use a full-health spearman in a raid on the same generated terrain. A surviving attacker must have fallen below 32% health and be moving in retreat. A timeout, idle worker or healthy departure cannot pass. Tests retain the physical advance, hit and experience, single weapon accounting on every step, automatic return, terrain, reload and protection of newer direct orders. The first case now explicitly tests campaign completion.

[69 focused checks passed](checks.txt), including all five native cases and separate Iron Age food deliveries with Auto both off and on. The [previous wider failures](../defense-handoff-dec25/README.md) outside those three cases remain open. No browser, release or build change in this test-only pass.

The [growth study](../defense-handoff-dec25/README.md) supplied a disposable Normal Expansion save at 4,804.35 with 28 residents. Replay strictly validates and decodes it in memory, uses random seed 70711 and runs at normal speed. With ordinary scheduling, more bands set out before the second injection. For this comparison the raid timer was raised to 10,000 to suppress new departures. Two full-health attackers per wave were placed on visible, connected ground, one by each hall. Both horns sounded once per wave. The replay never repositioned residents, added stock or issued stand-down or work commands. One attacker died and three withdrew injured. The test covers combat and recovery, excluding sea travel, ordinary raid scheduling and difficulty.

No changes to player or rival rules, New Game defaults, AI goals, visuals, controls, layout or saves. The player outcome under review is a return to food production without another click after a raid. C00 remains open for follow-up and owner review. The live build remains 73021bda.

## Repeat on Node 22.15

Use the disposable checkpoint from the growth study. Its SHA-256 is `01a8f9bd2e9607ad5e81dde809d160ef271b178f3c3c7d6c9c1f0c3ae06b5352`. Generating a fresh pair may produce different residents, delays and deliveries. No save is committed.

```sh
export NODE_OPTIONS=--experimental-strip-types
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-native-orders,post-defense-work,post-defense-towns,defense-work-trace,defense-grow,defense-civilian-alarm,demobilization-full-cache,defense-horn,defense-retreat}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-two-town.mjs .play/return25/continued.json
```
