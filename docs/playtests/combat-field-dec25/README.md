# Dec 25 Battle Field counter matrix

[All 60 trial records](matrix-88c074c0.json) use source `88c074c0677d34762d775b1d4f209f385515de84`, Node 22 and the production Battle Field. Each pairing uses ten seeds with the expected counter on each side once per seed. Each side has 12 fighters at age 4 and skill 1. Equal skill avoids automatic rival promotions. Both armies receive their ordinary orders before the first tick. The player uses Attack and the rival uses the field's Attack policy. The two sides retain their different starting positions and command policies.

`Game.step(.05)` runs the field through movement, damage, morale, capture and flight. A trial ends when the field returns its own verdict, or is recorded as unresolved at 180 game seconds. Temporary routes alone cannot end a battle. The final counts use the original 12 people on each side, including those captured or removed from the active unit list. Both formation samples and the damage event counts are in player/rival order. A fighter can appear in both the cumulative rout and rally counts. Leading factors summarize the game's per-blow modifier tally and do not establish which tactic caused victory.

Run from the repository root using Node 22.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-field.mjs --out=/tmp/hearthwild-field-matrix.json
```

## Results

| Expected counter | Wins as player | Wins as rival | Opponent wins | Unresolved |
| --- | ---: | ---: | ---: | ---: |
| Spear against rider | 0/10 | 7/10 | 9 | 4 |
| Rider against archer | 10/10 | 10/10 | 0 | 0 |
| Archer against spear | 4/10 | 0/10 | 14 | 2 |

All 60 fights reached contact with 12 formation members on each side. There were 54 field verdicts and six timeouts, with no mutual defeats or simulation errors. Spears against cavalry and riders running down shooters were each the expected side's leading factor in all 20 relevant trials. The spear factor appeared even when the spears lost. This is a different baseline from the older [controlled 5v5 executor](../combat-dec24/README.md), which used shorter starting distances and scored survival.

## Repeatability finding

Running the pilot and first full sweep in a shared Node process changed both seed-1 archer/spear outcomes when the prior fights changed. The player archer won in 74.65 game seconds in the pilot and lost in 142.4 in the sweep. The rival archer moved from unresolved to a loss in 18.35. The read-only specialist confirmed that `src/game/archery.ts` hashes a module-wide shot sequence into the trajectory roll. The harness now runs each battle in a fresh Node process, sequentially, so one fight's arrows cannot affect later samples. Reopening Battle Field in one browser session still uses the same module sequence.


## Verification

Both isolated seed-1 archer/spear rows reproduced exactly. In one orientation the field stayed unresolved at 180 seconds. In the other, the player spears won at 25.8 seconds. The 16 focused Battle Field, notices and combat-role tests passed on Node 22.15.0.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/battle-field.test.mjs scripts/battle-field-notices.test.mjs scripts/combat-counter-role.test.mjs
```

## Next evidence

1. Keep the original C00 two-town cooking replay first when the checkpoint and the Mac release are accessible. `.play/return25/continued.json` was unavailable and port 8126 refused the health request from this runner.
2. For C01, trace spear/rider seed 1 in both orientations. Match the order policy before matching the deployment positions. Check whether the player attack and rival host choose different formations or concentrate their first blows differently. Three rival-spear timeouts also left exactly one player rider in the field. Trace that survivor's pursuit and rally before changing the verdict rule.
3. Recheck an archer/spear matchup after Again in the same field process to bound the shot sequence's effect. After the side effect is understood, vary terrain, armor, numbers and formation loss individually before owner acceptance.
