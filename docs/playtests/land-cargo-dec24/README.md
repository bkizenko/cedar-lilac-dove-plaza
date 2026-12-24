# Keep an interrupted land caravan from charging for missing cargo

Dec 24, 2026. Reproduced on `78581ea1b233f6703adec716c91bb20aafb07051`. Reapplied and retested on `0dc9bd5d5fab02555ae7ba90f4f8271e89498ab7` after the terrain and simulation merge.

In a generated two-town trade, two carriers load a finite wood shipment. An order reassigns one with part of that wood still on the body. Before the fix, the survivor physically reached the partner and collected the entire reserved stone payment. Interrupting one carrier before loading also left both sides' goods in escrow. Both failures are in the [raw baseline](before.log).

The land trade executor now cancels an unpaid shipment when a carrier is interrupted. Remaining cargo physically returns. The partner gets a single escrow refund, the redirected carrier keeps both its cargo and its new order, and nothing is delivered to the partner. If nobody has loaded, both reservations return immediately. The regression reopens the interrupted trip with strict save validation and checks stocks, cargo, payment and refund receipts after return. The trade rules are shared by player and rival societies. The lead reproduced and verified the result, and a read-only specialist traced custody and the size limits.

## Results

[Raw focused tests](tests.log) passed all 18 checks, including legacy fractional food, exact paid return, armed escorts, carrier death, unsupported voyages, and the two new interruption regressions. Typecheck, the Node 24 development build and bundle smoke passed on the final base. The production source passed lint. The test file reports the same two existing errors and three warnings on both the base and candidate.

## Next large-deal work

1. Design persisted trip and residual cargo accounting before lifting quote limits. The existing land contract holds one caravan of up to three carriers. Check saved reservations after a later trip is interrupted and after a carrier fails to return. Coordinate with the sea lane before sharing any cargo records.
2. Separate the aggregate food reservation from the per-body food limit. An agreement for more than 200 food should be able to occupy several legal body loads with exact food types. Verify mixed and legacy fractional food across reload and refunds. Coordinate quote and pricing changes with worldlife.
3. Keep C00 open for repeat raid evidence from naturally grown towns. Keep the Mac release pinned to `9f71421` until integration approves a new release. This runner cannot reach port 8126. No acceptance or performance measurement changed.
