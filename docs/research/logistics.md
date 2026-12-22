# How autonomous towns can keep a promise through a bad harvest

Research notes for [The last grain boat](../CAMPAIGN-PLAYTEST.md) · 21 December 2026

**Teach the harbor steward** to tell the difference between food on the shelf, fish already promised and a boat that might arrive before winter. A full fish shed can still mean hungry households if every basket has been sold abroad. Let the player see the departing crew, change next season’s export allowance or pay to use an alternate quay. Measure whether each choice changes who eats, which jobs stop and who earns another contract.

## Evidence and scope

Nine source inspections, five upstream test files read and six external issue reports read. The GitHub links pin the inspected code and tests. Each date links to the commit inspected and indicates repository activity only. Stars are rounded where GitHub rounded them on the project pages. They indicate public interest. Player counts, production adoption, performance and balance were unavailable. An issue documents someone's experience at the time of filing. It may have been fixed and its cause may differ from the nearby code. No upstream game or test suite was run.

| Repository | Stars observed | Inspected commit date (UTC) | Source header or license file |
|---|---:|---|---|
[widelands/widelands](https://github.com/widelands/widelands) | 3.2k | [2026-12-21](https://github.com/widelands/widelands/commit/02beb92341abb57ce30e60d7153e908531d36c4b) | [GPL-2.0-or-later](https://github.com/widelands/widelands/blob/02beb92341abb57ce30e60d7153e908531d36c4b/src/economy/economy.cc#L1-L18)
[unknown-horizons/unknown-horizons](https://github.com/unknown-horizons/unknown-horizons) | 1.6k | [2026-12-21](https://github.com/unknown-horizons/unknown-horizons/commit/b5b7cbf2502ea9b64a4018038484d0de5a10b113) | [GPL-2.0-or-later](https://github.com/unknown-horizons/unknown-horizons/blob/b5b7cbf2502ea9b64a4018038484d0de5a10b113/horizons/ai/aiplayer/resourcemanager.py#L1-L18)
[FreeCol/freecol](https://github.com/FreeCol/freecol) | 737 | [2026-12-21](https://github.com/FreeCol/freecol/commit/1d382ac14210540dbd5443112ee0440c7f43c556) | [GPL-2.0-or-later](https://github.com/FreeCol/freecol/blob/1d382ac14210540dbd5443112ee0440c7f43c556/src/net/sf/freecol/server/ai/AIColony.java#L1-L18)
[OpenTTD/OpenTTD](https://github.com/OpenTTD/OpenTTD) | 8.6k | [2026-12-21](https://github.com/OpenTTD/OpenTTD/commit/733b5b92089726f9a06a69172e1bd2ab64443298) | [GPL-2.0-only](https://github.com/OpenTTD/OpenTTD/blob/733b5b92089726f9a06a69172e1bd2ab64443298/src/linkgraph/mcf.cpp#L1-L18)
[endless-sky/endless-sky](https://github.com/endless-sky/endless-sky) | 7.8k | [2026-12-21](https://github.com/endless-sky/endless-sky/commit/ceebef9f96f3b1216286c3b48338dec5017412fa) | [GPL-3.0-or-later](https://github.com/endless-sky/endless-sky/blob/ceebef9f96f3b1216286c3b48338dec5017412fa/source/System.cpp#L1-L18)
[Anuken/Mindustry](https://github.com/Anuken/Mindustry) | 30.2k | [2026-11-18](https://github.com/Anuken/Mindustry/commit/19a0f40d44514f4802a8b79770456e7e32e34da0) | [GPL-3.0 text](https://github.com/Anuken/Mindustry/blob/19a0f40d44514f4802a8b79770456e7e32e34da0/LICENSE#L1-L18)
[OpenRA/OpenRA](https://github.com/OpenRA/OpenRA) | 18.0k | [2026-12-20](https://github.com/OpenRA/OpenRA/commit/858393b16c9510b799ed183bdbea8d15aadd420f) | [GPL-3.0-or-later](https://github.com/OpenRA/OpenRA/blob/858393b16c9510b799ed183bdbea8d15aadd420f/OpenRA.Mods.Common/Activities/FindAndDeliverResources.cs#L1-L18)
[simutrans/simutrans](https://github.com/simutrans/simutrans) | 112 | [2026-12-20](https://github.com/simutrans/simutrans/commit/ba2d7615c20341a889f854e6d00f32e6f3e50803) | [Artistic License](https://github.com/simutrans/simutrans/blob/ba2d7615c20341a889f854e6d00f32e6f3e50803/LICENSE.txt#L1-L18)
[yairm210/Unciv](https://github.com/yairm210/Unciv) | 11.8k | [2026-12-19](https://github.com/yairm210/Unciv/commit/973cec361b11355ef1f4f1b6a572b35ce6e88ae4) | [MPL-2.0](https://github.com/yairm210/Unciv/blob/973cec361b11355ef1f4f1b6a572b35ce6e88ae4/LICENSE#L1-L18)

All reuse decisions below concern game rules and testing strategies. Keep the Hearthwild implementation original. No third-party source, graphics, data, music or dependencies are proposed. File licenses are recorded for provenance. Other parts of each game, especially assets, may have different terms.

## Hearthwild baseline

- [Needs and offers](../../src/game/tradeNeeds.ts) already compare surplus and shortage, consider repeat offers and validate the known destination and land access. [Coastal trade](../../src/game/coastalTrade.ts) has its own journey. Keep the physical carrier and the route-specific settlement rules.
- [Food lots](../../src/game/tradeFood.ts) and [loading](../../src/game/tradeLoading.ts) preserve provenance. [Trade reservations](../../src/game/tradeReservations.ts) remove seller inventory from spendable stock for an existing kind of deal. Reusing that subtraction on a forecast would debit the food twice. Trace the particular journey’s holder at every transition before extending it.
- [Steward review](../../src/game/realm/steward.ts) already budgets one policy review per step and can file a report linking to a place. Its food check takes the game as input. A regional warning needs an explicit definition of which stores a particular hall can reach. A team total alone can hide a stranded port.
- [Three harvests](../../scripts/three-harvests.test.mjs) gives a reproducible comparison. Seed 123457 yields six jars of oil and six of wine in two different settlements, four spare of each. A damp settlement needs two of each and can press wine after real fruit arrives from a suitable remote plot. The fixture manually places the picker and delivers the fruit. Autonomous contract completion remains a separate test.

## What to borrow

### 1. Widelands — dispatch scarce goods once

[Candidate search](https://github.com/widelands/widelands/blob/02beb92341abb57ce30e60d7153e908531d36c4b/src/economy/economy.cc#L782-L857) uses a cheap aerial distance screen and then obtains the actual route cost to a source flag. [Dispatch](https://github.com/widelands/widelands/blob/02beb92341abb57ce30e60d7153e908531d36c4b/src/economy/economy.cc#L914-L978) uses cost when prioritizing requests and rechecks that the request and its supply still exist. Priority zero waits if stronger requests were present. [Issue 3080](https://github.com/widelands/widelands/issues/3080) describes a player seeing nearby stock passed over.

**Adapt** the two checks in [trade planning](../../src/game/tradePlanning.ts). Shortlist known suppliers by approximate accessibility. Verify the path and spendable lot immediately before sending a crew. Explain an apparent detour at the blocked ford using the extra travel time or missing capacity. A flood between planning and collection must cause a replan or a single release. Two requests racing for one lot must never dispatch it twice.

### 2. Unknown Horizons — ration future production

[Resource requests](https://github.com/unknown-horizons/unknown-horizons/blob/b5b7cbf2502ea9b64a4018038484d0de5a10b113/horizons/ai/aiplayer/resourcemanager.py#L139-L192) allocate rates by holder and production building, with a separate path for upstream production chains. [Quota refresh](https://github.com/unknown-horizons/unknown-horizons/blob/b5b7cbf2502ea9b64a4018038484d0de5a10b113/horizons/ai/aiplayer/resourcemanager.py#L396-L425) proportionally reduces lower priority assignments before touching higher ones. If protected work alone consumes the new capacity, lower priority work gets zero and protected shares shrink together. The [route GUI test](https://github.com/unknown-horizons/unknown-horizons/blob/b5b7cbf2502ea9b64a4018038484d0de5a10b113/tests/gui/ingame/test_traderoute.py#L34-L85) covers interaction. It does not verify quota arithmetic. [Issue 2219](https://github.com/unknown-horizons/unknown-horizons/issues/2219) highlights confusion over load and unload controls.

**Adapt** this on the steward’s review clock. Protect subsistence and seed before promising a share of the next catch. State what leaves and returns at each stop with actual quantities. For example, with six baskets protected and two buyers expecting two each, a forecast of eight gives each buyer one. A catch of four cancels both future shares and raises one local scarcity decision. Existing loaded cargo keeps its owner. Test both cuts, recovery and a mid-review reload.

### 3. FreeCol — weigh a full store against a shrinking harvest

[Colony exports](https://github.com/FreeCol/freecol/blob/1d382ac14210540dbd5443112ee0440c7f43c556/src/net/sf/freecol/server/ai/AIColony.java#L740-L806) in the branch without a customs house drop local candidates with negative net production and give extra transport priority to full loads and full warehouses. Both eligible export classes use the current count in the active calculation. The alternative subtraction of a reserve is commented out. [Builder allocation tests](https://github.com/FreeCol/freecol/blob/1d382ac14210540dbd5443112ee0440c7f43c556/test/src/net/sf/freecol/server/ai/AIColonyTest.java#L212-L248) consider missing raw material tiles. Evidence for this specific export behavior is source inspection only.

Keep Hearthwild’s [rival reserves](../../src/game/rivalTrade.ts). Adapt the trend check to compare available food at departure and at the next resupply. Prefer urgent sale or curing of spoilable overflow only after the safety floor survives both checks. Test two halls with the same fish stock and opposite recent catches. The declining hall should hold back enough for the gap. Display the reason on the store or offer.

### 4. OpenTTD — the fastest catch and the cheapest timber

[Path weights](https://github.com/OpenTTD/OpenTTD/blob/733b5b92089726f9a06a69172e1bd2ab64443298/src/linkgraph/mcf.cpp#L286-L308) distinguish time-sensitive cargo from bulk distance and penalize intermediate stops. [Flow passes](https://github.com/OpenTTD/OpenTTD/blob/733b5b92089726f9a06a69172e1bd2ab64443298/src/linkgraph/mcf.cpp#L508-L585) first search short paths under a soft saturation target with a fallback to seed a route. The second pass assigns remaining demand on existing paths without that soft cap. [Issue 11722](https://github.com/OpenTTD/OpenTTD/issues/11722) describes a disputed split of cargo between stations. The complaint alone cannot establish that this solver caused it.

**Adapt** the cost distinction. Rank perishable fish by expected edible amount at arrival and timber by labor and capacity cost. Run the comparison on a bounded shortlist after a route changes. Keep actual hull and porter capacities hard. Defer a global flow solver. With a fast, small ferry and a slow cart road, measure which goods move first, crew time, spoilage and unserved demand. Queue excess freight visibly on the quay.

### 5. Endless Sky — market response with a limit

[Economy stepping](https://github.com/endless-sky/endless-sky/blob/ceebef9f96f3b1216286c3b48338dec5017412fa/source/System.cpp#L1091-L1145) computes exports from supply, retains a fraction of supply and adds random variation. [Price updates](https://github.com/endless-sky/endless-sky/blob/ceebef9f96f3b1216286c3b48338dec5017412fa/source/System.cpp#L1303-L1314) use a bounded, decreasing response to supply around the base price. [Issue 12103](https://github.com/endless-sky/endless-sky/issues/12103) describes selling more categories of cargo than the player intended.

**Adapt** diminishing returns for fresh local offers in [pricing](../../src/game/tradePricing.ts) after measuring current shortage effects. Keep the physical pantry authoritative and leave out random changes to supply. Protect accepted prices against changes while a carrier walks. Show both sides of the precise lot in [trade controls](../../src/ui/NeedsTradeControls.tsx). Test a second delivery after a glut, stale intelligence, the smallest valid partial fill and an empty hold. No free goods through rounding and no sale of unrelated stock.

### 6. Mindustry — share a bottleneck fairly

The router [probes before transferring](https://github.com/Anuken/Mindustry/blob/19a0f40d44514f4802a8b79770456e7e32e34da0/core/src/mindustry/world/blocks/distribution/Router.java#L63-L68) and [rotates its target separately per item](https://github.com/Anuken/Mindustry/blob/19a0f40d44514f4802a8b79770456e7e32e34da0/core/src/mindustry/world/blocks/distribution/Router.java#L102-L132) during automatic routing. It treats return to the feeding overflow gate as a special case. The [three-vault test](https://github.com/Anuken/Mindustry/blob/19a0f40d44514f4802a8b79770456e7e32e34da0/tests/src/test/java/ApplicationTests.java#L475-L501) checks that coal reaches each exit. Equal throughput and mixed-goods fairness are stronger properties than this test establishes.

**Adapt** per-good rotation solely to break equally urgent ties. Start with existing fulfilled receipts as history if they cover the necessary window. Deterministic ordering must survive reload. Three reachable halls requesting an identical bundle each should all receive one within three equal departures. A fourth, unreachable hall must not block them. If one hall faces imminent hunger, the urgency rule wins. Reassess the tie after it recovers.

### 7. OpenRA — the order survives unloading

[Find and deliver](https://github.com/OpenRA/OpenRA/blob/858393b16c9510b799ed183bdbea8d15aadd420f/OpenRA.Mods.Common/Activities/FindAndDeliverResources.cs#L52-L137) favors an explicitly ordered location, inspects queued work against configurable completion conditions, docks on a full load or a failed search with partial cargo and can move an empty harvester off the dock. [Issue 17499](https://github.com/OpenRA/OpenRA/issues/17499) describes a queued target left unfinished after an intervening unloading trip.

**Adapt** the distinction between the standing order and the trip needed to carry it out. Let a steward resume the promised fish run after an emergency unload. Retain the player’s cancellation or takeover through the next review. With a two-trip quantity, interrupt after trip one, close the landing and reload. Selecting the boat should reveal the remaining quantity, blocked destination and next action. Verify an unrelated queued order remains intact.

### 8. Simutrans — count inbound cargo against the destination

[Factory orders](https://github.com/simutrans/simutrans/blob/ba2d7615c20341a889f854e6d00f32e6f3e50803/src/simutrans/simfab.cc#L2462-L2486) require a minimum dispatch quantity. Some demand modes use a buffer and the older mode compares inventory and transit limits. [Receipt](https://github.com/simutrans/simutrans/blob/ba2d7615c20341a889f854e6d00f32e6f3e50803/src/simutrans/simfab.cc#L1775-L1803) decrements transit. The stricter just-in-time mode can discard excess production above the storage limit. [Factory tests](https://github.com/simutrans/simutrans/blob/ba2d7615c20341a889f854e6d00f32e6f3e50803/tests/tests/test_factory.nut#L89-L121) include climate constraints and [supplier links](https://github.com/simutrans/simutrans/blob/ba2d7615c20341a889f854e6d00f32e6f3e50803/tests/tests/test_factory.nut#L234-L268). Their presence does not establish overflow safety.

**Adapt** the inbound check, with cargo staying aboard when a quay fills. Count only the balance of unfilled storage after earlier confirmed arrivals. Derive it from existing journeys where possible. Capacity claimed at a destination carries no edible inventory. A harbor with room for six and two four-basket offers accepts four and at most two more if partial fills are legal. Cancel the first voyage and verify exactly four slots reopen. If a storm destroys the shed, offer another landing, a wait or a return. Any spoilage has to be recorded.

### 9. Unciv — explain a town's economy in place

[Trade yield](https://github.com/yairm210/Unciv/blob/973cec361b11355ef1f4f1b6a572b35ce6e88ae4/core/src/com/unciv/logic/city/CityStats.kt#L101-L112) gives a connected noncapital city income based on the two populations and modifiers. A [named breakdown](https://github.com/yairm210/Unciv/blob/973cec361b11355ef1f4f1b6a572b35ce6e88ae4/core/src/com/unciv/logic/city/CityStats.kt#L462-L469) retains trade alongside other sources. [Resource tests](https://github.com/yairm210/Unciv/blob/973cec361b11355ef1f4f1b6a572b35ce6e88ae4/tests/src/com/unciv/uniques/ResourceTests.kt#L27-L48) distinguish imported marble from local eligibility for an advantage and [check pillaged improvements](https://github.com/yairm210/Unciv/blob/973cec361b11355ef1f4f1b6a572b35ce6e88ae4/tests/src/com/unciv/uniques/ResourceTests.kt#L114-L129). [Issue 15726](https://github.com/yairm210/Unciv/issues/15726) reports implausible city totals.

**Adopt** the explanation pattern in [realm reports](../../src/game/realm/reports.ts). Keep payment tied to the actual exchange. Clicking a low-food signal should locate the waiting ship and reveal the arithmetic behind the hall’s ration estimate. An imported wine jar may satisfy a need. Growing grapes still requires a suitable plot. Break the connection, consume the last jar and reconcile the displayed balance against the pantry and cargo.

## Integration order and evidence needed

1. On a copy of the three-town fixture, record each owner, item lot, location, time, route, sale and loss. For every good, opening stock plus production must equal closing stock plus consumption and documented losses across all holders. Include goods in escrow, on a dock, carried or dropped exactly once. Count neither an expected catch nor empty inbound capacity as stock.
2. Allow two rival stewards to negotiate with the same information and safety rules available to the player. Compare a good catch, a failed catch and a flooded landing on the same seed. Record the first change in route, local work or quantities. A report without a changed action fails the intended gameplay test.
3. Buy access to another quay in one run. Keep independence and send porters uphill in another. Record winter food, time away from other jobs, cargo lost, debt and the next trading partner. Repeat with notices hidden and see if the blocked boat and labor shift remain discoverable. Aggregate routine successful deliveries. Reserve a prominent map signal for a consequential choice with a deadline.
4. Compare route checks per review, simulation time and memory at the same speed and camera with and without the new policy. Reload mid-trip, cancel, change ruler and remove the destination in separate runs. Preserve physical quantities, existing obligations and manual takeover. Keep any new persisted state optional and run migration checks against a disposable copy of the 132-person save.

These are proposed acceptance checks. Results belong in the playtest log after the scenarios actually run.
