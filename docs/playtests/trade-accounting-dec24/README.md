# Trade, construction and production across Continue

Source 010176e6 and e3f7bfa9. Tested from 368aec29 on Node 22.15. The Mac release on 8126 remains 73021bda, release 2026-12-24T23-55-18-439Z. No personal saves, campaign or Lab were opened.

## What the balances showed

[Six failures before the changes](base.txt) exposed three separate effects.

* The land trade comparison found two more gold in stores. The two nearby societies had mined it. The test now includes gold still in the ground, alongside stocks, cargo, refunds and parcels. Funded huts also count towards the timber balance. The tests keep checking the exact exchanges at every save boundary.
* Reopening within the same five-minute production period paid the workers again and repeated their output. In a controlled replay a single reload spent another 58 food and 4 iron, removed one more gold and six tin ore from the ground, and repeated steel and rope production. Five independent counters now live in the save for regional pressing, tin, other resource production, steel and optional flint. They preserve existing rates and eligibility. Older saves lack these counters, so each system reviews once on its first eligible tick. Invalid counters are discarded individually. A replay checks three reloads, the next scheduled period and the beginning of a game.
* A port that started with 220 logs paid 80 for two huts and 40 for a dock. The remaining 100 was correct. A growing village on a treeless bank can run out of surplus before it can export. The original growing start now checks those real payments and reloads the dock. A separate voyage test starts eight adults with two huts, defers births and keeps the same food, stone and timber. No inventory is replenished during the voyage.

## A missed departure

In the housed scenario the sole free worker physically returned to load the new boat, then left on unrelated work before the next 90-second review. [Replays](arrival.txt) show the missed window and the launch after the fix.

Arrival gives that builder one chance to load that commissioned hull through the same checks as a regular voyage. A pending route, existing water bargain, service order, insufficient supplies or lack of surplus still prevents dispatch. A failed attempt releases the builder and leaves the usual review clock alone.

The builder paid 40 logs for the dock, 40 for the boat and 8 for a workshop. The boat took 12 wood to the other society and brought 7 stone home, leaving 120 wood. It launched once. The same person walked to the cache, loaded the hull and returned. A separate case checks the absence of surplus and an existing water offer. No free hulls, lower reserves or changes to normal growth.

## Verification

- [61 trade, production and save checks](tests.txt), [six resource and old-world checks](extra.txt) and [11 autosave checks](autosave.txt) passed. Typecheck and both builds passed [together](gates.txt). [Production](production.txt) loaded 13 chunks and [local](local.txt) loaded seven.
- [Isolated Chrome at 1280 by 720](browser.txt) saved and continued a generated village with the same seed, five residents, four current review periods and no simulation or page errors. This verifies the production bundle locally. Owner review on a published build is pending.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{coastal-trade,trade-needs,production-reload,coastal-strategy,land-trade-carriers,save-store,trade-food}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 --test-name-pattern='rival smiths|tin is a regional|rival pressing|three settlements|old save without lodes|flint is a trade good' scripts/{ages-early-bronze,ages-late-steel-arms,trade-ui-regional,three-harvests,ladder-a,age6-flint}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{autosave-snapshot-packing,autosave-worker-payload}.test.mjs
```

The production changes apply to all eligible societies by default, including player tin where eligible. Optional rival flint remains off by default. Rival captains use actual demand, physical reach, free labor and stock beyond home reserves. No new colors, materials, shapes or controls. Boris should see stable production across Continue and new trade boats leaving when the builder and goods are together.

Next, replay the three rival exploration cases around outbound supplies, lost hulls and paid service. Then revisit first-winter defense and the two cargo recovery fixtures.
