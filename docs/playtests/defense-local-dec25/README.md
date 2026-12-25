# A shorter trip to return weapons · December 25

In the [two-town replay](../defense-native-dec25/README.md), a militia member walked to the assigned home hall across the map after defending another town. The recall routine always tried the home hall first, even though the weapon handoff already allowed any reached supply entrance owned by the same society.

For a militia member standing down with only the kit, the simulation now checks supply sites in order of straight-line distance and uses the first with a reachable entrance. Ordinary recalls, repatriation, active production projects and cargo deliveries keep the home preference. The existing safety, eligibility, frontage, stock accounting and barracks fallback checks still run. A nearer site can still require a longer walk around an obstacle.

## Same resident, two routes

The [baseline](before.jsonl) and [changed replay](after.jsonl) both reached the same point at 4,956.10. Resident 3371 was 31.37 metres from hall 3467 and 267.47 from home hall 3442. Both runs ended this trip in civilian work status. The records measure time from the first observed approach to the actual handoff.

| Run | Return time | Elapsed game seconds | Store | Assigned home |
| --- | ---: | ---: | ---: | ---: |
| 12746dba | 5,065.35 | 109.25 | 3442 | 3442 |
| Local return | 4,960.85 | 4.75 | 3467 | 3442 |

This saved 104.5 game seconds for that resident. Their original weapon issue was outside the observed loan history. Each run recorded 23 physical returns, including all 17 observed loans. Neither wave left a pending stand-down after its 120-second recovery window. Eight interrupted batches were delivered by their original makers, including eight bread and four cooked fish. This was a controlled replay of the same synthetic 28-person village with two injected attacks per wave. The sequence of ordinary new band departures was suppressed, as in the previous study.

## Timing and follow-up

The first [short run](short-window.txt) with the new route failed the final fresh local load check. The two fixed recovery windows passed their weapon and production checks. The baseline had one fresh wood receipt by then. The changed simulation had none. The study now offers an optional observation period after those same checks. It keeps the original fresh-load requirement and records the extra time separately.

An interrupted cordage project released a temporary lock when its maker finished delivering the original paid order. The observer now records any subsequent changed occupation separately only when the same maker completed the same project and was released from its lock at that instant. A standing food role, an earlier change or a different maker cannot qualify. This is a measurement change only. A later delivery in a different occupation cannot satisfy the original fresh-load check.

With follow-up enabled, resident 3538 delivered 22 wood at the smaller hall 0.75 seconds beyond the window, after delivering the cordage. Resident 3524 delivered one wood at the larger hall 20.5 seconds beyond the window, meeting the original fresh-load condition. This was later than the baseline. We have no evidence that the town as a whole gathers faster. Next measure why repeat alerts keep borrowing weapons during gate attacks. The eight danger waits still involve the wounded raider attacking gate 3457. Do not dismiss active breaches as harmless departures.

## Verification

[Regression cases before the fixes](regressions.txt) cover the cross-town walk and temporary project lock. All [89 focused checks](checks.txt) passed. They include recall, hostile ownership, food and packed weapon cargo, danger, guard duty, multiple attacks and the production observer. [Local build and isolated Chrome](build.txt) cover TypeScript, both workers, a new game at 1280×720, the Expansion panel, save and continue. The browser used a disposable profile on an ephemeral port. No live game or player saves were opened.

This applies in ordinary games to any society with returning militia. The goal is to reduce idle travel after combat without moving a resident's home or creating equipment. No controls, art, new persisted fields or Auto defaults changed. A defender visiting a friendly town can hand back a weapon there and resume civilian work without another click. Owner review remains pending. The live release stays on 73021bda.

## Repeat

Use Node 22.15 and the same disposable growth checkpoint identified in the previous study. Omit the follow-up flag to reproduce the shorter observation. The baseline used the added distance logging with the original routing.

```sh
export NODE_OPTIONS=--experimental-strip-types
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-native-orders,post-defense-work,post-defense-towns,defense-work-trace,defense-grow,defense-civilian-alarm,demobilization-full-cache,defense-horn,defense-retreat,solo-recall,camp-anchor,conflict-stand-down,recruited-standing-service}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/defense-two-town.mjs .play/return25/continued.json --follow-work
npm run typecheck
```
