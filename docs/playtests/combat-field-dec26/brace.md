# Dec 26 Spear line and shield wall

[Twenty paired trials](brace-aeac8121.json) start on source `aeac8121eedf1f1ae9b1efed6e47078ed2c8ad70`. Ten seed labels each get one line and one shield-wall trial. Both sides start with 12 fighters at age 4 and skill 1. The player spears attack the initial rival company center. Rival riders take the normal native host order. The player's preferred formation is set before Attack, so no separate regroup or movement changes the starting position. Each trial runs in a fresh Node process.

The harness samples the production `bracedFront` predicate immediately before a blow. It records the first damaging contact in either direction and the first damaging rider strike, as well as the number of damaging rider strikes against a braced spear and combined HP loss from rider strikes. The native fight still decides damage, morale, rally, flight and the result. A fight with neither side defeated at 180 game seconds stays unresolved.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-field.mjs --brace-control --out=/tmp/hearthwild-brace.json
```

## Results

| Player formation | Spear wins | Unresolved | First rider strike braced | Braced regular rider strikes | Median defeat time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Line | 0/10 | 0 | 6/10 | 168/961 (17.5%) | 27.35 s |
| Shield wall | 0/10 | 0 | 9/10 | 104/912 (11.4%) | 24.53 s |

The paired trials used identical aim points. The five line rows shared with the previous [order comparison](README.md) reproduced the earlier verdicts, timing, hits and roster counts. All 20 fights reached contact and returned native verdicts without simulation errors. Seed labels 2/4 and 5/9 give duplicate outcomes and hit traces, so the table describes these fixtures.

The first regular mounted blow had 2.2 seconds of recovery when braced and 1.1 otherwise. Shield wall braced more opening blows, yet a smaller share of its total regular blows met the brace rule. Shield wall took 995 rider-side damage events in total, including 912 regular blows measured by the brace observer. Line took 1,017, including 961 measured regular blows. Damage from outside that strike routine has separate rules, including trample. The lower braced share by itself does not explain the defeats.

## Next checks

1. C00 first when the original mature two-town cooking checkpoint is accessible. `.play/return25/continued.json` and Mac port 8126 were unavailable.
2. Reissue Attack to the seed-5 rallied survivor, with untouched, explicit Hold and explicit Retreat controls. The read-only review found that field retreat completion can call the rally rejoin helper. Reproduce whether a rested rider actually resumes an attack after an explicit Retreat before changing it.
3. Compare a centered Attack with a formed spear line that holds position, then observe brace loss, trample and flank angle separately. Keep the existing uneven-number, armor and terrain gates open.
