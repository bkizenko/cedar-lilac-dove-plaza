# C00 · When families can ask for land

An exile petition silently started the four-hour wait for a new land request. A second exile petition restarted that wait. The [controlled reproduction](checks.txt) measured 14,400 seconds when no family had asked for land. With the fix, a different group founds a town while the exile request is still open. Exile keeps its own ten-minute interval. A later exile leaves the genuine land timer alone.

## What happened in a new game

The [pre-fix study](study.jsonl) used Normal seed −1173128550 with Full Auto, Expansion and 128× speed on df1eb871, plus the first version of the observation fields. No grants or orders followed start-up. The clock below is in game seconds. Samples are about 100 seconds apart.

| Time | Hall residents | Beds | Expansion target | Free adults | Observation |
| ---: | ---: | ---: | ---: | ---: | --- |
| 3,689 | 8 | 23 | 19 | 2 | Both hall 3373 and the exile timer −1 recorded 3,609.6 |
| 5,533 | 10 | 23 | 19 | 0 | Both timers restarted at 5,487.4 |
| 6,657 | 20 | 23 | 19 | 0 | First sample over the threshold |
| 6,758 | 21 | 23 | 19 | 0 | No pending party, 120 wood against 40 base cost, 13,129 seconds of land wait left |
| 6,861 | 21 | 33 | 27 | 0 | New housing raised the target |
| 7,151 | 21 | 33 | 27 | 0 | One working town at the simulation limit |

The duplicate timer was an independent blocker. At both samples above the threshold, no adults qualified for the two-person minimum. The samples cannot tell us whether two were free between observations. This run cannot explain an older 28-person game without its ledger. The initial trace lacked petition motives. The matched timestamps, exile-only −1 entry and controlled reproduction identify the duplicate write.

[Resuming the disposable checkpoint](resume.jsonl) on d46cd7c4 preserved the old timers, population and journal cursor. The new observer includes petition motives, survey attempts, remaining wait and a food emergency reading only when already cached. Existing saves keep their old timestamps because a simultaneous legitimate land request cannot be excluded. Future exiles write only −1. No file migration.

## Verification and limits

[33 checks](checks.txt) on 4c081382 passed. Two older Expansion tests now provide a well, forage and timber on the cleared map, and the alarm test creates actual hunger. An empty map must leave a survey open without charging wood. Housing checks cover strain beyond the civic ceiling and the birth allowance introduced in 8c8d7d5a. The petition test checks the ledger and current reason before refusal.

[Build and browser evidence](build.txt) on d46cd7c4 covers type checking, both bundles and both workers. Isolated Chrome opened Village → Work → Expansion, checked that the first-hall message fit and was unobstructed at 1280×720, then saved and continued a new five-resident campaign. Wait and adult counts were exercised in game tests. No release, owner save or Lab change. Owner review and natural two-town defense remain open.

## Reproduce

Use Node 22.15 in the repository. Choose an empty temporary directory for the study. Exit 2 means the two-town target was unmet. The pre-fix capture predates the extra observer fields. Fresh campaigns on the fixed revision can diverge.

```sh
export NODE_OPTIONS=--experimental-strip-types
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{expansion-focus,defense-grow,settlements-hearth-cap,settlements-volunteers,settlements-pioneer-site,food-guard-starvation}.test.mjs
mkdir -p .play/expansion-replay
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 .play/expansion-replay/qualified.json 372 7150 --partial .play/expansion-replay/segment.json
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 .play/expansion-replay/qualified.json 60 7160 --resume .play/expansion-replay/segment.json
```

## Design review and next work

The change applies to the player's ordinary settlements with petitions enabled. Rivals keep their own expansion system. No new controls, graphics, materials, resources or orders. The existing focus status uses the actual housing, large-town limit, availability and timing rules. Boris can see when a town lacks free adults or is waiting to ask again.

Next, profile the five-person M1 game for Claude on an isolated port. Then run a fresh post-fix campaign and inspect free adult commitments during the first qualifying interval. Require 24 people, two occupied halls and local deliveries before testing their defense. Acceptance count unchanged.
