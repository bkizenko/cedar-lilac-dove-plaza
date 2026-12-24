# Dec 24 · Where cooks travel and how kitchen space is checked

Cooks keep their assignments. When the village compares recipes and locations, it counts occupied workspaces once for that decision. Starting a job checks live capacity again. Nothing is cached between decisions, even within a single simulation step.

## Three 1,000-resident maps

Ten towns per map, empty pantry, ordinary Auto, 16× requested, 180 steps of 1/30 s, 96.53 game seconds at the end. Town is the nearest finished hall at assignment, using actual worker and workplace positions. [Original](base.log) and [changed](after.log) runs matched all 26 recorded cooking starts, their final phases, recorded busy events, delivered and consumed totals, losses, random states and population after strict save validation and reload.

| Map | Cook starts | Cross-town | No finished hearth in origin town | Local hearth occupied | Completed local | Completed cross-town |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 42 | 10 | 8 | 7 | 1 | 2 | 0 |
| -1173128550 | 3 | 3 | 3 | 0 | 0 | 0 |
| 7 | 13 | 7 | 4 | 3 | 5 | 0 |

Of 18 cross-town trips, 14 began where there was no finished hearth. Six left the same central hall on seed 42 between 39 and 45 seconds, carrying ingredients toward fires 143–224 metres away in a straight line. At the end, two were working and four still travelling. Across the three maps, 180 of 397 worker-specific reviews with cooking on the recipe list found local fires already occupied. Those are repeated observations, not distinct workers or a measure of time spent waiting. The trace checks for a paid project at each ordinary single-slot fire. It does not establish that each recipe could have been paid for, or that a long trip would never finish.

## Cost and limits

[Comparison](comparison.log) shows 13,926,222 resident visits for occupancy checks on base and 1,196,106 after. The old check traversed the population twice for repairs. The new check handles both in one pass and shares counts across candidate sites and recipes. The isolated benchmark compares the updated live check per candidate with a single snapshot per review, using 500 reviews of eight sites and three recipes. Median time over seven runs was 27.18 ms versus 1.17 ms. This measures that operation alone. No claim of a comparable speedup for the whole game.

[27 focused checks](tests.log), typecheck and the bundle smoke test passed. [Isolated Chrome](build.log) ran seed 42 at 4.16× with 16× selected, 7.80 fps over 15 seconds, with no page or simulation errors. [1280×720 view](after.jpg). V04 remains open.

**Design check.** All societies use the same capacity rules from a normal start. Repairs, paid jobs and returning loads keep their existing effects. No change to materials, unlocks, society goals, controls or save fields. Players see the same cooking orders. This check used generated worlds only. The campaign and Test Lab stayed untouched.

**Next.** Trace why a busy central hall lacks a working hearth while other towns have one. Compare available materials, site placement, permitted Auto scope and construction priorities before changing how work is assigned. Keep construction permissions intact.

## Repeat

Use separate checkouts of 5fd83e7 and this revision with Node 22. Copy these scripts into each scratch directory. Use the same [synthetic inputs](../fish24-dec24/README.md). Save the three-map command output as base.log on the original checkout and after.log here. Place both logs together in .play/slots24 before comparison.

```sh
python3 docs/playtests/fish24-dec24/prepare.py.txt
for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fish24/large.mjs $map || break;done
mkdir -p .play/slots24
for name in meals inspect measure compare bench;do cp docs/playtests/slots24-dec24/$name.mjs.txt .play/slots24/$name.mjs;done
for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/slots24/inspect.mjs .play/slots24/meals.mjs observe $map || exit 1;done
node .play/slots24/compare.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/slots24/bench.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{production-slot-snapshot,slot-fill,local-auto-kitchen,council-kitchen,armor-repair,garment-repair,urgent-parallel-meals}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=slots24 HW_LOCAL_STATIC=.play/slots24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/slots24/static/local-play.html .play/slots24/static/index.html && node scripts/bundle-smoke.mjs .play/slots24 && node .play/slots24/measure.mjs after
```
