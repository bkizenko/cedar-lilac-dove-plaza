# Dec 26 Discipline and individual routs in the campaign

Four native checks on `24e807a9` step an isolated campaign through `Game.step`. Each pair uses the same seeded recruits, IDs, positions, health, and combat experience on the same side. The opposing spears are held and attack cooldowns are long enough to keep wounds and casualties out of the comparison. The tests set discipline directly to isolate the effect of training from the experience it also grants.

| Replay | Previous campaign rules | Integrated campaign rules |
| --- | --- | --- |
| Untrained spear versus five, both orientations | Nerve 0.2324 at 2s. Fled as outnumbered at 4.48s. | Same. |
| Fully drilled spear versus five, both orientations | Nerve 0.2795 at 2s. Fled as outnumbered at 7.84s. | Nerve 0.3113 at 2s. Still holding at 12s. |
| First individual rout wave, 14 wavering spears versus 30, both orientations | Two ran at 0.56s and 12 stayed shaken. | One ran at 0.56s and 13 stayed shaken. |

For the previous-rule comparison, a temporary Node loader restored only the two campaign values changed in `b67f7f07`. It omitted the campaign-only fear multiplier and restored .12 in place of the .07 first-wave cap. No files were changed in the simulation. All four checks rejected the previous rules. The matched tests cover the live unit-level campaign reviews. Company-level routs, training progression and Battle Field have distinct paths.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/campaign-discipline.test.mjs scripts/battle-field-retreat.test.mjs
```

## Next checks

1. C00 remains first once the original two-town checkpoint is available.
2. Pair a drilled and an untrained company in actual contact. Compare the first individual rout with the separate company break and rally, and record the cause when multiple nearby threats coincide. The controlled comparison here isolates individual fear.
3. C02 still needs the real 10-on-10 and 40-on-40 browser command measurements. Measure order receipt and rendered frame pacing alongside simulation advancement.
