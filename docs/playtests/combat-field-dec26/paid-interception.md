# Dec 26 Paid armor on an arrow interceptor

One native villager sewed and delivered padded armor from eight cloth and two cordage. From the same strict checkpoint, two spearmen near the reached camp cache stood on one shot line. The archer aimed at the farther spearman from eleven meters. The nearer spearman stood five meters from the archer. The branches equip the exact same crafted piece on different spearmen. Both advance the same native aimed arrow one tick, strictly reload it in flight, and observe the actual collision.

| Measurement | Intended target wears armor | Interceptor wears armor |
| --- | ---: | ---: |
| Counter multiplier at release | ×0.75 | ×1.50 |
| Projectile damage at release | 14.5571 | 29.1142 |
| Damage entering collision processing | 29.1142 | 14.5571 |
| Interceptor HP lost | 39.5797 | 15.4361 |
| Armor condition after reload | 100% | 92.72% |

On source `21c5f2b3`, both launched arrows had the same position and velocity and each cost one arrow. Neither intended target lost HP. The collision substituted the actual target’s counter multiplier, and only the struck piece lost condition. Asset 6536 kept its original project, paid material stock and wearer through the strict reloads. This checks one geometry and the normal collision while the original archer is present. The wider counter matrix stays open.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/combat-paid-armor.test.mjs scripts/arrow-reload.test.mjs scripts/armor-requests.test.mjs
```

## Next checks

1. C00 still needs the original mature two-town checkpoint.
2. For C01, compare an identical interception when the archer has died or changed to a sidearm before impact. The collision currently reconstructs its matchup from the live source unit. Establish actual damage before changing its behavior.
3. The read-only C02 audit found the exact seeded post-return witness in the existing arena. The arena omits emergency-response stepping. Reproduce the same loss of post in a disposable full simulation before changing runtime. Trace the saved post, alarm state, HP and movement after the threat clears.
