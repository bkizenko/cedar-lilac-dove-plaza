# Dec 24 · Keeping nearby hearths available for deliveries

A returning cook can claim a fire across the map while still at the store. In the [earlier trial](../window24-dec24/README.md) a new central fire on map 42 was booked at 51.73 s from 213 m away. At 53.33 s a free resident 11 m from the fire had a fish recipe available. At 96.53 s the first cook was still carrying the paid batch. There were 29 nearby reviews in that interval. On 7 the next booking at a new fire came from 139 m away and was followed by nine nearby reviews. We reproduced these cases in isolation. Neither building trial is included.

## What changed

Ordinary Auto still tries the returning worker's own town first for equivalent recipes. Before using the last place at a distant fire, it now looks for an eligible adult there bringing home enough fish or grain for a batch. The carrier must be nearer to both the hall and the fire. Porridge also needs water. A posted worker, a locked job, a paused settlement or a stalled delivery cannot hold the place. Only a distant fire with one slot left triggers the search. All recipes in that decision share the result. An incoming batch creates no job and no stored food. A normal delivery, payment and walk are still required.

The first implementation that deferred only cooking let the same distant worker book the fire to smoke fish. It also increased hunger losses on map 7 from two to three. The final check covers that use of the fire too. Hearth bread keeps its existing priority. Council dispatch, general timed reviews, extra slots, manual assignments and already paid work retain their existing rules.

## Three generated maps

Ten towns, 1,000 residents per map, empty stores, ordinary Auto and 16× requested. Measured for 180 steps of 1/30 s through 96.53 simulated seconds. [Original log](original.log) has the two probes above first, then the three unchanged maps on 6ba188b. [New log](final.log) has only the three maps. Every run checked simulation errors, strict snapshot validation and reload population.

| Map | Cross-town starts | Nearby reviews during remote carry | Cooked output | Total food consumed | Hunger losses |
| --- | ---: | ---: | ---: | ---: | ---: |
| 42 | 9 → 5 | 49 → 22 | 40 → 56 | 1180.72 → 1115.18 | 2 → 2 |
| 7 | 8 → 6 | 55 → 24 | 16 → 32 | 1067.96 → 1111.95 | 2 → 2 |
| -1173128550 | 4 → 3 | 35 → 29 | 0 → 4 | 1089.25 → 1126.47 | 1 → 0 |
| Total | 21 → 14 | 139 → 75 | 56 → 92 | 3337.93 → 3353.60 | 5 → 4 |

Town means nearest finished hall. Distances are straight lines at assignment. The trace counts new recipes beginning with `cook`. A nearby review is a free worker's meal check with a stocked cooking recipe while local fires are busy and the remote cook is still carrying before observed work. Reviews can repeat and do not establish that a job would pass every access check. Production and consumption are separate game counters. A nearby return may change direction or deliver to another store. No travel time or arrival is guaranteed.

Map 42 received and consumed less food overall despite higher cooked output. Hunger still killed four residents across three starts. Three short runs give no guarantee of long-term survival. On 7 a 149 m booking and a delivery check just 12 m away were recorded in the same simulation step. The distant cook started work 45 s later. **Next for V04** trace the order of those two events and compare supply arrivals and hunger on 42 over a longer interval before extending the preference.

[All 28 focused tests](checks.log) passed, including a real worker delivery through to a cooked batch, cancellation, paused policy, water, spare slots, locked and distracted workers. The separate [known porridge failure](../window24-dec24/original.log) remains outside this run. [Typecheck and six bundle checks](build.log) passed. [Disposable Chrome](browser.log) measured 3.78× over 15 seconds after warm-up with 16× requested. V04 remains open.

**Design check.** This changes worker choice in ordinary Auto across the player's capital and settlements in shared-route worlds. Rival teams use separate dispatch, with no player delivery review. No new switch. A plain new game still starts with Auto off. The goal is to feed nearby residents when local work is delayed by long journeys. No new art, cost, resource, control or save field. The [1280×720 view](after.jpg) shows the existing docks, guide and warnings clear of one another, with 997 residents still hungry. Once released, Boris should see more nearby workers cooking their deliveries. Source only. The running village, Lab and live release were untouched.

## Reproduction

Use Node 22 in a disposable checkout. Generate the same three starting maps using the [housing instructions](../fire24-dec24/README.md). For the original log, use 6ba188b with copies of the scripts from this folder. The patch goes only into the isolated copy.

```sh
mkdir -p .play/arrival24/src/game
for name in inspect trace measure;do cp docs/playtests/arrival24-dec24/$name.mjs.txt .play/arrival24/$name.mjs;done
cp docs/playtests/arrival24-dec24/read.py.txt .play/arrival24/read.py
cp src/game/cerealProcessing.ts .play/arrival24/src/game/
git apply --directory=.play/arrival24 --include='.play/arrival24/src/game/cerealProcessing.ts' docs/playtests/window24-dec24/buildonly.patch.txt
(
for map in 42 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/arrival24/inspect.mjs .play/arrival24/trace.mjs fire $map || exit 1;done
for map in 42 7 -1173128550;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/arrival24/inspect.mjs .play/arrival24/trace.mjs observe $map || exit 1;done
) >.play/arrival24/original.log 2>&1
```

On the updated checkout with the same maps and trace scripts, run

```sh
(for map in 42 7 -1173128550;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/arrival24/inspect.mjs .play/arrival24/trace.mjs observe $map || exit 1;done) >.play/arrival24/final.log 2>&1
python3 .play/arrival24/read.py original final
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{local-auto-kitchen,fam9-hearth-hold,urgent-parallel-meals,council-kitchen,production-slot-snapshot,auto-hut-cost}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=arrival24 HW_LOCAL_STATIC=.play/arrival24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/arrival24/static/local-play.html .play/arrival24/static/index.html && node scripts/bundle-smoke.mjs .play/arrival24 && node .play/arrival24/measure.mjs after
```
