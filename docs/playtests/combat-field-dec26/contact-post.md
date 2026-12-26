# Dec 26 A posted fighter returns after local contact

On `6093763b`, a direct hit made a posted spearman engage from Hold on generated terrain under full `Game.step`, without a village alarm on the spearman. With the first target outside the existing 12-metre pursuit leash, the restored spearman turned on nearby enemy 2783 from 2.13 metres away from his post. That target had dealt no damage to this spearman.

The local response now saves a distinct post tactic. When contact ends, the fighter follows an ordinary Move back to the stored point, then Holds. On the same ground, with strict save and Continue after both contact and the start of the return, the spearman returned within 0.06 metres of his post without redirecting to 2783. A new direct hit from 2783 once the spearman was back triggered another defense. A separate branch checked an enemy already withdrawing before the distance leash and a newer Move superseding the saved post. Existing explicit Attack-Move and focus controls cover their own original behavior.

The tactic uses the existing optional save record. New local responses get the new mode automatically with the same weapon, approach slots and pursuit boundary. Previous saved Attack-Move and focus orders keep their original interpretation. There are no new controls, assets or resources. The returning fighter reports that they are returning to their post.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/player-tactical-fighting.test.mjs scripts/player-combat-controls.test.mjs scripts/battle-field-retreat.test.mjs scripts/defense-native-orders.test.mjs
```

Node 22 passed all 25 focused checks. The separate repeated-alarm cooking control also passed, with the borrowed spear returned and four cooked meat delivered after Continue. Native command timing for the 10v10 and 40v40 fixtures was 22.97 and 13.54 milliseconds in this run. Those figures measure command execution and exclude browser input and rendering.

## Remaining checks

1. C00 still depends on the original two-town checkpoint. Controlled cooking and raid scenarios cover neighboring cases.
2. C01 next needs defenders turning or coming off a wall in the time between arrow launch and impact. The previous controls moved the shooter instead.
3. C02 still needs timed 10v10 and 40v40 browser input and rendered performance checks. The existing native 40-fighter command counters measure a different part of the input path.
