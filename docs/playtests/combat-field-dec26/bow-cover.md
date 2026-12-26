# Dec 26 Flying arrows respect shields and wall height after reload

Two controlled tests on `8ad78516` use native aimed release, projectile stepping and strict save/load on generated terrain. They exercise the saved bow context with the shooter's position and weapon changed afterward.

## Shields

A standard spearman takes one metal-faced shield from finite test stock. Facing the shot yields a ×0.60 launch matchup. Facing away yields ×2.40, which includes the rear hit. The frontal shot is stopped, costing 0.24 percentage points of shield condition. Moving the shooter behind the target and drawing a knife after release gives the same observed block after a strict reload. The rear shot costs 27.41 HP and leaves the shield at full condition. The regression checks shield wear and collision direction as well as HP. Both arrows cost one round.

## Wall height

The game places the defender on a finished stone wall through its normal wall assignment. A shot from below costs 8.84 HP. A shot from another wall at the same elevation costs 27.41 HP. After dividing out each shot's distinct launch damage, the lower shot transfers 40% as much. Taking the elevated archer off the wall and drawing a knife while the shot is in flight leaves the elevated arrow's collision and damage identical after a strict reload.

The scenarios hold their targets still so shield direction and wall cover can be measured separately. They establish two specific defenses. The broader C01 matrix remains open.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/arrow-reload.test.mjs scripts/combat-paid-armor.test.mjs scripts/armor-requests.test.mjs
```

## Integrated defense check

The existing repeated-alarm cooking control also passed on this source. After strict Continue, resident 4191 returned the borrowed spear and delivered exactly four cooked meat from the original paid batch 4473 at 52.30 seconds. The raider retreated. The original mature two-town checkpoint is still required for the owner's C00 reproduction.

## Next checks

1. C00 stays first when the original mature two-town checkpoint is accessible.
2. Reproduce the C02 return-to-post witness in full `Game.step`. Trace whether the alarm or the contact response owns the saved post, then measure actual movement after the threat leaves. The previous arena omitted emergency response.
3. The shield and wall controls cover changes to the shooter. For the remaining C01 check, turn the defender or take them off the wall while the arrow is in flight, then compare current defenses before and after reload. Consolidate those results with the existing counter matrix.
