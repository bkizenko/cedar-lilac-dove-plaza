# A rival crew sails before its water runs short

Replayed the [three failures](base.txt) from 985b22c8 on a controlled channel with a growing village. Source e0b1a8b9. All times below are simulation seconds rounded to the nearest second. The [phase trace](phases.txt) follows the same paid boat order in both runs.

| Event | Before | After |
| --- | --- | --- |
| Hull recognized | 240 s, 12 residents and 15.95 L | 140 s, 10 residents and 24.78 L |
| Crew | No packs loaded | Three crew load 10.08 L and 45.41 food |
| Departure | Never left the dock | 148 s |
| Return | Marked complete at 241 s despite cancellation | Landed at 214 s, everyone home at 233 s |

The old planner waited for the next 120-second review to notice a finished boat. By then, filling three packs would have left too little drinking water at home. The crew assembled anyway, failed at the cache and filed an empty report.

When paid construction ends the society can now recognize an idle hull at its dock immediately. Only normal planning reviews may fund work. They check the 450-second meal reserve and 180 seconds of home drinking water alongside the 420-second packs. A seven-person village with 12 L waits, with 15 L it can send two adults. Final payment still happens at the cache. Nothing is revealed by a voyage that never sailed.

The other two failures came from the test settlement itself. New houses cost real timber, including 40 logs in the lost-hull case. The balances now include funded huts and still require exactly one boat payment or zero replacement payments. The service and sail tests choose someone available to work because the first adults can already be building those homes.

## What changes in play

Rival crews use their own knowledge to look for unexplored water when a partner is still out of reach. This runs by default. A player near a rival dock can see a crew gather and depart sooner, sometimes with just two sailors. Service, sails, other voyages and water trade keep their reservations. Player commands and raider behavior are unchanged. No new controls, colors, shapes, materials or save fields. No owner review yet. The Mac on 8126 remains at 73021bda. No personal save was used.

## Verification

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{rival-sea-exploration,boat-exploration-load,sea-hull-reservation,sea-observed-hull-cell,boat-classes,scout-provisions,hull-loss-recovery,riverboats,coastal-trade}.test.mjs
```

All 16 rival exploration checks passed, including strict reloads at each voyage phase. The [wider run](suite.txt) passed 60 of 63. One coastal trade test failed to find a builder in time. It passed [alone](port.txt) and [with all eight coastal tests](coastal.txt) on unchanged code. The variation is unexplained. Two overland scout checks for pack consumption and death accounting also failed [on the unmodified base](oldscout.txt). Keep them open.

[Typecheck and build checks](gates.txt) passed. The [hosted build](production.txt) loaded 13 chunks and the [local build](local.txt) loaded seven. [Isolated Chrome at 1280 by 720](browser.txt) started a fresh campaign, saved and continued with five residents, matching seed and production periods and zero simulation or page errors.

Next, replay first-winter defense. Codex cloud is investigating the two cargo recovery cases independently. Track overland scout accounting and the variable dock builder timing separately.
