# C00 · Where the food went after a raid

In a controlled village, a worker standing at x = −2.99 delivered 10 berries to a warehouse at x = 1. The two halls were at x = −70 and +70. The [old local food report](boundary-before.txt) credited the left hall because the worker stood on that side of the boundary. After b571bf74 the [right hall receives all 10](after.txt). Both runs added exactly 10 to the shared pantry.

## Receipts

On cb787082, [the journal lacked the destination](base.txt) even after a shipment to a different hall. Since d1eab6a9, existing cargo entries include the receiving building ID on ordinary returns, recalls, recovered goods, coastal deliveries and rival missions. A camp has no building ID. Old entries remain valid and cannot qualify a new town. The journal remains capped at 256 entries. A building can subsequently change hands or disappear.

Eligible food receipts now use the actual receiving point for local food flow, including return visits. The same rules for raw grain, fish, mixed lots and trade still apply. Towns share the society’s stores. The change assigns local food activity to a hall without creating a separate inventory.

The growth study reads new entries in order. It requires a living adult civilian working near their own hall and a completed hall, warehouse or cornerstone in that same village. It uses the village boundary from the realm view. A person standing on their home side of a border cannot qualify the town by unloading over the line. Each receipt keeps the exact store, actor, resource, time and amount. Existing population, attendance, freshness and checkpoint requirements still apply.

## Checks

[58 checks passed](final-suite.txt) on b571bf74. In manual and Auto games all 12 spears returned after both attacks. Each town received 40 food from a former defender after each wave. The first receipts went to warehouses 2779 and 2793, the second to halls 2778 and 2792. Separately, resident 4051 walked 10 wood from town 4044 to 4043 across a reload. The receiving town recorded the load once.

Reproduce on Node 22.15 from the repository root.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-grow,simulation-events,town-material-presence,post-defense-towns,post-defense-reload,stolen-cargo,coastal-trade,rival-operations,settlement-economy,command-execution-native,visitor-cache-trade}.test.mjs
```

[Typecheck and builds](gates.txt) passed. The [hosted build](production.txt) loaded 13 chunks and the [local build](local.txt) loaded seven. [Isolated Chrome at 1280 by 720](browser.txt) started a fresh game, saved and continued with the same seed, five residents and zero simulation or page errors. Combat and cargo were tested in the simulation.

## Design and remaining work

Boris should see a border warehouse's food counted in the receiving town's local report. The change uses the same delivery rules for all societies and leaves the existing exclusions intact. No change to the rules for choosing work, material costs, new-game defaults, Auto, art or controls. The optional field needs no save migration. No deployment, private village access, Lab changes or gate credit.

The two test towns were built for the replay. Next, follow a naturally grown village through attacks, recording a named defender's saved job, weapon loan, physical return and new local delivery together. The [earlier one-town campaign](../defense-raid-continuation-dec24/README.md) cannot establish all four facts. Two naturally grown towns under repeated attack and owner review remain open.
