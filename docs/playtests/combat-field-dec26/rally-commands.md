# Dec 26 Rider orders after rally

On `bb0be557`, three cases in `scripts/battle-field-retreat.test.mjs` stopped before issuing the order under test. The previous 12-on-12 seed-5 setup left zero player riders on the field after 60 simulated seconds. It had expected exactly one rider.

The new seeded Battle Field setup raises one rider and one stationary spear. It issues a targeted Attack, breaks and rallies the rider through the production battle functions, then steps the normal simulation. The test stops relying on the survivor count in a separate competitive matchup. The existing 12-on-12 retreat scenarios still run.

| Orders after rally | Observation |
| --- | --- |
| Wait for orders | Rider stayed at the same position for 20 seconds. HP was unchanged on both sides and the result remained open. |
| Explicit Hold | Same position, HP and unresolved result for 20 seconds. |
| New targeted Attack after Hold | Rider travelled over 20 metres from his post and dealt 15.33 HP to the selected spear after 3.65 seconds. |
| Explicit Retreat with another rider attacking | Rally kept the retreat destination and left the ally on Attack. In the separate arrival case, the rider reached home in 3.10 seconds and held until newly ordered. |
| Judged fallback | Rider reached home in 3.10 seconds and resumed Attack. |

All eight cases passed. The two selected C00 controls cover repeated alarms and strict Continue, including four cooked meat from the same batch after the same resident returned one spear, and retention of personal arms after manual stand-down. The original mature two-town checkpoint remains unavailable. No C00 or C02 acceptance gate was closed.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/battle-field-retreat.test.mjs
```

## Next checks

1. C00 retains first priority when the original checkpoint is accessible.
2. For C02, use isolated larger battles to measure input-to-order latency and record rendered FPS with simulation advancement. Include a mixed selection of two rallied riders and an explicitly withdrawn rider, so independent orders can be checked across the whole selection.
3. Read-only specialist review located a separate Claude-owned planner gap. Existing tests force a plan and observe casualties. A balanced, unforced replay should show the plan selection, wing displacement and release into contact. Trace the wider planner sight against the default odds passed by the band judge and check whether early plan creation locks in an empty choice.
4. The matched campaign drill comparison remains open under C01. It needs campaign fear and recovery measurements.
