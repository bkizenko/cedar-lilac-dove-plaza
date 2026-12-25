# Wounded hunters return supplies and weapons · December 25

The [opposing-charge fixture](../defense-opposed-fauna-dec25/README.md) ended at the retreat decision. This batch follows a wounded automatic militia hunter through native movement, Continue, delivery and stand-down. The test starts with a spear physically removed from stock and five raw meat as carried cargo. The hunter moves more than two metres during a real mammoth charge before the save is taken.

On `2d73bac` the hunter deposited the raw meat into the village's material inventory and then sat idle with the spear and temporary hunting assignment for the next 90 game seconds. The otherwise identical control using the real defense horn during the retreat already delivered cargo, returned the spear and could work. Raw meat is recorded as a material in this case. The timber delivery uses the actor-attributed cargo journal.

During a wounded escape, the game now remembers that the temporary hunter still needs to stand down. When the escape ends and no active charge or village alarm prevents it, the normal return carries food to the store and deposits the same spear. A newer explicit mission can supersede this return. Other militia, guard and escort duties continue under existing rules. This applies wherever the wounded automatic hunting behavior runs. No controls, visuals, resources or thresholds changed. The optional saved field is only added when such a retreat actually starts.

| Native scenario | Five raw meat and spear delivered at game second | First timber delivery after fresh civilian order |
| --- | ---: | ---: |
| Continue during retreat | 10.8 | 28 at 109.3 |
| Continue and renewed horn | 32.9 | 28 at 150.2 |
| One continuous encounter | 26.3 | 28 at 118.3 |

An explicit Move order issued mid-retreat instead reached its waypoint with all five meat and the spear still held. All times are simulation seconds from the start of the controlled encounter. The timber job was assigned after stand-down in this manual-work fixture.

## Verification on Node 22.15.0

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{defense-retreat,post-defense-work,post-defense-reload,fauna,defense-horn}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/defense-retreat.test.mjs
```

```text
not ok 1 - a loaded hunter returns food and the spear after a wildlife retreat
  error: '{"time":100.99999999999854,"x":-5.662919846646785,"z":36.17278792255414,"hp":21.529599999999935,"job":"food","order":"idle","reason":"No available work for the assigned job","carry":0,"spears":0,"militia":true,"emergency":false,"reserve":false,"receipts":[]}'
```

```text
1..53
# tests 53
# pass 53
# fail 0
ok 4 - a loaded hunter handles wildlife retreat after Continue
ok 5 - a loaded hunter handles wildlife retreat with a renewed alarm
ok 6 - a loaded hunter handles wildlife retreat without loading
ok 7 - a loaded hunter handles wildlife retreat with a newer Move order
1..7
# tests 7
# pass 7
# fail 0
```

## Next evidence

1. Reproduce the original cooking raid using the original disposable Mac snapshot, preserving the all-cause loss and both-town receipt checks.
2. If that snapshot is unavailable, use a naturally grown town with Auto on to check actual automatic civilian assignment after the return. Interrupt the route by closing the original store and verify that the same resident delivers to a reachable store without spending or depositing the spear twice.

C00 remains open and the count stays at 37/98. No Mac release, browser check, new performance sample, or interaction with active saves in this batch.
