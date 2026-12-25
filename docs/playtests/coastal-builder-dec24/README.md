# When the only dock builder is away trading

Test revision 8553c3c1 on fddddcb8. No change to game rules or live saves.

[An earlier run](../sea-exploration-dec24/suite.txt) missed the 220-second deadline to start a hull. It recorded a generic worker or route failure. That log lacks the worker's activity. [Fifteen seeded runs](seeds.txt) with the original scheduling all paid the hull in time. Each numeric row gives the random seed, first commission time, hull payment time and number of changes in the builder trace. First review timing varied because this legacy world prepares the water grid in wall-clock slices.

The [controlled replay](focus.txt) reproduces the same missed deadline with a reachable dock. By scheduling the initial opportunity at 220 seconds, the normal 300-second overland visitor review falls between building the dock and starting the hull. Of eight housed adults, only the builder is free. That worker carries 24 food to the player village. The visit survives saving and loading, and the worker still has the food while waiting for a response. Both coastal reviews defer payment. At 440 seconds the visit is still active. The builder returns empty-handed at 479.5 seconds and starts the hull at the next review at 490.1. Timber falls from 180 to 140 and stone from 36 to 32. One project remains at the following review. This is one demonstrated cause of the delay. The historical worker's exact activity remains unknown.

The ordinary voyage keeps its original 220-second funding limit, active visitor clock, paid construction, physical exchange, strict reloads and checks for 12 logs out and 7 stone home. The tests now use a fixed random stream and compute the actual water grid before the first review and after the dock changes the shoreline. The [48 passing checks](suite.txt) also include separate coverage of incremental water preparation, visitors, ship classes and exploration.

## Reproduction

Node 22.15 in the repository root.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 --test-name-pattern='ordinary NPC opportunity|growing port|visiting builder' scripts/coastal-trade.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{coastal-trade,coastal-strategy,boat-classes,sea-hull-reservation,rival-sea-exploration,visitor-cache-trade,visitingtrader-first-visit,water-navigation-fixed-budget,water-navigation-preparation}.test.mjs
```

## Design review and next step

Only the test scenarios changed. They exercise a rival port trading with another rival by water and visiting the player overland. Every society retains its existing rules, New game defaults and controls. No changes to materials, balance, worker priorities, visuals, panel layout or save format. Boris will see no change in the pinned release. No Mac deployment, screen interaction, owner review or change to acceptance counts.

Next, recheck [the six priority-defense failures](../coast24-dec24/README.md) against current main, starting with labor reassignment after combat.
