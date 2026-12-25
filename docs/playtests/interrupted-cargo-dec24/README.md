# Bulk cargo custody after an interrupted order

On `df1eb871`, a worker picked up four cordage, accepted a direct Move, and walked after strict Continue. When the worker died, no parcel appeared. The order had correctly ended the recovery trip, but that trip was the only record protecting the load. Also, at 64 live custody marks, a foreign finder took three unbanded pottery from the ground without retaining the original owner. [Both reproductions failed on unchanged source](before.txt).

A bulk pickup now records custody before moving the goods. Orders can still release the worker from the trip. When the marked worker dies, the existing physical drop mechanism uses the mark to return the same goods to the ground. If the custody table is full, a load that needs a mark waits on the ground. An owner's own carriers do not become pursuit targets. An older unmarked return can establish custody at interruption when a slot is available. The save format is unchanged.

The controlled scenes use exact amounts, live carriers, a real Move order, normal simulation steps and strict snapshot checks. This is evidence for the cargo portion of V01, with no gate credit. Recovery applies automatically to all societies already using parcel recovery. There is no new option, asset, unlock or panel. The only trigger is a real physical pickup or an older return with goods in hand. In play, a recovered load can be found where its next carrier fell even if that person was given a different task.

## Follow-up in priority order

1. Find or construct a legacy save with an unmarked bulk recovery in flight and a full live mark table. Prove custody when a new order interrupts it without rejecting the order or evicting anyone else's mark.
2. Trace a live interrupted finder unloading at a normal store, then picking up unrelated unbanded goods before the next sweep. Verify both deliveries and cleared provenance through Continue.

C00 remains in the Mac lane. The temporary defender fix has evidence from paid work and controlled two-town raids, with repeated natural mature two-town evidence still open. The Expansion fix removed an exile petition's spurious land-request delay. Neither the owner's active village nor the Mac release was changed by this verification.

## Verification

- [32 native checks](regressions.txt) passed across cargo recovery, corpse cleanup, land carriers and raider bands on `df1eb871`.
- Reintegrated without source overlap on `ff206426746a39a15a016edc897fe7ba1fbcc8f4`. [15 recovery checks](reconciled.txt) passed with the current and legacy cases, including a real Move, no friendly pursuit and the saturated foreign-finder retry. The older save in the legacy case has an active loaded return with no mark.
- A read-only specialist checked strict validation, legacy returns, normal delivery and the lifetime of marks. The adjacent tests above are ordered by risk of losing existing goods.
- [TypeScript](type.txt), [changed-file lint](lint.txt) with two existing warnings, the [hosted build](build.txt), and [13 bundle checks](smoke.txt) passed. The cloud checkout uses Node 24. The Mac and Node 22 live publication were unavailable here, port 8126 refused the health probe, and Chromium's executable was missing. No browser, rendering or simulation throughput measurement was made in this pass. Acceptance remains 37/98.
