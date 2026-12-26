# Dec 26 Spear frontage after a wound or rout

[Six native field traces](frontage-loss-3a31286c.json) use source `3a31286c12375fa387df83fd450ab5f00bc2a875`. Each fight starts four player spears on Hold against four frontal rival riders at age 4 and skill 1. The same fight is measured before and after it loses a spear eligible for held ranks. The harness samples the native field and leaves combat damage and orders to the game.

A candidate here is an original player spear with more than 20% health, an eligible order and no rout, withdrawal or captivity. This is a roster count for the fixture. Physical slots and held brace come from the production rank functions. Regular brace comes from the separate strike predicate. The harness records the states before an actual damaging rider swing and groups hits chronologically around the first observed three-candidate, zero-slot moment.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-frontage-loss.mjs --out=/tmp/hearthwild-frontage-loss.json
```

## Results

| Measurement | Before first rank collapse | After first rank collapse |
| --- | ---: | ---: |
| Regular rider hits | 156 | 57 |
| Braced regular rider hits | 58 | 1 |
| Direct trample hits | 7 | 6 |
| Direct spear recoil hits | 0 | 0 |

All six starts formed four physical slots. The first drop to three candidates came from a wound in three trials and a rout in three trials. All six lost the remaining slots at the same simulation sample or within 0.05 seconds. Two spear wins, three rider wins and one unresolved fight at 120 seconds resulted. Seeds 2 and 4 produced duplicate outcomes.

In seed 6, a spear fell to 19.60 of 138 HP by 22.85 game seconds. The four-member formation record stayed present with zero physical slots. At 23.05 seconds, three spears still qualified and a rider hit a spear without a held slot. The regular hit qualified for brace at 0.59 cohesion and used 2.2 seconds of recovery instead of its normal 1.1. This is one witnessed difference between the brace rules. The separate direct trample path produced no spear recoil hits in this sample.

## Next checks

1. C00 first when the original two-town cooking checkpoint `.play/return25/continued.json` is accessible. Mac port 8126 was unreachable here.
2. For C01, compare taking one member out by explicit Retreat with losing one to a wound or rout. Measure morale, cohesion and actual damaging contacts after the line drops below four. Then verify the remaining armor and terrain controls.
3. For C02, test a pursuer reaching the retreating fighter’s home post. Verify nearby self-defense and return to the post after the threat passes.
