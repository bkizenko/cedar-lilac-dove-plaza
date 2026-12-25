# December 25 · Raw food delivered by a former defender

Base `6d780680bb5bd0f37494a3da5a0bdcc00a29ee89`. The existing native raid test changed a returning defender's assignment to Food, passed strict Continue, and returned the original spear. Its food receipt assertion failed at game second 234.7. Tracing resident 4862 through normal updates showed that work had already resumed.

| Main replay observation | Game second | Physical result |
| --- | ---: | --- |
| First raw-meat return | 53.7 | 32 raw meat reaches camp |
| Second and third raw-meat returns | 93.1 and 132.7 | 32 carried units on each trip, with existing spoilage and stock cap |
| Original test deadline | 234.7 | 40 fish on the return path, 7.61 m from its destination |
| Extended diagnostic only | 236.9 | 40 fish reaches camp with a recorded receipt |

The raw trips entered ingredient stock without appearing in the physical cargo journal. The earlier test therefore missed the first three deliveries. Its normal deadline remains unchanged. The extended trace was diagnostic only. This was an evidence gap in the post-raid witness, while the original mature village cooking failure remains open.

The physical unload now records the carrier, reached cache and meat quantity before clearing the load. Existing pantry receipts and nourishment still require prepared food. This applies to the player and rival societies. It adds no save fields, inventory transfers, route changes or policy changes. The original test also verifies that ingredient stock increased, so a journal entry alone cannot satisfy it.

## Verification

```sh
NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs \
  --test --test-concurrency=1 \
  scripts/{post-defense-reload,simulation-events,return-frontage,defense-retreat}.test.mjs
```

All 21 focused tests passed on Node 22.15.0. They include no receipt at a distance or with full storage for mixed cargo, one receipt at the physical warehouse, no pantry credit, and no duplicate after Continue for either society. The wider production suite passed four of eight with the same four failures on the tested change and the untouched base. They concern a concrete blocker assertion, an expected save rejection, the hide-yield expectation, and replacement of a lost maker.

Build and browser evidence is tracked in the [task bridge](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8072119126). The Mac checkout and original cooking checkpoint were unavailable. Port 8126 refused connection.

## Next C00 cases

1. Trace the interrupted working batch's missing hearth across strict Continue before considering a production change. The earlier native failure reported the same project at 17.728 seconds of paid progress and no valid workplace. Capture the exact hearth ID, health, owner, and presence on both sides of decode and at the first transition to lost. The fixture delays the state field, but the simulation reads the game instance timer. Trace actual damage before treating the fixture timer as the cause.
2. Recover the original two-town cooking checkpoint. Follow a renewed alarm during a finished meal return, then prove an actual ready-food delivery. The raw-meat receipt here gives a better way to distinguish resumed gathering, cookable ingredients, and edible output.

C00 remains open. The frozen count stays at 37/98. No usage meter was available. Two read-only specialists investigated the unload contract and the interrupted hearth, respectively. The lead ran verification sequentially.
