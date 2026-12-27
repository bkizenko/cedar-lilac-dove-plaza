# Dec 27 Food caravan receipts after Continue

The prior three-year replay reopened offer 2483 with actor 2302 carrying 40 food. The follow-up uses the same naturally grown Normal Rapid island, seed 123456 and Full Auto, and allows a fourth year for the caravan’s return. It traces only that first observed needs-based food shipment.

The verifier records each distinct receipt by ID. Loading records physical custody. The partner receipt records goods received, and the home receipt records the returning payment. At a terminal outcome the summed receipt quantities must match the native delivery counters, both escrow amounts and carried lines must be empty, and neither a carrier nor an escort may remain assigned to the trade. The terminal state goes through the same strict save and Continue checks as a seasonal checkpoint.

On `ced8c2b9`, the trade completed exactly 40 food for 13 stone. The four receipts below all belong to offer 2483 and carrier 2302.

| Receipt | Simulated time | Event |
| --- | ---: | --- |
| 2498 | 1,200.70s | Carrier loaded 40 food for society 4 |
| 2592 | 1,470.83s | Society 1 received all 40 food at its hall |
| 2593 | 1,470.83s | Carrier took the 13 stone payment |
| 2660 | 1,695.90s | Society 4 received the 13 stone at home |

Continue preserved the outbound load at 1,225.35s and the returning offer at the next seasonal checkpoint after payment. At the extra terminal checkpoint at 1,705.50s, the balances matched every receipt. There were no refund or loss receipts, no remaining cargo in the offer, and no remaining assignments to it.

The 18 strict checkpoints ran through 2,405.23 simulated seconds. The village had 16 residents after seven raid waves, with 336 litres delivered and 1,149.44 units of edible food produced. One wildlife and one combat death were recorded. This is one automatically played seed.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/campaign-seasonal-reloads.mjs 123456 4
```

The legacy fractional offer remains a separate compatibility control. The natural planner uses whole quotes. Both checks run in disposable games.

The six legacy controls passed on Node 22.15.0. The committed fractional quote still delivered exactly 20.670208790925358 food for 12 wood across strict checkpoints. Cancellation, hostility and carrier loss remain distinct outcomes.

## Follow-up

1. C00 retains priority when the original two-town checkpoint is available.
2. For V01, verify a copied mature named save and its protected slot through a guarded update on the target Mac. Compare the actual restored identities and both slot contents.
3. Use the existing loss controls to choose a separate natural shipment replay that actually loses cargo. Follow the resulting dropped lots through recovery once and retain the original owner and store receipt. The current natural shipment completed without loss.
