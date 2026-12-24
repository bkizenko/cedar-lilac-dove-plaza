# December 24 · Hunger evidence for seeds 2012 and 2014

The [standalone checkpoint command](../hunger-checkpoint-dec24/README.md) can save later progress after a bounded resume. The detailed tracer still reads the same checkpoint format.

The generated runs used the study settings confirmed on issue 4. Normal difficulty, a 600-second year, full Auto and 512× requested speed. The two worlds ran sequentially on main `da0f232b`, with a 200-second wall-clock bound per world. These are newly generated worlds, separate from the earlier study saves and the owner's village.

## The original collapse windows

The [07:04 ET study archive](https://github.com/bkizenko/cedar-lilac-dove-plaza/tree/80fddbf1e24101233d7b06c9a9cd102d558db033/study-20261224-1204-fa10ffa1) reports 32 worlds at source `fa10ffa1`, with 600 seconds per year. Its compressed traces describe choices, lifetime activity and yearly outcomes. It does not include checkpoints. The [selected source rows](historical.json) retain the annual reserve and population and the first and last inferred hunger deaths.

| Seed | Last annual reserve before first inferred hunger death | First inferred hunger death | Inferred hunger losses | First annual sample with zero population |
| --- | --- | --- | ---: | --- |
| 2012 | Year 7, 22 people, 28 seconds | 7.32 | 20 | Year 8 |
| 2014 | Year 12, 46 people, 13 seconds | 12.44 | 36 | Year 16 |

## Generated current-main comparison

| Seed | Last sample | Residents | Lowest sampled ready food | Native fatal losses |
| --- | ---: | ---: | ---: | --- |
| [2012](2012-evidence.json) | 1,586.0 s | 16 | 25.6 | None recorded |
| [2014](2014-evidence.json) | 1,252.5 s | 19 | 28.1 | One wildlife death |

Both runs reached the wall limit with no sampled local or away hunger at the trace's threshold and no sampled rise in a matched locally fed adult's hunger. Both were still in year 3. The original collapse windows remain beyond these samples. The 200-second bounds included initialization. They yielded about 7.93× and 6.26× headless simulation advance respectively, with no rendering.

Both worlds wrote strict year-1 and year-2 checkpoints. The later main revision `50381676` [strictly loaded each year-2 checkpoint](reload.log) from the earlier gameplay code, restored its random stream, advanced a native step from 1,225.35 to 1,252.55 seconds and strictly re-encoded the result. Both input files stayed byte-identical. The existing tracer can replay an annual checkpoint using its fourth argument. Annual checkpoint writes currently run only on fresh starts, so an interrupted resumed trace cannot save its later progress through that interface.

## Reading the evidence

The diagnostic scans the detailed work trace and records three separate sampled windows. Ready-food stock can round to zero while raw rations still cover demand. Exposure in village meals comes from the simulation's local demand calculation. Exposure among independently provisioned people is tracked separately. An increase across samples for the same locally fed adult can reveal trouble before the threshold at 45. Children are counted in the meal totals but the detailed adult trace cannot identify their individual changes.

Deaths recorded by the native loss journal stay separate from the tracer's inferred causes. The first and last rows bracket observations. A wall-killed segment has no final strict-reload marker, and a final positive signal stays open. Annual checkpoints are written only after strict validation. Record an actual decode and step separately if claiming successful reload.

```bash
probe_dir=$(mktemp -d)
for seed in 2012 2014; do
  status=0
  HUNGER_DETAILS=1 HUNGER_CHECKPOINTS="$probe_dir/generated" \
    timeout 200s node --import ./scripts/game-loader.mjs scripts/hunger-work-trace.mjs "$seed" 9 600 \
    > "$probe_dir/$seed.jsonl" || status=$?
  printf '%s exited %s\n' "$seed" "$status"
  test "$status" -eq 0 || test "$status" -eq 124 || break
  node scripts/hunger-episode-evidence.mjs "$probe_dir/$seed.jsonl"
done
```

## Verification

The [three analyzer tests](focused.log) cover the distinct food and hunger signals, the same-resident comparison, unfinished traces and separation of inferred deaths from fatal events. A read-only review checked the simulation's village meal accounting and the limits of the trace's worker-level data. It confirmed that emergency raw meals can still feed residents when the ready stock is zero.

Focused lint, [TypeScript, the development build and nine bundle checks](build.log) passed on `50381676`. Main advanced by a design document only to `ca61708c`; the analyzer tests were repeated there.

## Follow-up signals

First, enable strict, opt-in continuation writes to fresh output paths so bounded replays can reach the historical windows without repeating the opening. Continue seed 2012 toward seconds 4,200–4,530, then seed 2014 toward seconds 7,200–7,800. If local hunger rises while raw stores remain available, inspect the first stalled hearth or mill, its assigned worker and its fuel. If exposure rises only away from home, match the affected traveler to the actual provision load and trip duration before changing village food work. C00 and the seven famine replays remain open. No acceptance gates changed.
