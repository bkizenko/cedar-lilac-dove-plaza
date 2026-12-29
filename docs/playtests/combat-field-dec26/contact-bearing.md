# Dec 28 Spear frontage at actual contact

Measured on `eaaccdcfc174c0c6008b704d1093da9145657dd8` with the existing native age-4 Battle Field and skill 1. Each replay starts with four spears and four riders. The same seed, terrain, equipment and Hold command apply across the cases. In one branch a real Retreat order removes one spear from the line before the rival starts. The test checks that all four first hold physical places and that three eligible spears hold none after the order. The flank start rotates only the riders at equal distance from the initial spear line.

## Native first damaging strikes

The rival host advances through the game simulation. Bearings are measured from the struck spear and its group when the blow lands. Recovery is the rider's attack cooldown divided by the normal cooldown for that rider.

| Rider start | Eligible spears / held places | Live group bearing | Live spear bearing | First strike damage | Rider recovery |
| --- | ---: | ---: | ---: | ---: | ---: |
| Front | 4 / 4 | 8.57° | 0.65° | 3.79 HP | 2× |
| Front after Retreat | 3 / 0 | −20.39° | −20.39° | 11.93 HP | 1× |
| Flank | 4 / 4 | 89.23° | 0° | 5.43 HP | 1× |
| Flank after Retreat | 3 / 0 | 90.78° | 0° | 14.45 HP | 1× |

The individual spear turned toward the rider at the flank. The group still presented its flank, so the rider's recovery stayed at 1×. The first frontal strike after Retreat hit a different spear and its group had lower cohesion. Those differences limit the damage comparison.

## Controlled trample passes

The normal simulation supplies the held places. For this separate comparison the harness positions one rider at the same distance and sends the same 9 m/s vector into the native trample routine. This controls the bearing and pace without depending on a rider's approach AI. Each matched four-to-three pair uses the same struck spear. Attempted damage is the input to combat damage. Actual loss reflects the native damage path.

| Live contact | Eligible / held | Spear bearing | Attempted trample | Spear HP lost | Rider HP lost to direct recoil |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standing front | 4 / 4 | 0° | 46 | 17.62 | 4.51 |
| Front after Retreat | 3 / 0 | 0° | 230 | 88.08 | 0 |
| Standing flank | 4 / 4 | 90° | 230 | 73.41 | 0 |
| Flank after Retreat | 3 / 0 | 90° | 230 | 73.41 | 0 |
| Floored spear | 4 / 4 | 0° | 230 | 88.08 | 0 |
| Standing oblique | 4 / 4 | 67° | 46 | 14.68 | 4.33 |

