# C00 · Two workers through a real raid

On 0d052804, [a fresh Normal game](natural.jsonl) grew from five people to 15 by 2,230.1 game seconds. Full Auto ran at speed 16 on seed −1456170963. The study granted no buildings, workers, weapons or attacks. Both emergency borrowers physically returned a spear to hall 3152 and completed the paid work they had interrupted. Neither remained armed at the end.

| Resident | Work when called | Spear taken | Spear returned | Paid delivery | New gathering |
| --- | --- | ---: | ---: | --- | --- |
| Stogareg, 2984 | Bringing cooked meat home, project 3421 | 1730.9 | 1776.7 | Four meat at 1777.3 | Gathered one wood at 1829.0 and deposited it at hall 3152 at 1838.1 |
| Duthur, 2972 | Sewing hide clothing, project 3429 | 1731.9 | 1773.5 | One hide garment at 1831.7 | Called again before a qualifying gathering receipt |

Times are simulated seconds. [Individual records](defenders.json) show the exact inventory changes around each handoff. Both workers still held their saved work assignments on return. The production system released each job lock when its batch finished. In Full Auto, a lock can represent a paid project. These results do not establish that the player had assigned either job manually.

## What the observation measures

The observer reads the stock immediately before and after the existing issue and return operations. It identifies the physical store that passed the normal arrival check. An interrupted batch counts only when its original project, recipe, society and carrier match an actual delivery. The fresh gathering check starts with an empty load and matches the gathered resource and amount to the unload and the town's [local receipt](../defense-receipts-dec24/README.md). A second call ends the previous observation.

An early version sampled the worker's job only at the end of the step. Stogareg was already assigned to food by then. The final trace records the job both at unloading and after the step. It preserves the handoff to food without misclassifying the timber receipt.

The [48 checks](checks.txt) include a matching run with observation turned off. A manually assigned woodcutter survived combat, returned the only spear, retained the direct assignment and delivered 28 newly cut timber. Time, work, health, stocks and tree depletion matched in both runs. Other checks cover interrupted custody, reassignment, renewed calls, missed events, wrong stores and mismatched batches.

## Reproduction

Run in the project root with Node 22.15.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/first-winter-defense.mjs -1456170963 normal 2230
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{defense-work-trace,first-winter-defense,defense-grow,camp-anchor,post-defense-work,post-defense-towns,demobilization-full-cache,simulation-events,post-defense-production}.test.mjs
```

[Typecheck and builds](gates.txt) passed. The [hosted bundle](production.txt) loaded 13 chunks and the [local bundle](local.txt) loaded seven. [Isolated Chrome at 1280 by 720](browser.txt) started a fresh campaign and saved and continued with matching seed and population and zero page or simulation errors. The raid ran in simulation.

## Design and limits

The observation runs only in disposable playtests. Boris sees no new control or change in how defense works. Every society keeps the same decision rules, costs, equipment, visuals, default settings and physical arrival checks. The named-worker trace follows the player village. No observations enter saves. A resumed study starts at the journal cursor and needs a fresh loan to prove a new return. No live release, campaign or Lab change.

The earlier [controlled two-town check](../defense-receipts-dec24/README.md) remains separate. Next, use the same observations with the Expansion study and determine why a second occupied hall did not open in the longer run. Two naturally grown towns through repeated attacks and Boris’s review remain open. No gate credit.

## A manually staffed field after a raid

On `f23f951dc1c58d22479b050e8b6afa006ba1c886`, Staff assigns Farming resident 4191 to ripe field 4483 on generated seed 345 with Auto off. The farmer cuts and physically delivers two pulses at 903.3 seconds. The no-raid control gathers and delivers the remaining 38 at 910.9 seconds. With an actual armed attacker, the resident borrows one spear, fights, and returns the spear after strict Continue. The base then leaves the same resident in manual Hold with all 38 pulses standing at 1048.5 seconds.

The alarm keeps an optional field ID because pursuit can clear the active unit node. After the alarm it uses the ordinary saved unit node on the way to put the weapon away. The same resident returns to the same reachable, finished, still-owned field only if work and space remain. The corrected raid branch gathers and physically delivers all 38 pulses at 946.1 seconds. Strict Continue during the alarm and weapon return preserved the assignment. Another Continue after delivery preserved the empty field, food stock and one cached spear. Release while the loan is returning or transfer of the field to a hostile village leaves all 38 unharvested without preventing the physical spear return. This uses the same field logic for any society whose civilian work was interrupted by an alarm. The existing player Staff and Release controls are used unchanged.

The read-only specialist separated the earlier alarm failures. The rival fixture's 72 meals match three paid batches at 24 each. The winter alarm fixture expects all eight cooks to answer one attacker, whereas ordinary automatic defense limits turnout. The renewed horn after cooking needs a new controlled trace with a visible and reachable attacker during a physical spear return. Rank that first if the in-range admission still fails, then a loaded farmer who parks a basket in combat. A trace this run attributed that separate two-pulse set-down to the normal combat hook. Verify physical recovery and no duplicate food credit before generalizing the field result. C01 still needs the matched four-spear versus six-rider strike. The original two-town checkpoint and Claude's market-loot handoff remain open. Acceptance stays 37/98.
