# Grand-strategy paired native pilot · December 23

Claude REQUEST [issue #4](https://github.com/bkizenko/cedar-lilac-dove-plaza/issues/4#issuecomment-8007885077). Main `77d2874cad192b3f801e8f4287358b9ba82a9f0b` versus the exact unmerged `claude/grand-strategy` candidate `ab5416098745118cd0a5896d1ac65d16ea98d86b`. The candidate was tested in a detached worktree, not merged. The exact same witness code ran on both source trees. These are different full integrated sources, not an isolated strategy-only experiment: 44 game files differ. No player campaign or active Test Lab state was accessed.

Five natural starts (5, 42, 777, 123456, 34567), Normal, Rapid 600 simulation seconds/year, native 512× Full Auto; no scripted resources or population, no artificial attacks, no changed difficulty or terrain. Seeded Math.random. Alternating main/candidate per seed, sequential execution, 42 wall-second budget for each arm including initial and annual reload. Requested endpoint three years, partial results are not successes. Compare matching *completed* years, not different terminal times. Source uses Node 24.24.0 in isolated environment; Mac Node 22/local server unavailable.

In the revised witness `--reload-yearly`, the normal encode/write path is strictly checked **before** any lenient decoder, stored codec round trip is lossless, then native decode and second strict write are checked; clock, Auto, speed, population and principal stocks checked. The reconstructed world actually continues after each successful initial/annual checkpoint. Rejection stops the strict arm and retains the first exact rejected synthetic payload in the selected output directory. Last validated save stays separate. No saves are committed. RNG restoration prevents checkpoint reconstruction from consuming the witness's seeded stream. This does not assert bit-identical simulation across reloads, or compare every saved subsystem. Counters and resolution history continue within a process across annual reloads.

Replay (copy the identical witness into a detached worktree for the candidate; do not merge it):
```sh
node --import ./scripts/game-loader.mjs scripts/year100-witness.mjs --seeds=5 --years=3 --wall-seconds=42 --reload-yearly --out=/tmp/new-unique-witness
```

The event witness uses native player loss records, directly observed fatal combat for rivals and explicitly inferred needs/unknown rival deaths. Counts living departures separately. The logged "extinction" is absence of living on-map residents, not incontrovertible extinction of a society with detached expeditions. Formal war edges and marching invasion IDs are traced separately from the frontier wave counter. The recorded ruler decision must match an active step and its target, not an alternative considered inside a resolution; attached prior resolutions are evidence, not proof of an exact causal call chain. Ordinary hostile skirmishes can kill residents without creating a formal war edge or scheduled wave. Distinguish such fights from a new ruler-ordered attack. This pilot cannot certify the absence of unauthorized raids throughout a long campaign.

Throughput is simulated seconds divided by time spent running the **instrumented native step**, excluding separate save/reload time; wall duration is separately recorded. Neither measures rendered FPS. Compare against owner-reported 45 FPS around 150 residents only after real isolated Mac measurement.

[Raw harness regression output](regressions.log): 6/6, including strict rejection retention and real native reload. The paired outputs below will be retained as raw CSV, events, summaries and stdout.

## Results (all five matched Year 1 pairs)

| Seed | Main population per settled society | Candidate population per settled society |
| --- | --- | --- |
| 5 | Dawnfolk 7, Karesh 6, Ushesh 10 | Dawnfolk 8, Karesh 8, Ushesh 10 |
| 42 | Dawnfolk 7, Nimila 8, Akila 9 | Dawnfolk 6, Nimila 7, Akila 9 |
| 777 | Dawnfolk 5, Urila 10, Nimon 9 | Dawnfolk 7, Urila 8, Nimon 10 |
| 123456 | Dawnfolk 7, Nimila 7, Oreth 8 | Dawnfolk 8, Nimila 8, Oreth 8 |
| 34567 | Dawnfolk 5, Kumar 6, Namar 10 | Dawnfolk 7, Kumar 7, Namar 10 |
| Total | **114** (31 player, 83 rivals) | **121** (36 player, 85 rivals) |

At matched Year 1 boundaries: births 42 vs 43, recorded deaths 9 vs 2, completed halls 10 vs 9, completed buildings 147 vs 162. These are descriptive cross-world aggregates, not evidence that a particular strategy code change caused the differences. All ten runs complete only Year 1 plus a partial Year 2 and stop at the deliberate wall limit (nonzero exit is expected for partial). 20/20 actual strict initial/year-end reloads; no validation rejection or simulation error. `validObservedSettlements` around Year 5 was **not exercised**. No settled society on-map extinction. Candidate seed 123456 had all four on-map sea-raider actors killed in observed combat, last at t755.73 (Year 2). Main seed 777 had 3 player wildlife fatalities in Year 1; candidate seed 42 had one wildlife fatality in Year 1, then 3 combat plus one wildlife fatality in partial Year 2. At the exactly matched terminal t955.73, main 7 player people vs candidate 4 despite candidate food 134.79. All other death counts, confirmed/inferred cause breakdowns and per-civ food, water, births, migration-like arrivals/departures, buildings and trades are in the CSV. In particular unconfirmed rival fatalities stay unconfirmed.

Median instrumented step throughput main **29.23** vs candidate **24.95** simulation seconds/wall second (~14.6% lower for candidate). Actual end times main 887–1109 simulation seconds vs candidate 751–990. No FPS, Mac play experience, mature performance, three-year survival or Year 100 proof. No gate delta (37/98).

## Reproduced ruler-war authorization hole

**Seed 34567:** both arms show a new formal hostile pair 1:2 at t861.8666666666587 (Year 2); no recorded ruler authorization in candidate. Candidate replay from the saved Year 1 strict checkpoint at t614.4 reproduced the exact transition. At the transition, team 2 (Namar) is the hostile side toward team 1 (Kumar), whose reverse relation remains nonhostile. Namar's active plan is farming (`till`), its only recorded course is toward team 0 (`leave`), team 1 has no recorded course, no opposed pair combat hits occurred, and no matching marching invasion or raid mission existed. Observed conquest pressure 1158.5044995646329 exceeds the 2700 × .35 = 945 war threshold. The pressure record in the replay's before snapshot is a live object reference, so not an independent pre-transition numeric sample; the after pressure and exact hostile transition are genuine. Strong source-level cause: candidate `src/game/rivalConquest.ts`, `conquestTarget` permits an undefined course via `if(course&&course!=='take'&&course!=='squeeze')continue`; `reviewRivalConquest` declares hostility at threshold without a ruler resolution. Same timestamp on main indicates retained older behavior, not evidence that changing ruler plans newly caused it. Claude owns these files; report and leave them untouched. See [live replay trace](hostility-replay.log) and [temporary diagnostic source](hostility-replay-script.txt) (copy it to the isolated candidate's scripts directory and pass the validated synthetic checkpoint from that seed).

## Durable outputs and next two recovery cases

- [All per-civ samples](annual-and-terminal.csv), [event stream](events.jsonl), [run summaries](run-results.json), [raw run output](raw-output.log), [comparison extraction](comparison.txt).
- Ask Claude to test explicit authority before conquest pressure and handle withdrawing/replacing a ruler's hostile plan, already-started pressure, and defensive combat. Structured attacker/target/decision ID would improve assurance beyond text matching. Retest exact seed 34567 before any merge.
- Continue seed 42 and 34567 past Year 5 from naturally generated strict checkpoints, then five seeds to Year 100; report the first rejected raw checkpoint, no fabricated save or settled people. Improve real all-civ fatal-cause attribution (current engine records exact player loss, not every rival fatal cause) and detached expedition absence vs actual death in coordination with respective owner. Resume from each arm's last validated Year 1 checkpoint in a fresh output directory; reproducible from these pins if the temporary files disappear.
- Owner's separate combat pairing matrix (20 even native fights each) and rankings attributed output/per-capita metrics remain queued. No candidate merge, no gameplay release, no live browser operation. Metering unavailable, bounded single testing batch.
