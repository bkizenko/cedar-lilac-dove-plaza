# Dec 24 · Kitchen staffing and returning hunters

## Why a hunter walked 195 metres

On map 7 at 29.33 seconds, worker 2881 paid for a fish batch 149 m away. At that instant residents 2967 and 2969 were both returning to that town with nine raw meat, one hide and two bones each. They had yet to unload. In the same simulation step, 2967 delivered, found the hearth 12 m away occupied by 2881 and took a meat batch 195 m away. 2969 went 383 m. See the first three reviews and jobs 3903–3905 in the [baseline](baseline.log). Distances are straight lines from the worker at assignment to the fire.

We tested leaving the last hearth place for an eligible hunter already at stores with room for the full load. [The trial](hunters.log) let 2967 cook 12 m from home, with no early credit for meat, hides or bones. On map -1173128550 it also replaced a 188 m trip with a 22 m trip. But that map lost a resident to hunger and consumed 118 fewer food units over 96.53 seconds. **The hunter change was withdrawn.** The [trial patch](trial.patch.txt) is for reproduction in isolation only.

| Map and time | Ready food produced | Total food consumed | Hunger deaths |
| --- | ---: | ---: | ---: |
| 7 at 96.53 s | 32 → 24 | 1111.95 → 1107.96 | 2 → 1 |
| 7 at 192.53 s | 104 → 96 | 2432.33 → 2497.32 | 12 → 10 |
| 42 at 192.53 s | 124 → 124 | 2190.86 → 2190.86 | 9 → 9 |
| -1173128550 at 96.53 s | 4 → 8 | 1126.47 → 1008.23 | 0 → 1 |

[Extended 7](long7.log) runs the experiment first and baseline second. We also compared 42 with the code *before* the [fish and grain preference](../arrival24-dec24/README.md). In the final run in baseline.log, 6ba188b consumed 1180.72 by 96.53 s versus 1115.18 on 10aec6e. By 192.53 s the newer code had caught up, consuming 2190.86 versus 2186.59, producing 124 versus 48 and losing nine residents to hunger versus fourteen. This is one short, repeatable comparison. Hunger remains severe on all three maps.

## What changed in source

The number of adults available to determine the kitchen staffing limit stays the same while a single review starts batches. We now count once for an urgent dispatch and reuse that number for grain and cooking. Actual active jobs and free slots are still checked on every admission. Another delivery counts workers again even within the same step. A test exercises militia returning to the workforce between two checks.

[Before](before.log) · [After](after.log) · [Comparison](comparison.log). The staffing calculation used 401 population scans instead of 1,222 across three 96.53 s runs. It examined 408,133 unit entries, down 67.2% from 1,243,554. This measures that calculation alone. All assignment traces, observed stock changes, losses, random states, reload counts and full encoded save digests matched. All runs passed strict validation before reload.

The armed hunter test's day-only clock lacked weather. The [unchanged test on 10aec6e](old-hunt.log) hit five simulation errors. The fixture now retains the real clock's weather and also checks for errors after the bow is returned. [All 41 focused checks](tests.log), [typecheck and six bundle checks](build.log) passed.

**Design check.** The staffing check applies to any player society and its settlements using the existing automatic kitchen scheduler. Other societies retain their own staffing rules. A plain new game still starts with Auto off. The goal remains feeding residents with actual ingredients, fuel and labour. The cost reduced is repeated population counting. No new behaviour, art, building, control or save field. Boris should see the same work and meal choices. The [1280×720 view](after.jpg) shows the guide and warning clear of the docks. [Disposable Chrome](browser.log) reached 7.16 FPS and 3.82× simulation at requested 16× over 15 seconds, with a 213.5 ms 95th percentile frame and a 350.1 ms worst frame. This is well below target. Source only. The live build, owner village and Lab were untouched.

**Next.** Profile the cost of choosing an available worker and checking the same recipe at multiple hearths after 96 seconds in the generated ten towns. Check equivalence before changing how jobs are assigned. V04 remains open.

## Repeat

Use Node 22 and the three [generated ten-town saves](../fire24-dec24/README.md), each with 1,000 residents, empty stores, ordinary Auto and 16× selected. Steps use 1/30 s. Baseline and hunter logs were collected before adding the final population scan counter and save digest. Overlapping test runs make their elapsed times unsuitable for speed comparisons.

```sh
mkdir -p .play/dispatch24
for name in inspect probe measure previous compare;do cp docs/playtests/dispatch24-dec24/$name.mjs.txt .play/dispatch24/$name.mjs;done
cp docs/playtests/dispatch24-dec24/read.py.txt .play/dispatch24/read.py
git show 6ba188b:src/game/cerealProcessing.ts >.play/dispatch24/old.ts
git show 10aec6e:src/game/cerealProcessing.ts >.play/dispatch24/base.ts
(for map in 7 42 -1173128550;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/dispatch24/inspect.mjs .play/dispatch24/probe.mjs base $map 180 || exit 1;done) >.play/dispatch24/before.log 2>&1
(for map in 7 42 -1173128550;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/dispatch24/inspect.mjs .play/dispatch24/probe.mjs current $map 180 || exit 1;done) >.play/dispatch24/after.log 2>&1
node .play/dispatch24/compare.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{local-auto-kitchen,production-carrier-unload,hunting,fam9-hearth-hold,urgent-parallel-meals,council-kitchen,production-slot-snapshot,auto-hut-cost}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=dispatch24 HW_LOCAL_STATIC=.play/dispatch24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/dispatch24/static/local-play.html .play/dispatch24/static/index.html && node scripts/bundle-smoke.mjs .play/dispatch24
node .play/dispatch24/measure.mjs after
```

For the rejected trial only, use a separate checkout of 10aec6e with the copied scripts, generated maps and patch in the same locations as above. The previous-fixture check is expected to fail.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/dispatch24/previous.mjs --test --test-name-pattern="equipped civilian" scripts/hunting.test.mjs
(
for pair in 7:180 42:360 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/dispatch24/inspect.mjs .play/dispatch24/probe.mjs base ${pair%:*} ${pair#*:} || exit 1;done
for pair in 42:360;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/dispatch24/inspect.mjs .play/dispatch24/probe.mjs old ${pair%:*} ${pair#*:} || exit 1;done
) >.play/dispatch24/baseline.log 2>&1
git apply docs/playtests/dispatch24-dec24/trial.patch.txt
(for pair in 7:180 42:360 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/dispatch24/inspect.mjs .play/dispatch24/probe.mjs current ${pair%:*} ${pair#*:} || exit 1;done) >.play/dispatch24/hunters.log 2>&1
(
for pair in 7:360;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/dispatch24/inspect.mjs .play/dispatch24/probe.mjs current ${pair%:*} ${pair#*:} || exit 1;done
for pair in 7:360;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/dispatch24/inspect.mjs .play/dispatch24/probe.mjs base ${pair%:*} ${pair#*:} || exit 1;done
) >.play/dispatch24/long7.log 2>&1
python3 .play/dispatch24/read.py baseline hunters long7
```
