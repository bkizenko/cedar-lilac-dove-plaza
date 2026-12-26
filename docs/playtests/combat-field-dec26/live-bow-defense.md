# Dec 26 Bow damage follows the defense at impact

On `781464f1`, an aimed arrow meant for a frontal bronze shield still carried that launch reduction after the defender turned away. Both rear hits landed in seven steps at the same point and caused no shield wear. A mid-flight turn took 6.85 HP. A defender already facing away at release took 27.41 HP. Strict Continue preserved the mismatch.

The impact path now combines the saved bow release with the defense available on collision, including when the arrow hits its intended target. Both rear hits now deal 27.41 HP. In the paired screen trial, both the stationary line and the line moved away before strict Continue produced the same 34.26 HP hit. Older bow snapshots can omit the screening field. Arrows with no bow snapshot keep their existing compatibility path.

In a separate controlled aimed shot, the wall defender’s descent and the arrow advanced on the same ticks. The defender who stayed up lost 8.84 HP. The defender who descended 2.97 m took no hit, before or after strict Continue. This measures collision, separate from the stationary wall-cover multiplier already covered by the earlier replay. Each aimed arrow used one round.

These rules apply automatically to bow and ranger shots from any society. They add no control, asset or resource. Geometry and equipment at contact decide the outcome, while the attack keeps the shooter’s original weapon and position.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/arrow-reload.test.mjs scripts/combat-paid-armor.test.mjs scripts/armor-requests.test.mjs
```

## Remaining checks

1. C00 stays first when the original two-town checkpoint is accessible.
2. Test a paid armor change on the intended target during flight. Previous paid tests held that armor in place or changed which body intercepted the arrow.
3. Run the fresh seeded mirrored matrix for the corrected impacts. Keep release counters separate from landed-hit reasons when comparing physical results. The larger C02 browser timing work remains independent.
