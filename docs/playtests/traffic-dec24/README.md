# Civilian traffic at bottlenecks · December 24

The resident separation pass could reverse a slow cart's entire forward step when it met another traveller. In the warehouse fixture the carts could traverse the corridor on their own. With six approaching in opposite directions, zero arrived in 35 simulation seconds on main. On the hillside, one of two opposing travellers stopped progressing for at least five seconds and the pass cleared in 33.35 seconds.

Friendly civilian walkers now give way when an opposing push would cancel most of a forward step. An unloaded traveller tries its right-hand side first. In single-file ground, both travellers can still advance through ordinary checked steps. Cargo, orders and finite gear keep their owners. Existing separation applies to armed units, combat orders and emergency defenders. The shared rule runs during ordinary movement and uses the existing save format. It applies to civilian traffic within each society.

In the focused fixtures all six carts cleared the warehouse gap in 17.15 simulation seconds, and the two rival travellers cleared the slope in 21.95 seconds. No traveller in either fixture met the five-second stall criterion. The tests check physical steps against terrain and buildings, unchanged carried amounts, right of way and the exclusion for temporary defenders.

## Population comparison

The 60, 300 and 1,000 actor fixtures run multiple identical bottlenecks in one 520-metre world. This isolates the shared route budgets and separation pass. One traveller counts as stalled after five simulation seconds without gaining a quarter metre along its route, including initial wait for a route. A run ends on the last arrival or after 35 simulation seconds. These are native movement fixtures. Company movement, town planning and rendered game performance require separate evidence.

| Actors and terrain | Arrived before → after | Stalled before → after | Last arrival time before → after |
| --- | ---: | ---: | --- |
| 60, warehouse gaps | 53 → 54 | 16 → 15 | cutoff → cutoff |
| 60, slopes | 58 → 60 | 30 → 0 | cutoff → 22.10 s |
| 300, warehouse gaps | 261 → 259 | 96 → 99 | cutoff → cutoff |
| 300, slopes | 253 → 300 | 150 → 0 | cutoff → 25.35 s |
| 1,000, warehouse gaps | 766 → 763 | 616 → 614 | cutoff → cutoff |
| 1,000, slopes | 580 → 1,000 | 700 → 414 | cutoff → 29.10 s |

Warehouse results are mixed at scale. The larger fixture still cannot qualify general congestion recovery. The hillside fixture's 1,000 travellers all arrived, with route-admission or travel stalls still recorded for 414. Host elapsed time is in the logs. Each scope ran once per arm, and solo timing varied between arms. Whole-game simulation speed and mature-world FPS need separate measurement.

Run the two focused fixtures and two policy checks with `npm run test:one -- scripts/traffic-bottlenecks.test.mjs`. Set `HEARTHWILD_TRAFFIC_SWEEP=1` for the population comparison. [Baseline output](before.log) starts from `2f69fb73`, with the same measurement fixtures and a shallower overlap in its separate right-of-way assertion. [Candidate output](after.log) contains the narrowed policy.

On `1a09c844`, the [wider run](regression.log) passed 25 of 32 checks, including strict post-raid reload and timber/food delivery, existing narrow-corridor routing, stationary holds and the war save journal. The [same seven failures on unchanged main](existing-failures.log) include six old defense assertions and one paid mill-carrier route assertion. Changed-file lint reported zero errors and the 22 existing warnings in `sim.ts`. Node 24 TypeScript, the development build and [bundle smoke](bundle.log) passed.

1. Investigate warehouse queues at scale. Separate delayed route admission, occupied exits and failed repathing before proposing another change. Keep player moves and paid carriers intact.
2. Reproduce soldiers and carriers sharing the same gap with Claude's company lane. Check that held guard posts and companies leave a lane under explicit orders. Mixed-society caravans, road widening and autonomous construction spacing also remain open.

37/98 accepted. C00 still needs repeated organic two-town proof. Mac and browser publication are tracked separately on issue #4.
