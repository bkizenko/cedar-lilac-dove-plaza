# Repeated alarms at a gate · December 25

The previous two-town replay put an attacker's return point on impassable ground. With no route out, raider 5610 repeatedly attacked gate 3457. A stall of three seconds had been enough to trigger a search for a weak nearby wall. The game never checked whether breaking it helped the raider escape.

## Changes

* A retreating raider checks the current walking regions. If the exit is unreachable on foot, the existing siege route planner can identify a barrier on the way out. The raider still has to reach it and strike it. A route opening elsewhere ends the attack. When a landing is lost, a non-frontier party can walk back to a reachable raider camp, carrying its own supplies. No body or boat is created. The return still requires physical arrival.
* The replay now chooses an exit 96 metres away with a walkable, connected path at injection. The original eastward offset is available for a blocked-landing comparison. The observer records withdrawal orders, weapon returns and later interruptions. Its list of nearby foes is diagnostic. The actual target determines who a defender fought.
* An interrupted maker whose batch is already at the workplace can return the weapon locally. Carried inputs and outputs keep their existing routing. Resident 3539 still owned clothing project 5608 at handoff.

## Evidence and remaining failure

[Before and after summaries](outcomes.txt) use the same [disposable village](../defense-native-dec25/README.md) at 4,804.35 with two controlled attacks on each hall. Counts cover observed loans, including repeat borrowing. The original production and gathering requirements remain in force.

| Run | First wave gate attacks by 5610 | Danger waits at gate | Loan returns, both waves | Result |
| --- | ---: | ---: | ---: | --- |
| [86fd8710, blocked](before-blocked.jsonl) | 4 | 8 | 17/17 | Passed with extended observation |
| [86fd8710, connected](before-route.jsonl) | 0 | 0 | 5/6 | Maker still walking home at 120 seconds |
| [Changed, blocked](after-blocked.jsonl) | 0 | 0 | 6/6 | Failed fresh gathering requirement |
| [Changed, connected](after-route.jsonl) | 0 | 0 | 6/6 | Failed second-wave production or gathering requirement |

The earlier blocked log retains retreat order and target transitions, omitting repetitive samples in the same state. A gate attack counts each transition into attacking the gate. Danger waits count observations at a weapon handoff, not separate raids. First-wave borrowing fell from 13 to three in the blocked case. The connected baseline already had three. No defenders remained in the stand-down queue after either changed replay's recovery windows.

**Both changed replays still fail a work requirement.** On the connected route, 3539 reached the local hall two game seconds after the first recorded approach. A new encounter with team 1 fighter 3873 interrupted 3539 and 5529 before a receipt. Resident 5631 armed again to hunt. On the blocked route, 3539 delivered the clothing order at 5,007.85. No qualifying fresh load arrived even during extended observation. A changed occupation after production does not satisfy that check. These results establish weapon return, leaving uninterrupted food and work recovery unresolved.

Next trace the first attack involving 3873, determine whether the alarm was warranted, and follow each original assignment through a second interruption. Keep existing food, production and custody checks. C00 stays open. No publication to the player build pending review.

## Checks and scope

[78 focused checks](checks.txt) passed, including a genuine closed perimeter taking damage, a different exit opening, a jam on open ground, lost landing, overland fallback, food delivery, and cargo preservation. [Failures during development](regressions.txt) show the old gate choice, missing overland fallback and the unnecessary workshop trip. [TypeScript, local bundle, both workers and isolated Chrome](build.txt) passed. The browser used a fresh temporary profile at 1280×720 on a separate port, saved a new village and continued with matching seed and population. Live 8126 remained on 73021bda.

These rules apply in ordinary games to retreating raiders and returning militia of any society. They address measured travel and repeated attacks. A gate blocking the only exit can still draw defenders. A passable way around it should let the raider leave. No changes to controls, art, layout, Auto defaults or save fields. Owner review pending.

## Repeat

Run on Node 22.15 with the synthetic checkpoint from the previous study. The last two commands currently exit 1 for the reasons above.

```sh
npm run typecheck
export NODE_OPTIONS=--experimental-strip-types
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{raid-exit-gate,gate-routing,gate-integration,sea-raider-return,sea-raiders,raid-intent,raid-fight,demobilization-full-cache,defense-native-orders,post-defense-work,post-defense-towns,defense-work-trace}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-two-town.mjs .play/return25/continued.json --follow-work
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-two-town.mjs .play/return25/continued.json --follow-work --blocked-offset
```
