# Fractional food custody through Rob and Demand

On `c9173a84`, both contact commands reached a foreign worker and moved the numeric carry amount. The donor kept its original food-lot map, so both real command paths rejected the next strict save with `!validCarriedFood(u)`. The reproductions used a full Rob of 25.5 food and a capacity-limited Demand from 45.5 food. The cargo contained berries and fish.

The commands now share the existing typed food withdrawal and carry encoding. Both actors retain the exact quantities in their own hands. Strict Continue while returning preserves each load and its original custody. The acting guard physically unloads the transferred quantities at the existing hall, recorded once as a delivery. The capacity-limited donor still carries the fraction that did not fit. There are no new controls, planner changes, or save fields.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 --test-name-pattern='keeps both fractional' scripts/trader-interaction.test.mjs
```

A read-only specialist independently traced the unsynchronized Rob and Demand paths and confirmed that ordinary unloading and death already use typed cargo. Peaceful exchange is a separate Claude-owned path with a similar scalar transfer, and should be checked using a real fractional offer before changing it.

On the same integrated main, a further native replay of lost offer 2467 produced a later eligible resident, 3000. That resident claimed the berries at 2,869.967s and physically delivered 15.785796182493085 berries at 2,953.700s to warehouse 2335. The original fish and tubers remained unclaimed at the last observed dispatch, 3,288.633s. The replay clock subsequently stopped before the planned terminal checkpoint. This does not establish a fresh terminal Continue for those two parcels.

The next independent custody question is whether one eligible adult can safely recover multiple co-located lots from the same physical drop within the existing carry limit, without overriding a paid worker or another claimant. Establish other typed transfer paths first, including the peaceful exchange finding via the bridge. Original C00 and mature Mac evidence remain open. Acceptance stays 37/98.
