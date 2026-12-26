# Dec 26 Counter outcomes under two Battle Field policies

The latest integrated combat rules were tested at `b67f7f07c55c869dcb87bd18024b3180cea4ad1d`. Each policy uses ten seeds per matchup, with the expected counter playing on each side once per seed. Every army has 12 fighters at age 4 and skill 1. Each trial starts in a fresh Node process and advances the production Battle Field in 0.05-second steps, up to 180 simulated seconds.

- **Native** uses the player's ordinary Attack and the rival's ordinary Attack policy, including its field pressure logic.
- **Matched assault** sends both sides to the opposite center and disables the native rival pressure policy. The two sides retain their own deployment and command execution. This compares initial orders without changing the combat rules.

The raw records track actual HP-loss contacts, native verdicts, routs, rallies and the times when the rival storms or spreads after establishing dominance. Leading factors retain the game's existing tally, which includes bow releases even when the arrow misses. These figures concern Battle Field. The latest drill change for campaign morale is a separate check.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-field.mjs --policy-matrix --out=/tmp/hearthwild-matrix-b67f7f07.json
```

## Results

Each row has 20 trials. The win columns refer to the side assigned the expected counter.

| Expected counter | Opening policy | Wins as player | Wins as rival | Opponent wins | Unresolved |
| --- | --- | ---: | ---: | ---: | ---: |
| Spear against rider | Native | 0/10 | 9/10 | 11 | 0 |
| Spear against rider | Matched assault | 4/10 | 4/10 | 5 | 7 |
| Rider against archer | Native | 9/10 | 10/10 | 0 | 1 |
| Rider against archer | Matched assault | 10/10 | 9/10 | 0 | 1 |
| Archer against spear | Native | 6/10 | 2/10 | 12 | 0 |
| Archer against spear | Matched assault | 8/10 | 1/10 | 8 | 3 |

All 120 fights reached contact. There were 108 verdicts, 12 timeouts and no mutual defeats or simulation errors. Changing the opening changed the result category in 21 of 60 paired runs. The native rival stormed in 14 of 60 fights and spread after gaining dominance in 34. Neither recorded pressure behavior fired under matched commands.

The matched start removed the nine-win spear difference between sides in this sample, while seven fights ran to the limit with people from both sides still on the field. Archers kept a substantial side difference under matched starts. Riders were the most consistent counter, with 19 wins per policy and no archer victories. The results preserve the effects of positioning, commands and morale alongside the role modifiers.

[Raw 120-trial records](matrix-b67f7f07.json) include the original orientations, order snapshots, damage counts, pressure timing and surviving bodies. The coverage check confirmed one record for every pairing, policy, seed and orientation.

## Next checks

1. C00 still needs the original mature two-town checkpoint.
2. Replay matched spear/rider seeds 1 and 10 with surviving fighters' target, retreat and movement traces before touching balance. They time out with opposing sides respectively at 2 versus 8 and 8 versus 1 still on the field.
3. Separately check campaign discipline with identical native rosters below the veteran threshold. Its latest fear and rout limits are outside the Field. C02's near-miss attack selection and recently rallied rider also need isolated order evidence.
