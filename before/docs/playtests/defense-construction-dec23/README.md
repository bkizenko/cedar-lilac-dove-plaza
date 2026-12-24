# Builders returning from defense

On a plain new game a resident who borrows a weapon can now finish the same paid hut when the weapon is back in storage. The village pays for the hut once. A later Food order, a paused or removed queue entry, or losing the site takes precedence.

## Cause and scope

A paid builder lost the direct order when a temporary weapon changed their role. Even an existing queue was paused by ordinary mission cleanup during automatic stand-down. Before the fix the resident returned the spear but a hut on shared routes stayed at 12.07% completion. On legacy routes it stayed at 12.48%.

The existing village construction queue now remembers the ordered site at pickup and releases the work position. Returning from the alarm preserves an active queue. The existing dispatch checks handle access, funding, site validity and new assignments. New civilian orders during the loan pause the old queue. No extra equipment, materials or work during combat. No new save fields. A direct order already lost in a previous save cannot be reconstructed.

This covers player-directed orders in the existing village queue, enabled by default. Other societies retain their existing construction planners and physical weapon rules. No visual or material changes, new controls or layout changes. Acceptance stays at 37/98 pending owner play.

## Evidence

- [Before](base.log) on `9be5e36ac042b5c899bcf65a8cb901cc38244994` with the same nine new tests. Five failed, four passed.
- [Construction checks](builders.log) include all nine passing after the fix. Generated shared and legacy terrain, manual work, one builder, 160 wood, one spear, successful completion with 117 wood. Includes a real raider after pickup, a separate strict reload during the loan, and pause, removal, replacement and site loss. No live campaign used.
- 54 of 55 construction checks passed. The existing balanced timber collection test still fails after 240 simulated seconds. [Unchanged base replay](base-plans.log) also fails this one of eight cases. It starts with an unfunded plan, no alarm or loan.
- [105 related checks](regression.log) passed across defense, two-town recovery, orders, startup and saves. [Typecheck](typecheck.log) passed. [Focused lint](lint.log) reported 23 warnings and zero errors. Node 22.15. Logs omit machine paths and terminal colors.

Next verify repeated attacks in towns grown through normal play, then test paid production interrupted by a call to arms. Track the older unfunded timber plan separately with the planner owner.
