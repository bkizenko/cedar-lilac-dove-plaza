# Who gave the order?

Proposed field guide and playtest. [Simulation architecture](SIMULATION_ARCHITECTURE.md#decision-hierarchy-and-population-scale) covers the implementation. The [journal](PLAYTEST_JOURNAL.md) measures political recovery under alternating pressure.

## Three questions the player should be able to answer

| Question | Where to look in today's code | What a player should see in the hall |
|---|---|---|
| Did I delegate work? | [Autopilot](../src/game/realm/autopilot.ts) and [orders](../src/game/realm/orders.ts) | Who authorized this job, the applicable limit and a way to withdraw the instruction. |
| Is the town governing itself? | [Hall review](../src/game/settlements/runtime.ts) and [political choices](../src/game/settlements/decisions.ts) | A changed relationship, whether the levy stopped and which concessions remain possible. |
| Is this a different society? | [Secession](../src/game/settlements/secession.ts) and [relations](../src/game/societyRelations.ts) | Who owns the building and its stock now, which families stayed and whether a deal is possible. |

## A single place to test all three

Start with a loyal remote hall. Give a steward permission to repair a storehouse. Delete that order after the first repair. Then raise pressure on a test copy until the hall becomes autonomous. The building should still be identifiable, the canceled order should remain canceled and a political change should have its own history entry. Ask the player to explain why taxes stopped, then to find the person still directing repairs.

Branch at the last common checkpoint. In one run regrant a charter. In another let the deadline expire. Inspect the gate, grain, worker assignments, levy carriers and visible border after each branch. Use a third run with unseen rival land to check that reports never reveal hidden territory. When giving a reason for an unavailable action, distinguish a legal refusal from a missing tool, absent worker or blocked road. A stranded steward needs a route. A breakaway town needs a political answer.

The first two questions have isolated regression coverage. The combined scenario and the secession branch still need a witnessed playthrough.
