# Land and coastal cargo loss through Continue

A disposable Normal Rapid island on `e69810dc`, seed 123456, passed 23 strict checkpoints before the loss witness ended at 2,692.90 simulated seconds. The world supplied its own people, hulls and goods. The same carrier, contract and cargo passed strict Continue before each loss. The resulting ground parcels and cleared assignments passed strict Continue afterward.

| Shipment | Native evidence |
| --- | --- |
| Land offer 2467 | Society 0 received 13 stone and paid with 40 food. Carrier 2241 retained the loaded food through Continue at 1,279.75s. The loss receipt at 1,334.83s records the full 40 food. Parcels 2552–2555 retained the exact provisions remainder, berries, fish and tubers from the carrier, all owned by society 1. The terminal reload at 1,347.10s preserved the four parcels, no remaining assigned carrier or escrow, zero food delivered and no refund. |
| Coastal voyage 2754 | Person 2311 took 12 wood from society 4 aboard hull 2379 for society 2. Continue at 1,978.57s kept the original load. After the crew was lost, the full 12 wood became parcel 3112 at 2,677.43s, with society 4 as owner. The terminal checkpoint preserved the parcel and zero delivery or return. |

The read-only audit also found an earlier natural case in the generated fourth-year checkpoint from `18136332`. Voyage 2660 lost actor 2242 with the hull still afloat. Parcel 2965 held all 12 wood under society 2 ownership. The recorded recovery reason was `unreachable`. The replay on `e69810dc` recorded `no-owner-adult` for the observed land and coastal parcels.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/campaign-seasonal-reloads.mjs 123456 5 island --coastal-loss
```

The land witness compares the carrier's lot quantities against the loss receipt and actual parcel increases. The coastal witness checks the added amount against the living carrier's load, including local parcel merges. Terminal strict reloads also compare active cargo ownership and the parcel ledgers.

For V01 and M3-04, the highest-value follow-up is an eligible owner carrying the naturally dropped land food to a real cache, with strict Continue during recovery and one actual deposit receipt. Separately, compare approach to the old afloat parcel and the newer shore parcel to establish which existing recovery routes are reachable. Mature Mac evidence is still pending. C00 remains first when the original `.play/return25/continued.json` is available. Acceptance stays 37/98.
