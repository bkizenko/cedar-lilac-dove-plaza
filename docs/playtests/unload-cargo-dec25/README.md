# Recovered loads end at the store

Base `69abac2cfa616cb7308325097f4d6979d8a5cfcf`. In a controlled replay, a villager collected another society's three pottery units with a raid-band tag. A direct Move ended the recovery trip. The villager delivered all three to the real store entrance through ordinary production delivery. When two unrelated copper ore units were then placed in the worker's hands before the next ownership sweep, the subsequent strict save, Continue and death attributed the ore to the pottery's former owner. [Baseline output](before.txt).

Ordinary bulk delivery now clears the ownership record after the last carried load reaches storage. A full store keeps the worker's cargo and record. When bulk goods are delivered and a scalar load remains, the remaining goods retain the original owner and raid source. Strict replay checks both quantities and ownership. This isolates the delivery boundary. It does not establish how often two loads change hands between simulation sweeps in a typical village.

The existing physical store check applies to all societies and needs no option or new control. The fix adds no goods, models, unlocks or saved fields. Completion of the existing delivery determines when custody ends. A villager's next load has its own origin.

## Follow-ups in priority order

1. Replay a foreign-owned legacy bulk return through captivity or allegiance transfer. Check the real actor, the available cache and the exact packet after Continue or death while prisoner duties retain control.
2. Check the ordinary scalar unload path when a marked resource and bulk goods are delivered in sequence. Its receiving-site and quantity records must remain correct, and the next independent load must have its own provenance. That path involves `sim.ts`, which is claimed separately.

C00's repeated natural mature two-town witness remains open. Mac profiling and the battle release candidate have their own issue #4 claims. This checkout contains no owner saves.

## Verification

[26 native checks](regressions.txt) passed for cargo, loose storage, and wounded-defender returns. [Six focused fractional-food checks](fractional.txt) passed on the same integrated source. The paid legacy quote delivered exactly 20.670208790925358 food for 12 wood across strict saves of loading, outbound, returning and complete. Cancellation, hostility and carrier death were also exercised. These are controlled save tests. Multi-year campaign acceptance remains open. One read-only specialist reviewed the shared store boundary and the evidence scope.
[TypeScript](type.txt), [changed-file lint](lint.txt) with four existing warnings, the [hosted build](build.txt), and [20 bundle evaluations](smoke.txt) passed. Cloud Node 24 was used. Mac Node 22, live publication and isolated browser measurements were unavailable from this checkout. Port 8126 refused the health probe. No new FPS or throughput measurement, no save changes, and 37/98 acceptance unchanged.
