# Dec 24 · Finding a natural two-town defense fixture

This is a C00 diagnostic. It starts a disposable Normal game, enables standard Full Auto and Expansion through public commands, and lets the native simulation run. It adds no people, buildings, weapons or enemies.

[Later Dec 24 continuation](../defense-growth-resume-dec24/README.md) adds explicit partial checkpoints. It reached a real three-raider wave after strict reload. One working hall remains the limit of the native evidence.

A checkpoint needs at least 24 residents and two living finished halls. Each hall needs two assigned adults physically in its own town and at least one resident who delivered cargo near that hall within 180 game seconds. The observer consumes the native event journal in sequence, rejects gaps, and checks the nearest hall instead of reading home assignment alone. It also reports per-hall nourishment flow separately from communal food. A successful checkpoint must pass strict write validation and round-trip with the same clock and household assignments. A timeout never writes a save and exits 2.

## Evidence

The [first native run](seed-minus1173128550.log) used 624989fa and seed −1173128550. After 210 wall seconds the game reached 2,078 simulation seconds. The village fell from seven people to one at the last sample. Food reached zero and no hall was started. The frontier-wave counter remained zero. The six armed residents earlier in the run cannot establish a post-raid work lock because there is no established causal link to a raid.

[Updated trace](current-seed.log) on 2e47a317 reached 1,502 simulation seconds with 15 residents, one finished hall, ten adults present at that hall and three recent local deliverers. Expansion called for 19 residents. The village had 605 ready nourishment and two recorded wildlife deaths. No frontier wave, incoming invasion or borrowed alarm weapon was recorded. The run stopped at its simulation limit without writing a checkpoint. The traces describe separate revisions and limits, so the outcome difference does not isolate a gameplay cause. [Observer and build checks](build.log) cover the event filter, empty hall rejection and the live alarm predicate. Two wider runs on the unchanged game source passed [9/15](focused.log) and [3/7](tests.log). The red cases include a retreat or return phase that the fixture did not reach, timber work restarting with the spear already returned, and two dry-ground holds during controlled town contact. These are open test failures. Their assertions were left intact.

## Next evidence, in order

1. Extend the latest −1173128550 run past 1,500 game seconds from the same opening, or try seed 123456, which reached 16 residents at 1,198 game seconds in the earlier Rapid pilot. Get a naturally grown, strict two-town checkpoint. Keep Normal difficulty, enable Expansion, and record whether the bottleneck is the first hall, a volunteer offer, survey, construction or occupancy.
2. Use that checkpoint to follow an actual hostile band to a town; a wave counter alone can include peaceful visitors. Track the same temporarily armed civilians through quiet time, weapon return, restored assignment, fresh gathering and actor-attributed cargo delivery after a strict mid-return reload. Track standing duty and renewed threats separately. Daughter-town Auto policy is independent of the capital toggle.
3. Rebuild the failing controlled raid fixtures on current reachable terrain with genuinely hostile attacking actors. Keep exact weapon totals, original locked jobs, strict mid-return saves and delivered-cargo checks.

No game behavior, age gates, visuals, controls or save schema changed. Campaign, Test Lab and the owner’s browser were left alone. No local release is associated with this tooling change.
