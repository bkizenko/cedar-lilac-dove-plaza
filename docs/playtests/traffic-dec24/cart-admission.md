# Route admission for loaded carts · December 24

A loaded cart at a clear short pass stayed still when shared route searches were reserved. An identical cart took a step when a normal search was available. A standalone check reproduced the failure on `0fbe70a3`. The direct-route budget formerly served walkers only.

Handcarts and draft carts can now use the existing fine collision check for short, straight segments. The direct budget is charged before the probe, and a successful probe supplies the same precise route as normal routing. Carts with obstacles still queue for a shared search. Bodies, terrain, cargo and the save format retain their existing rules. The policy applies to all societies and uses the ordinary travel order.

The fixtures use independent pairs and groups of carts in multiple passages on one map. A late start means more than five simulation seconds to advance a quarter metre. A stall after a start means a further five simulation seconds without a gain of that size. Trials stop on the final arrival or at 35 simulation seconds. The [unchanged main](cart-before.log) and [candidate](cart-after.log) each ran one sweep. Host times include native steering and separation plus the assertions.

| Travellers and terrain | By deadline, before → after | Carts that took over 5 s to start | Clearance time |
| --- | ---: | ---: | --- |
| 300, hillside | 300 → 300 | 0 → 0 | 25.35 → 23.30 s |
| 1,000, hillside | 1,000 → 1,000 | 220 → 0 | 29.10 → 25.05 s |
| 300, warehouse gaps | 259 → 252 | 46 → 42 | 35 s cutoff both |
| 1,000, warehouse gaps | 685 → 848 | 512 → 160 | 35 s cutoff both |

On the 1,000-person hillside, all 414 baseline stalls occurred before first progress, counting walkers as well as carts. The new run saw zero. Total stalls in the 1,000-person warehouse trial fell from 613 to 394, while stalls after first progress rose from 171 to 238. These fixtures measure route admission and movement. Mature game throughput and rendered FPS need separate measurements.

One read-only specialist confirmed why the direct queue excluded carts and checked that the new lane uses the same precise geometry and limit as ordinary routing. The new regression also proves that a wall and an exhausted direct budget can block admission.

The sequential [regressions](cart-regression.log) passed 51 of 52 checks, including strict post-raid reloads and bridge load ratings. [The same flood-scour assertion](cart-bridge-base.log) fails on unchanged `c5d7dbd6`. Changed-file lint reports the existing wardrobe expression error at `sim.ts:2166` and the same 22 warnings as unchanged main. TypeScript, the development build and [12 bundle evaluations](cart-bundle.log) passed under Node 24.

1. Investigate warehouse traffic after route admission. Start with occupied exits and in-motion spacing. Coordinate mixed soldier and carrier passages with the company lane.
2. Continue the assigned hunger seeds 2017 and 2028 from generated checkpoints. Check real food deliveries during and after alarms before attributing losses to a planner. Keep C00 open for repeated mature two-town defense.

The Mac release and independent browser results are tracked on [issue #4](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4). Acceptance remains 37/98.