The 67° contact met the unit-relative front check and caused recoil. The same geometry fell outside the group-relative check for slower regular rider recovery. In the controlled frontal withdrawal pass, the group check was still true while the three eligible spears had zero held places. The native first strike later in the replay had already lost that group protection. This is a short transition to inspect before changing thresholds or explaining the cause to players. The two tests assert the observed combat effects and print the original simulation observations.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/combat-contact-bearing.test.mjs
```

## Verification

The focused suite passed 19 of 20 checks. Both new regressions passed. The existing march-pace check in `scripts/horse-and-charge.test.mjs:25` also failed when rerun alone with untouched gameplay and test code on `eaaccdc`. In the suite, open order marched at 6.09 m/s and the line at 6.20 m/s. The separate base rerun measured 6.10 and 6.35 m/s, respectively. Both breach the expected 15% lead for open order. The reported samples come from the existing test, which uses no fixed random seed. Formation pace goes back to Claude through issue #4.

## Next checks

1. C00 retains first priority when the original mature two-town Continue is accessible. A read-only specialist traced the independent unattended matchlock case. Use the existing native casualty and strict Continue either side of the 240-second quiet-field recovery. Compare the same store with a fallen rifle and a rival fighter nearby. Check for the iron receipt once the matchlock disappears and keep the borrowed rifle and spent powder in the physical account.
2. C01 still needs a native strike during the short interval after the fourth spear leaves and before the group's cohesion changes. Compare with a contact that floors the fourth spear. Record the effects and the existing displayed cause separately. No counters were tuned, and the frozen gate total remains 37/98.

The same native rules cover either society. This study adds no world options, artwork, controls, or save fields. The clearest observed player effect is a rider taking longer to attack again after a regular blow against the held group front.

## First contact immediately after Fall back

On `94dbd977b5af782702eb2f907af82945fa8c7292`, the seed-1 replay ordered Fall back on spear 1033 while the native mounted host was already approaching. The order came five simulation ticks before the intact trial’s first hit. Both replays landed that hit at 6.70 seconds, with rider 1041 striking spear 1035 from the front.

| First strike | Eligible spears / physical places | Live group bearing | Raw / effective cohesion | Spear HP lost | Rider recovery |
| --- | ---: | ---: | ---: | ---: | ---: |
| Intact | 4 / 4 | −8.94° | 0.92 / 0.92 | 5.15 | 2× |
| Fall back 0.25 s before contact | 3 / 0 | −9.26° | 0.92 / 0.92 | 6.14 | 2× |
| Fall back before the approach | 3 / 0 | −4.59° | 0.30 / 0.30 | 15.94 | 1× |

The late strike retained the displayed “Formed spears break the charge” modifier even though there were no physical places. It lost the separate shoulder-to-shoulder modifier. By the first strike after an early withdrawal, the group cohesion had decayed and the rider recovered at its normal rate. The test captures the actual damage explanation without replacing the game’s Battle Field tally.

On this parent, the old 90° flank start turned in to 46.04° at first damage, so the unchanged test failed its actual-flank assertion. Starting the riders at 120° on the same radius restores an actual 88.52° group-flank hit against four held spears and preserves the 1× recovery requirement. The controlled 90° trample cases keep their original geometry. No combat values or movement rules change.

Next measure a matched first strike immediately after group cohesion updates, then a native strike with the fourth spear floored but still occupying a place. The wider counter matrix and original C00 two-town checkpoint remain open. No frozen gate closes.

## The rider recovery threshold after cohesion refreshes

The native seed-1 age-4 frontal match was repeated on `ce5d97eb2c1cd65704bae341fe5fdcd1ebee0dd0`. The late withdrawal now has three controls: a strike after the first cohesion update, a matched pair across the 0.5 threshold, and a different spear preset as floored. Every row used rider 1041 and struck spear 1035. The floor-only control stages the prone state and lets the native movement and first strike run.

| Intervention | First strike | Eligible / held | Group cohesion at damage | Damage | Rider recovery |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fall back at 5.95 s | 6.80 s | 3 / 0 | 0.97658 | 5.93 HP | 2× |
| Fall back at 3.55 s | 6.65 s | 3 / 0 | 0.50085 | 7.62 HP | 2× |
| Fall back at 3.50 s | 6.65 s | 3 / 0 | 0.49437 | 15.90 HP | 1× |
| Spear 1033 floored at 6.45 s | 6.70 s | 4 / 4 | 0.92 | 5.15 HP | 2× |

In the first row, the group reached 0.97658 at the 6.00-second update with no physical places. In the threshold pair, the 4.00-, 5.00- and 6.00-second updates brought the two groups to either side of 0.5. Both hits had a −5.70° group bearing. “Formed spears break the charge” was recorded above the threshold. “Charge at a run” appeared below it. The floored resident still held a place, and the same standing target took the intact first-hit damage. The separate controlled trample still covers recoil when the struck spear itself is floored.

No combat logic changed. The next C01 witness is to compare the live group-flank recovery and individual-facing damage explanation in an unequal force, alongside the wider matrix. Separately, a read-only C09/V01 review found that an unfinished well draw may keep using its source after a hostile capture. The prior captured-warehouse test covers a delivery destination. The obstructed-bank test covers geometry. The next compatible save witness uses a real well ownership transfer, strict Continue with the vessel still empty, and a physical 24-litre receipt after rerouting. The loaded-return control should still deposit once. The original two-town C00 checkpoint remains unavailable and no frozen gate closes.
