# Reserve orders and captured inputs · December 23

Base `e5783e9691f9cd6b02c35450c3aa5fd412be58e9`. The sword reserve saw a unit of charcoal held in a captured hearth's buffer and stopped looking for fuel, even though that stock belonged to another society and a player hearth could make charcoal. A strict save and reload reproduced the stall. [Raw baseline](baseline.log)

The reserve now uses the same living-site ownership check when counting available stock and deciding whether to wait for buffered output. The foreign-buffer case starts a single paid charcoal batch at the player's hearth and leaves the captured stock intact. The owned-buffer control waits for collection, starts the sword batch and consumes the original fuel without paying for a charcoal batch.

    node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/iron-batch-orders.test.mjs scripts/production-reserves.test.mjs scripts/building-stores.test.mjs

[11/11 focused checks](regressions.log) passed, including the full Iron sword chain, strict reload, owned and foreign buffers, and legacy saves.

## Design and follow-up

- The ordinary Forge order still responds to its measured fuel shortage. Existing production, materials, payment and hauling rules apply. This is a correction to the player order queue. Rival plans and trade remain outside this change.
- Existing Forge controls and saves require no changes. A player can order swords when the only visible charcoal buffer belongs to a rival, and their available hearth can prepare their own fuel.
- Next reproduce destroyed versus deliberately recycled buffers through strict reload using `scripts/building-stores.test.mjs`. The current refund path treats both the same. The `dismantled` flag is also set by debris clearance and bridge replacement, so it cannot distinguish intentional recycling from an earlier destruction.
- Then verify civilization slot reuse. `resetSocietySlot` removes old sites, leaving buffers without a building. Legacy orphan records lack usable coordinates and ownership provenance, so avoid reconstructing them or sending them to the player. Coordinate this with Claude. These cases are distinct from the already-tested intact capture and returning maker.

The isolated Node 24 checkout passed typecheck, scoped lint with zero diagnostics, development build and [six bundle checks](smoke.log). Port 8126 refused the health check from this workspace. The latest Mac-confirmed release is 2026-12-24T03-09-25-169Z on 58ea50a. This commit awaits guarded Mac publication and browser verification. Frozen acceptance remains 37/98.
