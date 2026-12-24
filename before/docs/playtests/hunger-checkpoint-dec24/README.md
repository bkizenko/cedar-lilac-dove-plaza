# December 24 · Continue a bounded hunger replay

The [hunger study](../hunger2012-2014-dec24/README.md) has two priority replay windows. Seed 2012 first showed study-inferred starvation at year 7.32. Seed 2014 first showed it at year 12.44. The generated year-2 checkpoints are suitable starting points. The existing tracer still provides detailed observations and the new command handles advancing a disposable checkpoint across wall-clock bounds.

## Advance a generated checkpoint

Set `generated_dir` to the directory from the previous study run.

```bash
trial_dir=$(mktemp -d)
node --import ./scripts/game-loader.mjs scripts/hunger-checkpoint-advance.mjs "$generated_dir/2012-600-2.json" "$trial_dir/segment1.json" 2400 140
node --import ./scripts/game-loader.mjs scripts/hunger-checkpoint-advance.mjs "$trial_dir/segment1.json" "$trial_dir/segment2.json" 3000 160
```

The last arguments are the absolute simulation target in seconds and the wall-clock budget for loading and stepping. Saving and strict reload verification occur after that budget. A step can cross the target. A wall-limited run saves forward progress if at least one step completed. Each input is a generated study envelope with the seed, calendar and random cursor. Use a new output path for every segment. The tool validates and reloads the serialized bytes before publishing them to the new path. The outputs use the existing tracer format. The detailed tracer can load a copy named `SEED-YEAR_SECONDS-COMPLETED_YEARS.json` in a fresh directory, where completed years are the floor of saved time divided by year length.

Save reconciliation and decode reconstruct transient plans. A sequence of checkpoint replays establishes forward progress and strict reload behavior. Exact parity with an uninterrupted playthrough requires separate evidence. This is an offline study tool. It uses the existing simulation, controls and save schema.

## Seed 2012 continuation

Both segments ran sequentially on `5aa7087b` from the existing generated 2012 checkpoint. Each reached its wall limit and produced a strict continuation. The year-2 input and the intermediate file remained byte-identical after the resumes. [Segment results](segments.json)

| Segment | Simulation time before and after | Residents before and after | Ready food at end | Headless advance |
| --- | --- | --- | ---: | ---: |
| From the year-2 checkpoint | 1,225.35 → 1,807.90 s | 11 → 17 | 249.77 | 4.16× over 140 s |
| From the new checkpoint | 1,807.90 → 2,319.90 s | 17 → 18 | 419.26 | 3.20× over 160 s |

The loss journal recorded two wildlife deaths across the two windows. The historical starvation window begins later. The ready-food observations above are checkpoint measurements.

## Verification

The [six focused checks](focused.log) on `7757f1fe` include a two-segment native regression. A reference step advances the random stream one draw at a time and matches the checkpoint command's clock and saved cursor. The tests also cover a wall budget that cannot advance, colliding output paths, invalid study envelopes, the hunger evidence reader and the save regression involving a war against player society 0. The read-only review identified the saved random cursor and calendar as fields that needed explicit round-trip checks.

Focused lint, [TypeScript, the development build and nine bundle checks](build.log) passed on the tested parent.

The [existing detailed tracer](tracer-proof.log), run unmodified on `7757f1fe`, opened a copy of the second output and advanced from 2,319.90 to 2,371.10 seconds. It recorded three samples, 18 residents and no village or traveler hunger at the final sample. It hit its 45-second wall limit before final save validation. The separate checkpoint command had already passed that validation for its stored outputs. All three replay inputs passed their [SHA-256 rechecks](integrity.log).

```bash
node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{hunger-checkpoint-advance,hunger-episode-evidence,war-on-player-save}.test.mjs
```

## Follow-up evidence

Continue 2012 toward seconds 4,200–4,530 and collect the detailed meal trace before the year-7 starvation window. Then advance 2014 toward seconds 7,200–7,800. Keep the first increase in hunger among villagers separate from hunger on expeditions. If ready food falls while usable raw reserves remain, trace actual kitchen staffing, inputs and meal receipts through the interval. If defense interrupts there, link the same resident's weapon return to fresh civilian work. C00 and the original famine scenarios remain open.
