# Ambushes on trade roads

Source 731d1041 and 6efaa4a5. Integrated the larger shipment work from 42563408 at 9cc6fe37. The local release stays on 73021bda. No campaign, Test Lab or personal save was opened.

A raiding party used its village assault movement on the way to a hiding place. It spread out, shouted and ran before there was a carrier to catch. A fleeing porter could also move away after a raider reached them in the same turn. [The original replay](baseline.txt) failed to take any of the eight logs.

Road parties now walk directly to their waiting place and save the run for an exposed carrier. They check the same 2.2 metre contact distance both before and after a step. This leaves the existing speed, stamina, civilian escape, guard interception, party size, time limits and cargo limits in force. Pursuers prefer different loads when possible. Their choices are temporary and recalculated after reload. A band skips sheltered carriers and peoples with a current paid guarantee. It cannot replace a load it already holds with another one.

## Evidence

- [Band suite](bands.txt) passed 13/13 on 6efaa4a5. The original escape scenario now transfers real wood, retains the owner, withdraws and closes the raid. Further scenarios cover a guard, a paid people, shelter, a pursuit across reload, two porters, expiry and contact during movement.
- [Cargo checks](cargo.txt) passed 14/14. A paid outbound trade interrupted by robbery keeps each food kind between the thief and the porter after loading a saved game. Other checks include parcels, retrieval, cancellation and larger cartloads.
- [Production](finalprod.txt) loaded 13/13 chunks and [local](local.txt) loaded 7/7 on 6efaa4a5. [Isolated Chrome](finalbrowser.txt) at 1280 by 720 started, saved and continued a generated village. A separate controlled scenario in that bundle went from waiting to retreat with eight logs and the original owner recorded. [Gate status](gates.txt).
- After the concurrent carrier change, [three carrier checks and nine ambush and trade checks](joined.txt) passed together at 9cc6fe37, along with [typecheck](joinedtype.txt). The browser run predates that merge.

Reproduce on Node 22.15 from the game root.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/raider-bands.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 --test-name-pattern='an ambush interrupts|interrupted unpaid loading|dead food caravan|reassigning one|land escrow above|a parcel larger|a finite parcel|the owner’s nearest|two units claiming|save and reload in the middle|bounded pursuit|simultaneous parcels' scripts/{trade-needs,stolen-cargo}.test.mjs
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/land-trade-carriers.test.mjs
```

## Outstanding checks

A [wider run](tests.txt) on 731d1041 reported 110 passes out of 115. The missed contact was subsequently fixed and replayed above. Three land trade balance comparisons also failed on [unchanged 56395e8d](baseline.txt) with exactly the same two extra gold and 40 or 80 fewer wood. Trace production and building payments alongside coastal trade before changing any expectations.

The remaining file was stopped after four minutes. A [diagnostic copy](bounded.txt) of the cargo tests failed fast if a step advanced no game time. The zero-adult fixture loses at 0.1 seconds and its original loop waits forever. A second case expects a neutral thief to die. Both also fail [before these changes](basecargo.txt). Eight other cases passed in the diagnostic copy. Keep both cases open. Check the loss condition and hostility rules before repairing their setups. No tracked test was disabled.

## Design review

Player and rival carriers use the same rules. Any road band in a normal new game with active raids and qualifying foot traffic uses this behavior. Bands seek supplies, compare available loads and distance, and leave after theft or when the opportunity expires. No new visual materials, controls, saved fields or settings. Boris will see raiders wait beside a trade route, chase passing goods and flee with what they took. Owner review in a published build is pending.
