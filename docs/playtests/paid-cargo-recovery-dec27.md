# Paid food cargo recovery after a caravan loss

On `e69810dc`, the seeded Normal Rapid island recreated land offer 2467 and its native carrier loss at 1,334.833s. The disposable export at the terminal checkpoint, 1,347.100s, held loss receipt 2556 and all 40 food in parcels 2552–2555. A fresh three-year run on `58e55a05` took a different path and passed 15 strict checkpoints. Its offer 2499 delivered 43 food for 24 stone. The historical export let the current code replay the same loss.

| Run from the same terminal checkpoint | Observed behavior |
| --- | --- |
| Before | Automatic recovery found eligible owner 1878 at 1,744.967s. Dispatch assigned parcel 2552, containing about 4.055 × 10⁻¹⁵ provisions. The resident walked there and carried that amount back to warehouse 2335. The three usable parcels still held all 40 food at 1,859.100s. |
| After | The same resident was assigned berries parcel 2553 at the same time. Strict Continue at 1,790.833s preserved the actual carried lot. At 1,837.767s the resident deposited exactly 15.785796182493085 berries at warehouse 2335. Receipt 19626 survived the terminal Continue and a further ordinary tick. |

The parcel tile was dry and walkable. The owner's hall and warehouse were about 127 m and 118 m away, within the existing 160 m cache limit. An eligible owner came within the existing 70 m worker limit before both dispatches. The fix applies the same 10⁻⁹ cutoff used to clear depleted parcels when considering unclaimed parcels for automatic pickup. A saved residue stays readable, and an existing claim keeps its original handling. Both focused controls reproduced the bad assignment before the fix. After it, they delivered 12 and 0.125 food respectively through Continue.

```sh
HW_RECOVERY_SECONDS=650 node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/cargo-recovery-replay.mjs .verification/paid-cargo-recovery/paid-2467.json 2553
```

The input is the disposable strict export from the original seed 123456 coastal-loss verifier, captured immediately after the first land-loss terminal checkpoint on `e69810dc`. The read-only specialist distinguished candidate eligibility, worker range, cache range and actual connectivity.

For V01 and M3-04, next trace fish parcel 2554 and tubers parcel 2555 through owner eligibility or a later actual pickup. Separately compare a reachable shore parcel and the earlier afloat parcel before changing recovery routing. Mature Mac verification and the original C00 `.play/return25/continued.json` remain open. Acceptance stays 37/98.
