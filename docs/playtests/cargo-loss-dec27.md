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

## Voyage 2754 after the loss

The historical simulation re-created the exact loss with 23 strict checkpoints. The export was then continued on `b92e9224`. Parcel 3112 was on dry ground, 9.51 m from society 4's hall 2282. Resident 3008 claimed it at 2,700.367s automatically, reached the load at 2,708.900s, and delivered all 12 wood to the hall at 2,709.967s. Strict Continue while the load was in hand retained the same owner and worker. The terminal strict reload preserved receipt 30068, and a further normal tick did not duplicate the delivery. The lost voyage issued no delivery or return. The 240-second finder grace period had not elapsed.

The seeded harness now accepts an optional path for one validated terminal export. It refuses to overwrite an existing file. The replay accepts single loads of resources, and observes one normal simulation slice at a time on saves above 16× so a single frame cannot skip the pickup. The independent read-only review identified the exact harness revision and verified that the older browser fixture was a different loss.

```sh
HW_COASTAL_CAPTURE=/tmp/hearthwild-terminal-3112.json node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/campaign-seasonal-reloads.mjs 123456 5 island --coastal-loss
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/cargo-recovery-replay.mjs /tmp/hearthwild-terminal-3112.json 3112
```

To reproduce these IDs, use the capture-enabled harness in an isolated checkout of `3f6635b6` (same simulation as `e69810dc`), then open the disposable export with the replay on current main. The prior [offshore control](shore-cargo-approach-dec27.md) kept 12 wood intact at a site 1.19 m below water with zero patched trip starts. Keep any actual boat salvage in the existing trade and transport roadmap. For V01 and M3-04, the higher-ranked remaining evidence is the paid fish and tubers finding an ordinary eligible owner in range. C00 remains first when the original `.play/return25/continued.json` is available. Mature Mac proof remains open. Acceptance stays 37/98.
