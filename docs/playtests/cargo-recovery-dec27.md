# Naturally dropped food returned to a real cache

The generated fourth-year island checkpoint from `18136332` started at 2,405.233s with two unclaimed food parcels near society 2. On `e48b9de2`, that society's residents automatically claimed both at 2,407.367s. They walked to the existing ground parcels, loaded their original food kinds and returned to the completed town hall. The scenario used the existing campaign, people and caches.

| Parcel | Original cargo | Recovering resident | Deposit | Receipt |
| --- | --- | --- | --- | --- |
| 3037 | 30 fish | 2538 | Hall 2223 at 2,461.233s | 27404 |
| 3038 | 9 smoked fish | 1885 | Hall 2223 at 2,456.967s | 27351 |

At 2,439.367s both parcels had left the ground and both loads were still in their carriers' hands. Strict Continue preserved the recovering people, each food kind and amount, and the original ownership of the trips. The second strict Continue at 2,473.500s preserved both actor- and store-attributed receipts. One ordinary simulation tick afterward advanced the clock with neither a repeated receipt nor a recreated parcel. The owner recovery ledger credited at least the witnessed 39 food.

The read-only specialist verified the native eligibility, pickup and cache receipt rules. The initial long-step probe also found that the separate 12-wood parcel from voyage 2660 remained at its recorded afloat position and repeatedly reported `unreachable`. The two food parcels have a distinct origin from paid offer 2467.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/cargo-recovery-replay.mjs .verification/v01-loss/year4-before.json 3037 3038
```

The input is the disposable diagnostic export described in [the fourth-year Continue replay](departed-target-reload-dec27.md). It was captured using `HW_REPLAY_FAILURE_PATH` during the original strict failure on `18136332`. The recovery replay consumes that existing export and emits the measured path and receipts.

Six of seven focused cargo controls passed. The existing finder test at `scripts/stolen-cargo.test.mjs:145` reports final wood 116 against expected 120 on this main. An instrumented repeat recorded the full 20 wood delivered to store 689 by actor 691, with receipt 342 and 20 in the finder ledger. The stock assertion still failed.

For V01 and M3-04, rank cache recovery of paid offer 2467 next to connect its already-proven loss to delivery. Separately, compare a shore approach with the older afloat parcel before changing navigation or recovery policy. The mature Mac copy remains pending. C00 retains priority when the original `.play/return25/continued.json` is available. Acceptance stays 37/98.
