# Dec 26 Battle Field spear and rider orders

[Trial records](orders-875df588.json) use source `875df58837f67f86a7c5a97fcae95519d48530e0`. The open field has equal companies of 12, age 4 and skill 1. The five fixed seeds include the earlier reference seed and all four spear/rider timeouts. Each seed runs in both orientations under three initial order policies. This sample deliberately includes previous timeouts.

| Initial orders | Player side | Rival side |
| --- | --- | --- |
| Native | Untargeted Attack finds the nearest visible foe | Native attack host aims at the opposite company center |
| Center | Attack targets the opposite company center | Native attack host |
| Both Assault | Attack targets the opposite company center | The same assault routine targets the opposite company center without creating a rival host |

The production movement, damage, targeting, morale, route and verdict loop runs unchanged. Matching the initial orders still leaves deployment and team-specific pursuit, rally and destination selection in effect. Formation kind and cohesion are recorded at the order and the first damage event. A lone remaining player rider is sampled every 30 game seconds when present. The closest spear in those samples is drawn from the opposition still counted by the field verdict.

Run from the repository root on Node 22. Each fight gets its own process and a 180-game-second cap.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-field.mjs --order-control --out=/tmp/hearthwild-spear-rider-orders.json
```

## Results on `875df588`

| Initial orders | Player spear wins | Rival spear wins | Rider wins | Unresolved |
| --- | ---: | ---: | ---: | ---: |
| Native | 0/5 | 4/5 | 5 | 1 |
| Center | 0/5 | 5/5 | 5 | 0 |
| Both Assault | 0/5 | 1/5 | 5 | 4 |

All 30 fights reached contact with 12 formation members per side and no simulation errors. Centering Attack resolved the remaining native timeout. Both Assault replaced the rival spear shield wall with line and produced four timeouts. Player spears lost all 15 of their matches.

In the remaining native timeout (seed 5), one player rider routed, rallied by the 60-second sample, and held without an assault or target through the 180-second cap. It had 70% health, with the nearest spear 32.66 metres away, and stayed at the same coordinates. The native verdict rules distinguish this living fighter from wounded fighters who can no longer fight. The harness records physical exits separately from the result. Some losing sides had wounded fighters still present at the verdict.

### Comparison with `1292c008`

| Initial orders | Player spear wins | Rival spear wins | Rider wins | Unresolved |
| --- | ---: | ---: | ---: | ---: |
| Native | 0/5 | 2/5 | 4 | 4 |
| Center | 0/5 | 5/5 | 4 | 1 |
| Both Assault | 0/5 | 1/5 | 6 | 3 |

The first 30 trials reproduced all ten native outcomes, times and damage counts from the [Dec 25 records](../combat-field-dec25/README.md). In prior seed 10, a rallied lone rider held at 33% health, met the existing `doneFighting` predicate, and still counted for the verdict. The current native seed 10 ends in a rival win at 42.35 game seconds. Several engine changes shipped together between these bases. The comparison does not isolate the cause of that changed verdict. Seeds 5 and 9 also give identical results in several cells, so five seed labels do not establish five distinct battlefield states or a population win rate.

## Regression status

The older base passed all 16 Battle Field, notices and combat-role checks. The latest main passed 15/16. Its new nighttime map failed the existing “every place sets out two armies” case with `night: both sides stand`. The exact case failed again in isolation with the source and test file identical to `875df588`. The order harness is separate from that fixture.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-name-pattern='every place sets out' scripts/battle-field.test.mjs
```

## Next checks

1. C00 remains first when the original `.play/return25/continued.json` mature cooking checkpoint is accessible. The Mac checkout is unavailable here and its 8126 health request failed.
2. In the same spear/rider deployment, compare player line and shield wall with the same Attack point. Check actual brace at first contact, including approach angle and cohesion. Retain the same-order terrain and uneven-force comparisons in C01.
3. For seed 5, reissue Attack after the last rider rallies. Check what the player can see and order before changing the verdict or automatically resuming pursuit. Reopening the same field process for the archery shot sequence remains a separate C01 check.
