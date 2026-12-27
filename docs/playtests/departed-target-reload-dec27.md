# Continue after a raider withdraws

A disposable Normal Rapid island with seed `123456` reproduced a strict Continue mismatch on `18136332`. At the fourth year boundary (2,405.233 simulated seconds), the active world still had rival leader 1886 pointing to `unit:2737`. The saved raid history showed that raider 2737 withdrew alive at 2,254.833 seconds. The raider was absent from the saved unit roster, so Continue correctly resolved the pointer to null. The live-versus-restored comparison failed on that field.

Frontier departure now compares the unit roster before and after the band's homecoming. It clears references only to units that actually left the map. The ordinary death sweep applies the same rule after accounting for bodies that must remain with physical cargo. The cleanup keeps the actor's order and the arrow's flight to its existing destination.

The focused fixture reproduced the stale pointer after both a frontier departure and a noncombat death. A third branch exposed an overly broad candidate cleanup. A raider who came back to an on-map camp was still the same live target. The final checks require that the camp return and its arrow target survive Continue and that a separate live target remains assigned.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test scripts/target-roster-reload.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/campaign-seasonal-reloads.mjs 123456 4 island
```

The matched native replay passed all 19 strict checkpoints, including the failing fourth-year boundary. All 18 checkpoint reports before that boundary matched the baseline exactly. The village had 11 residents after seven raid waves, with 264 litres delivered and 1,838.72 units of edible food produced. Offer 2434 survived the outbound reload, delivered 35 food to its partner and returned 24 stone to its home store. That shipment completed without a loss receipt.

All three target-membership checks passed. The wider save, frontier, raid, sea-return and projectile sweep passed 50 of 52 tests. Both failures reproduced with the unmodified main modules. `frontier-defense.test.mjs:86` reports terrain speed 1 where it expects 4. `hunting-projectiles.test.mjs:8` reports a projectile position of 4.6 where it expects 2. Both remain open.

The read-only review distinguished contract loss from a refund and identified the two unit-removal paths that could leave an orphaned reference. V01 still needs a native carrier loss or interruption with the finite cargo traced to recovery and a mature owner-approved Mac copy. The specific recovered case here was a departing raider. C00 retains priority when the original two-town `.play/return25/continued.json` is available. Acceptance remains 37/98.
