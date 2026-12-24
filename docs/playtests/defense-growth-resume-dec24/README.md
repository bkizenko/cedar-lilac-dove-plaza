# Dec 24 · Resume a disposable C00 growth playtest

[Follow-up raid and cache return](../defense-raid-continuation-dec24/README.md) continues the same checkpoint to a clash with a rival society and a subsequent civilian delivery.

Continue an interrupted Normal Full Auto and Expansion run without replaying the opening. The diagnostic writes a partial checkpoint only when explicitly asked, the village is still alive and simulation time advanced. Its private envelope holds the strict native save and the seeded random stream. It cannot be mistaken for the raw fixture used by the defense trial.

```bash
probe_dir=$(mktemp -d)
node --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$probe_dir/qualified.json" 145 1735 --partial "$probe_dir/first.json"
node --import ./scripts/game-loader.mjs scripts/defense-grow.mjs -1173128550 "$probe_dir/qualified.json" 90 2500 --resume "$probe_dir/first.json" --partial "$probe_dir/second.json"
```

Exit 2 still means the two-town condition was unmet. A timeout with no `--partial` writes nothing. The simulation limit is absolute. Input checkpoints stay read-only, and the command never overwrites a file. Reload verifies the clock, seed, speed, Auto and Expansion settings, raid wave, journal cursor, people, household assignments and hall IDs. It restores the random stream after decoding and starts scoring at the saved journal cursor. Previously recorded deliveries do not count for the new segment. Runtime caches rebuild on reload, so this measures the continued saved campaign and does not assert identical history to an uninterrupted run.

## Native playtest

The [opening](opening.log) and [continuation](continued.log) used seed −1173128550 on game source `7de7a0c`. The opening was a diagnostic pilot that seeded the initial Game constructor as well as the campaign. The shipping command preserves the original constructor timing. Neither segment added people, goods, buildings or hostile actors.

The first segment stopped at 1,596.47 simulation seconds with 17 residents, one completed hall and five recent local deliverers. Reload kept its exact clock and journal cursor 16,734. The first sample after reload credited zero deliveries. By 1,703 seconds seven residents had made fresh deliveries near their hall. At 1,907.93 seconds the native frontier wave had three actual hostile actors in raid phase. The run ended at its wall limit at 2,040.20 simulation seconds with 19 residents, one hall, eight recent deliverers and 272 ready nourishment. Expansion still asked for 23 residents. The source checkpoint passed a SHA-256 recheck after continuation, and no qualified two-town fixture was written. The two headless time budgets were 145 and 90 seconds, yielding about 11.0× and 4.9× simulation advance respectively, with no rendering.

## Regression checks

On `02cdd1ec`, the [combined run](focused.log) passed 11 of 12 checks, including all three growth tests and all three controlled defense reload tests. The earlier Year 100 bounded witness exhausted its eight-second wall budget at simulation time zero. The [same unchanged assertion failed at time zero on untouched main](untouched-year100.log). The Year 100 witness and its tests were left intact.

On `88bc3bea`, the [growth and defense repeat](focused-current.log) passed all six checks after incorporating the station-search changes on main. [TypeScript, the development build and nine bundle checks](build-current.log) passed.

An independent read-only review checked checkpoint and event attribution. It identified the saved cursor as the boundary for new evidence, and the distinction between a delivery near a hall and a receipt into that town's own stock.

The next checks already belong to C00. First, take a qualifying two-town save through two hostile waves and track the same people through weapon return and fresh civilian deliveries. Then link each workshop or farm delivery to the receiving town's own stock, and track original assignment and paid production across reload. The present fixture threshold counts physically local work, including timber, and cannot establish that a daughter town feeds itself.

This is test tooling across a disposable player campaign. No society behavior, New Game defaults, progression, art, dock controls or save schema changed. The player sees the same game.
