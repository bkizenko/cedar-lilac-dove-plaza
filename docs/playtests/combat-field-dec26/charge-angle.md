# Dec 26 Cavalry starting bearing against a held spear line

[Paired simulation records](charge-angle-e8fdb38c.json) use source `e8fdb38c106f36b85ba30ede1350efea48bc319d`. Six seed labels each start a frontal, left-offset and right-offset ride against a held line of 12 spears. Both sides have 12 fighters at age 4 and skill 1.

The harness rotates only the rival starting positions around the player centroid by −35° or +35°, keeping the formation spacing and center-to-center distance. The player positions and facing, terrain, camps and retreat lines are the same across each trio. Native Hold and rival Attack still run normally. The rotated start changes the route across the existing terrain, and the native ranks can turn as riders approach.

The observer records actual HP loss. It separates direct trample and spear recoil from regular strikes and reports the target spear’s live facing, brace state and the rider’s estimated step speed at the first damaging trample. The start bearing is distinct from contact side, which the native trample rule evaluates relative to the spear’s live facing.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-field.mjs --angle-control --seeds 6 --out=/tmp/hearthwild-charge-angle.json
```

## Results

| Rider start | Spear wins | First trample from front | All front / side / rear tramples | Trample HP lost | Direct spear recoil hits | Median defeat time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0° | 0/6 | 6/6 | 31 / 11 / 11 | 1,040.09 | 6 | 23.80 s |
| −35° | 0/6 | 2/6 | 21 / 7 / 8 | 795.49 | 1 | 26.30 s |
| +35° | 0/6 | 2/6 | 25 / 17 / 7 | 1,142.53 | 0 | 29.40 s |

All 18 fights ended in native rider wins with zero simulation errors. The controls matched every spear’s coordinates and initial facing and preserved the rider center-to-center range. All six frontal trials reproduced the previous Hold results for the shared fields. Seeds 2 and 4 produced duplicate results in this sample.

Offsetting the approach reduced the number of first tramples classified as front and reduced direct spear recoil in these trials. The two offsets had different total HP loss even though they had the same start-angle magnitude. Contact side, speed, unit movement and formation state can all change during the fight. Keep the three control groups separate when comparing the next fixture.

## Next checks

1. C00 first when the original mature two-town cooking checkpoint `.play/return25/continued.json` is accessible. Mac port 8126 was unavailable from this runner.
2. For C01, track loss of held frontage as four eligible spears become three after damage or rout. Compare the physical rank body and direct recoil with the regular strike brace check, which can still see a surviving unit formation. Keep the frontal approach fixed before the remaining armor, uneven-force and terrain comparisons.
3. For C02, verify local self-defense during a pursuer’s approach to the retreat post, then check that the withdrawn fighter returns to the post when the threat clears.
