# Dec 27 Seasonal Continue with an outbound food caravan

The V01 witness starts a new Normal Rapid island from seed 123456 with 21 societies. Full Auto runs in the native simulation with its own spawning, construction, production, climate and raids. No goods, residents or raids are injected. It pauses at the opening and every season to run strict write validation, the stored-save codec, decode, a second strict write and Continue.

The witness now compares exact food lots, cargo reservations and actor custody references as well as the offer ledger. It also compares saved coastal voyages, dropped cargo, and ship prizes. A naturally loaded food shipment triggers one extra checkpoint if it falls between seasonal checkpoints. The terminal report counts rival food offers and explicitly records whether a loaded shipment was checked.

Both replays matched at all thirteen seasonal checkpoints. They finished at 1,807.90 simulated seconds with 15 residents, nine finished buildings, four raid waves, 216 litres delivered and 640 edible food produced. The village recorded one wildlife death and no water shortage. These outcomes apply to this seed.

At 1,225.35 simulated seconds, the upgraded run observed offer 2483 outbound. Resident 2302 was physically carrying 40 food. The seasonal checkpoint preserved the offer, carrier, exact lots and custody, then the loaded campaign kept running. This is a current whole-food shipment. The separate native trade regressions exercise the existing compatibility path for older fractional quotes. The seasonal run observed two rival food offers, no fractional rival food quotes and two food receipts across all offers. It did not trace the recorded caravan’s eventual delivery.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/campaign-seasonal-reloads.mjs 123456 3
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 --test-name-pattern=fractional scripts/trade-needs.test.mjs
```

The timeline was generated in a disposable checkout. Neither the owner’s original C00 raid checkpoint nor a copied mature Mac campaign was available. This is one island and three years. It leaves both V01 and C00 open.

## Follow-up

1. Replay the original C00 two-town checkpoint, including a second alarm during the same spear return, when an isolated copy becomes available.
2. For V01, follow the same naturally loaded offer through the receiving store and paid return. Restart from a strict checkpoint during custody and account for the matching receipts and any loss.
3. Repeat guarded promotion with a disposable named campaign and protected checkpoint on the owner’s Mac build. Verify the preserved slot bytes, HUD identity and subsequent time advancement.
