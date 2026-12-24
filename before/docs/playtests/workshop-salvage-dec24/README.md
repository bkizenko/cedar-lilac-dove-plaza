# Workshop salvage by a returning worker · December 24

On base `ff63f2114585f25b19a50bb2357609e76248e0a9`, a resident walked to the legal workshop wreck and stopped with empty hands. The ruined workshop's two bone and two cordage remained in a buffer unavailable to production. [Raw baseline](baseline.log)

A free adult who walks to a known ruin of their own village now picks up surviving workshop goods in the existing material cargo. They return by the existing supply route and can unload only at a reachable cache with room. No goods enter communal stock on pickup. The native test saves and reloads at the point the resident has both materials, then advances normal simulation until delivery. Revisit cannot duplicate the stock. A separate test keeps a loaded worker, cleared site and legacy buffer without a building from yielding a payout. The existing Ruins panel reports remaining workshop goods.

    node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/workshop-salvage.test.mjs scripts/building-stores.test.mjs scripts/neighbours.test.mjs

[27/27 checks](regressions.log) passed on the first base, including nine building stores checks, sixteen neighbouring world checks and both new salvage cases. [3/3 targeted checks](final-tests.log) passed after replaying on `0a3f7e89`.

## Design and boundaries

- The current ruins search is a player action. This increment recovers the player's own wreck stock through the same Move and Explore behaviors. The owner check avoids issuing a new appropriation rule. No new command, materials, save field, visual design, building control or civilization planning.
- The worker must be at the ruin, able to reach a cache, empty-handed and free of a saved work, defence, custody or construction commitment. The trip moves no more than eight units. Any surplus stays in the linked buffer. Cache-full handling uses the existing carry and capacity system.
- Expired, overbuilt, removed and orphaned sites cannot be used as salvage sources. Remaining quantities are preserved in the save. Ordinary non-parcel material losses on a carrier's death follow the existing material-loss accounting. No additional release gate is closed.

## Next

1. Check clearing a known workshop wreck with stock still in it. The existing clear-debris command removes the salvage destination. Decide how to report or retain the physically recoverable remainder without guessing at orphan coordinates.
2. Check a salvage carrier killed during return versus other physical material trips. Record whether the existing loss ledger handles each item class and decide whether ordinary material parcels warrant a separate change.
3. Verify society slot reuse transfers no inaccessible buffer to the player. Coordinate that work with Claude.

Final replay passed TypeScript, scoped ESLint with zero errors and 22 existing unused-code warnings, development build and [six bundle checks](smoke.log) under Node 24. The latest Mac-confirmed 8126 release is 2026-12-24T04-16-00-285Z on a1d3ad30. No access to that checkout or server from this workspace. The salvage change awaits guarded deployment and browser verification. Frozen acceptance remains 37/98.
