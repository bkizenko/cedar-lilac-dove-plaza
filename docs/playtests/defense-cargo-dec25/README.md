# What people carried home after defense · December 25

In the [two-town Normal village](../defense-native-dec25/README.md), returning defenders were already harvesting and cooking. The replay missed fresh loads from farms and mountain quarries. It also checked for a meal from the exact project interrupted by a raid. The original two interrupted jobs made flour and clothing.

## Evidence

The [selected event summaries](outcomes.txt) include the failed assertions. Both runs start at 4,804.35 with Auto enabled, 28 adults and two halls. Both retain the 120-second recovery windows. The optional cargo observer follows people through reassignment and for the entire additional 180 seconds. Its later observations never extend a closed loan or qualify a different batch as the interrupted one.

* [Original timing](normal.jsonl). All six spears returned. Resident 3374 stood down at 4,823.10, harvested 80 food from field 3525 and delivered it to home hall 3442 at 4,853.35. This is a harvested load. The first wave's returning miller 5528 separately delivered two new batches of 24 cooked meat before the second attack.
* Resident 5529 still had 40 sheaves when handing in the spear. A new fish order delivered four cooked fish at 4,971.10. Later the same person mined 12 stone from quarry 3284 and delivered it to hall 3442 at 5,089.85. This was 18.25 seconds into the extension. The [before trace](before.jsonl) contains the unloading and store receipt but lacks the extraction events.
* Resident 5631 returned a spear at 4,953.85, took a wood job and was armed for a hunt at 4,955.10. The observer treats rearming as the end of continuous civilian work. There was no new attack order here. The hunter later carried 29 food plus hide and bone. No ready meal is attributed to that catch.
* [Second raid during cooking](meal.jsonl). The second attack waited 10.25 seconds for active cooking. No worker, store or recipe was selected for the village. All ten spear loans returned. Both 3450 and 5528 delivered their original interrupted orders, 24 cooked fish each. This run also has fresh deliveries by returning workers.

**Neither full scenario passes.** In the first run, none of the original interrupted projects delivered ready food. In the second, the casualty check caught the death of spearman 2940 during wave seven. His last recorded reason was a woolly mammoth attack. The replay now reports the lost people and sites and retains the failure at the end so the recovery can still be observed. A wave without borrowing also fails with a distinct explanation. No loss, meal, delivery or weapon requirement was relaxed.

## Scope and next step

The two new observation calls report each actual increment from harvesting food or excavating a seam for any society. Sheaves stay separate. Inventory, planner goals, combat, controls, New Game settings, graphics and saves are unchanged. This is evidence of workers producing food without another click. No gameplay change was published to 8126 and owner review remains open.

Next reproduce 2940's route and encounter and verify whether automatic duty sent that person toward wildlife. Keep the all-cause loss check. Track the auto-hunt transition separately from a combat recall. C00 remains open.

## Checks

The [test comparison](checks.txt) includes the failing extraction regression before the fix. The wider mining and defense run passed 63 of 66. The same three failures reproduced on clean 93245037 in the four mining suites, covering prospect flags, settlement discovery and quarry placement. The [final field and cargo tests](fields.txt) passed 17 of 17. [TypeScript, local build, worker smoke and isolated Chrome](build.txt) used a disposable campaign. Chrome exercised New Game, Expansion, save and Continue.

Use Node 22.15 and the disposable snapshot identified above.

```sh
export NODE_OPTIONS=--experimental-strip-types
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-two-town.mjs .play/return25/continued.json --follow-work --cargo
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-two-town.mjs .play/return25/continued.json --follow-work --cargo --during-meal
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-cargo,defense-work-trace,field-delivery,post-defense-towns}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-cargo,deep-mining,defense-work-trace,mining-discovery,post-defense-{construction,production,reload,towns,work},production-delivery,quarry-area,quarry-return-range}.test.mjs
```
