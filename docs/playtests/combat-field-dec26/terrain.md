# Dec 26 Cavalry approaches on matched grades

Nine native Battle Field trials use three matched seeds on each of three grades. Each starts twelve spears on Hold in line against twelve riders under the native rival host, at age 4 and skill 1. The rosters, horizontal coordinates, facing, health, camp locations and orders are checked or held fixed. Only the authored height profile changes. All starts are connected and dry. Positive grade climbs toward the spears. The controls keep the same faction assignment.

The script replaces the exercise terrain with a level surface or a linear 25% grade along the approach, capped outside the fight corridor. It rebuilds walkability and puts starting units on the resulting surface before Start. It then leaves routing, collision, brace, damage and morale to the normal simulation. Rider speed is the sample-weighted horizontal engine velocity in a 12 m band halfway through the approach, before first damage. A production strike observer records the actual applied matchup. Direct trample and spear recoil are counted separately.

[Raw trials on f3f66e67](terrain-f3f66e67.json)

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-field.mjs --terrain-control --seeds 3 --out=/tmp/hearthwild-terrain.json
```

| Rider approach | Mean band speed (m/s) | First regular rider hit (s) | First rider hits braced | Regular rider hits braced | Tramples / spear recoils | Spear wins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Level | 17.01 | 6.70–6.75 | 0/3 | 46/276 | 20 / 2 | 0/3 |
| Uphill, +25% | 7.43 | 8.45–9.40 | 3/3 | 78/280 | 14 / 3 | 1/3 |
| Downhill, −25% | 11.31 | 6.10–6.55 | 0/3 | 38/280 | 10 / 1 | 0/3 |

All nine fights resolved by 61.55 game seconds. Uphill delayed the first trample to 13.80–16.30 seconds from 7.15–7.20 on level ground. Downhill riders reached their first regular strike sooner despite lower mean speed in the central band. The speed sample measures that segment. The strike also depends on steering and contact with a moving front.

Rider-to-spear height differences at the first regular strike were at most 0.63 m in magnitude. No first strike received a direct height damage reason. After the formations moved, the production observer counted 16 higher-ground and 5 uphill reasons across the uphill trials, and 3 higher-ground and 7 uphill reasons on the downhill trials, counting strikes from either side. A deployment grade can affect approach and brace before a strike crosses the separate height threshold.

Three matched starts per grade are enough to witness those paths. More starts, mirrored faction roles and shared scenario terrain are needed for balance conclusions. No game coefficients or acceptance gates changed.

## Verification

Node 22.15.0 passed all 44 focused checks in Battle Field retreat and notices, combat spacing, formation gating and slope tiers. The existing seed-1 frontal angle trial exactly matched its archived row, and the diagnostic passed lint.

## Next checks

1. Resume C00 first when the original mature two-town checkpoint is accessible.
2. Pair paid armor against a native arrow next for C01. The read-only specialist identified a release multiplier and a second armor absorption stage at collision. Use fresh processes for the paired shots because projectile rolls share a module counter, and check both damage stages.
3. Use the existing hill scenario as a follow-up on built-in terrain. It changes distance and enemy orders as well as height, so make those differences explicit. The graded runs already cover signed approach with equal starts. C02 still needs the separately reproduced return-to-post check.
