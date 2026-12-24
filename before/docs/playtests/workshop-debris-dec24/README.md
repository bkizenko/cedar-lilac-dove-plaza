# Dec 24 · Recover workshop goods before clearing debris

The Town Hall's Clear debris action now tells you to send a worker when real workshop stock is still in the wreck. Order a worker to the wreck, then clear it once they have picked up the last goods. The goods stay with the carrier until delivery.

[Baseline](baseline.log) reproduces the original command accepting clearance while finite stock is still recoverable. The [native regressions](regressions.log) use a reachable destroyed workshop. A worker walks there, takes two bone and two cordage, then carries them home after clearance and a strict save/reload. Village stock rises only on delivery. Reclaimed rubble can still be cleared without issuing stock, and existing dismantling, capture and legacy-store cases remain covered.

The owned Town Hall action and the warehouse custody rules apply in a plain game with Auto work off. Rival recovery is outside this change. The safeguard measures stock physically left at that ruin. It adds no saved fields, models, colors, costs or controls. Existing action feedback gives the remedy. The [initial build](build.log) used 7dfd177b. The [latest-main integration check](integration.log) includes the 04b8eba5 worker assignment optimization. Mac and browser verification of this batch are pending.

## Next evidence

1. **C00 natural two-town defense.** The read-only audit found that [the growth probe](../../../scripts/defense-grow.mjs) never enables Expansion focus, which is separate from Full Auto. Use the existing `town-focus` command with Expansion, require occupied halls with local deliveries, and attribute post-raid deliveries and conserved weapons to the same defenders after repeated naturally scheduled waves and a strict mid-return reload. The staged two-town regression and checked-in single-town saves cannot close this case.
2. **Cargo loss after salvage.** Extend the finite-goods witness to the carrier dying after pickup and before delivery. A new carrier should recover the same goods at the death site once through reload, or the game should identify the specific custody rule that lost them. The debris fix cannot prove this case.
