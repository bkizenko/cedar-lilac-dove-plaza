# Cargo recovery checks all local caches

The recovery rules describe a parcel within 160 m of a cache. On `edb5347a`, dispatch only checked the first entry from the supply list. The matched regression placed the same hall 19.8 m from a 20-wood parcel and the same warehouse 210 m away. With the hall first, the worker carried all 20 wood to the hall. Putting the warehouse first left the parcel unclaimed. With both stores out of range, the unclaimed parcel kept all 20 wood and reported `too-far`.

Dispatch now checks whether any existing owner supply site meets the same 160 m limit. Both list orders let the worker walk, carry and unload all 20 wood with a matching hall receipt. The all-distant layout still leaves the parcel intact. The 70 m worker limit, owner preference, candidate restrictions, walking connectivity, actual store arrival and save format keep their existing behavior. This applies to all societies and adds no controls or assets.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 --test-name-pattern='uses a local cache' scripts/stolen-cargo.test.mjs
```

One read-only specialist identified the supply-list order dependency and designed the matched layout. The lead ran the native replay and tests sequentially.

## Paid offer 2467

The native replay started from the same disposable export at 1,347.100s on `edb5347a`. Read-only instrumentation sampled the game's own eligibility predicate at the start of every automatic dispatch. The hall and warehouse were 127.25 m and 117.88 m from the dry parcel. In 320 scans, only one had an eligible owner within 70 m on connected terrain. At 1,744.967s, resident 1878 was 59.46 m away, took the berries and deposited 15.785796182493085 at warehouse 2335 at 1,840.967s.

Across the next 165 scans the closest eligible owner was 92.48 m away. A living nearby owner adult was within 70 m at 86 of those scans, and the existing eligibility rule kept each of those nearby adults on their current duties or otherwise unavailable. Strict Continue at 2,371.100s preserved 10.92947887363808 fish and 13.284724943868826 tubers unclaimed on their original tile.

Under V01 and M3-04, the next physical-recovery check is the documented 12-wood afloat loss against a reachable shore control. Then follow a later, ordinary availability window near the paid food or compare a naturally active daughter cache. The paid replay does not establish which eligibility exclusions are safe to relax. C00's original `.play/return25/continued.json` and mature Mac verification remain open. Acceptance stays 37/98.
