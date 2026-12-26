# Dec 26 Held spear front against trample

[Twenty paired trials](held-front-d561b816.json) use source `d561b816d2c11f095d05eb6a58e74c10fcd7f248`. In each seed, 12 player spears and 12 rival riders start from the same locations at age 4 and skill 1. The player line either attacks the opposite company center or receives the ordinary Hold command. The rival host receives its native Attack in both cases. Hold is the opening order. Native movement, local self-defense, knockdown, morale and retreat can change the line once contact starts.

The regular strike observer records the native brace predicate and HP lost. The direct-damage observer counts actual HP loss from trample outside the regular strike path, plus reverse spear damage from bracing against a charge. Those reverse hits are recorded separately because the charge and regular strike rules use distinct brace checks. No other direct damage sources between these unit types are present in this open-field fixture.

Run using Node 22. Each trial gets a fresh process and up to 180 game seconds.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-field.mjs --hold-control --out=/tmp/hearthwild-held-front.json
```

## Results

| Initial player order | Spear wins | Regular rider hits | Braced regular hits | Direct trample hits | Trample HP lost | Spear recoil hits | Median defeat time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Centered Attack | 0/10 | 961 | 168 | 56 | 1,202.93 | 2 | 27.35 s |
| Hold | 0/10 | 897 | 142 | 80 | 1,707.90 | 7 | 25.05 s |

All 20 battles reached native verdicts with zero simulation errors. Within each pair the deployment centers match. Regular strikes plus direct trample account for every rider-side HP-loss event. The ten Attack rows reproduce the earlier line trials exactly for their shared fields. Two seed labels can produce the same roster and result, so the scores describe these fixtures.

Hold reduced regular blows and increased the count of both damaging tramples and spear recoil hits. The first trample can occur later even if the company is defeated earlier. Seed 2 took its first trample at 7.15 seconds on Hold versus 5.30 on Attack, yet lost at 19.45 seconds on Hold versus 22.00 on Attack. The results do not isolate whether run angle, frontage loss or another difference explains the increased trample count.

## Next checks

1. C00 stays first when the original mature two-town cooking checkpoint `.play/return25/continued.json` is accessible. Mac port 8126 was unreachable from this runner.
2. For C01, hold the same spear deployment and compare a frontal with an angled charge. Measure first trample, direct recoil and frontage at contact before varying armor, numbers or terrain.
3. For C02, check local self-defense after Retreat when a pursuer reaches home. Verify the fighter returns to the post once the threat clears. The explicit Retreat fix already verifies a safe arrival without automatic pursuit.
