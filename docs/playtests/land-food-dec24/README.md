# Reserve 225 food for two land carriers

Dec 24, 2026. Reproduced on `d3eac5b4ac6ce72686106dfb6e8707e687928244` and replayed on the newer main `351015ea2d88c024f38bf1fa861669e62e8ddc73`.

A village with two handcarts could physically carry a 225-unit mixed-food shipment. Accepting the exact older unquoted contract still reported that the proposer was short because the executor treated village escrow as one person's load. The test starts with a witnessed reachable partner and a generated save. [Raw baseline](before.log)

The land executor withdraws and validates aggregate food escrow at the trade-ledger bound. The allocator still respects each carrier's transport capacity and enforces the existing 200-unit maximum on an individual food line. Ordinary body, boat hold, and single-carrier withdrawal limits remain unchanged.

Two handcarts physically deliver 90 fish and 135 bread and return the agreed 120 wood. Escrow, travel and balances reopen strictly in every phase. A separate cancellation after reopening loading returns every food type and the full wood payment once. The lead reproduced and ran the checks. One read-only specialist audited escrow, body and water boundaries.

## Results

[Raw regression run](tests.log) passed 24 of 25, including both new checks, mixed and legacy fractional food, and cargo interruption. The existing Game.step conservation test reports the same plus 2 gold and minus 40 wood under an [unchanged base replay](base-failure.log). No assertion or fixture of that test was changed. Typecheck, production source lint and the Node 24 development build passed on both bases. All 13 bundle checks passed on the first base. On the newer base, both the [candidate bundle](replay-bundle.log) and [unchanged main bundle](base-bundle.log) fail at the same `useBandHooks` initialization from `src/game/bands/life.ts:142`. Main publication is blocked pending the raider lane’s fix.

## Next large-deal work

1. Coordinate worldlife's separate public quote limits and worked-food preference with this executor. The test uses an inherited unquoted contract because current integrated main cannot select these terms in its trade UI.
2. Use actual two-way capacity when choosing carriers. The current nearest-first order can bring foot carriers before free carts. Keep a home workforce and the existing boat handoff intact.
3. Persist planned and outstanding quantities for multiple trips. Test a disrupted second trip after successful first delivery, with receipt totals and remaining escrow preserved. Open items retain their acceptance status. No new FPS or simulation measurement.
