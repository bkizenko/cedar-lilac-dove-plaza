# Dec 26 Armor at impact and trained bows through Continue

## Finite armor on the intended defender

A resident spent eight cloth and two cordage to make and deliver one padded piece, asset 6536 from project 6534. A controlled archer sent identical aimed trajectories toward the same intended target on generated terrain. A real equipment command then exchanged the piece between the resident and the reachable cache during flight. The strict checkpoint was written and loaded before impact. All four collisions reached the intended resident at the same point on the seventh step with one arrow spent.

| Armor at launch | Armor at impact | Damage | Condition after impact |
| --- | --- | ---: | ---: |
| Cached | Cached | 26.10 HP | 100% |
| Cached | Worn | 10.18 HP | 95.97% |
| Worn | Cached | 26.10 HP | 100% |
| Worn | Worn | 10.18 HP | 95.97% |

The native armor result already held on `1563e001`. Production cost, holder, remaining wear and asset identity survived another reload. Unarmored incoming damage was 16.11 versus 8.06 when armored, before the separate physical damage adjustments.

## Practice and drill belong to the release

On untouched `1563e001`, the same trained archer's arrow hit at the same point and flight step for 52.02 HP with the archer present and 38.68 HP with him gone after strict Continue. The newly integrated impact multiplier read live shooter practice and drill. New bow snapshots now store the factor at release. Older snapshots lacking it keep the original unboosted bow calculation. The existing live multiplier still applies to attacks without a saved bow context.

The bow rules apply automatically to all societies. They change no controls, resources, art or sound. Armor still requires its real player equipment command at the cache.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/arrow-reload.test.mjs scripts/combat-paid-armor.test.mjs scripts/armor-requests.test.mjs
```

## Remaining checks

1. C00 remains first when the original two-town checkpoint is accessible.
2. Run fresh separate native-policy and matched-command C01 matrices. The read-only review found the integrated rival pressure can switch targets and release idle units, while trample damage and ride-out rules also changed. Record when those rules affect a fight and distinguish release counters from landed reasons.
3. For C02, start a recently rallied rider in a controlled position and measure whether Hold and a new Attack take effect. The old sole-survivor fixture couples command coverage to a battle outcome changed by the integration.
