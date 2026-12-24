# Mac population and assignment measurements

In six alternating runs at 800 residents, median work assignment time fell from 274.46 to 188.12 ms across 60,453 calls. Total simulation time for 210 steps fell from 2,195 to 2,084 ms by median. Every pair produced the same 1,561,590 bytes of saved state, same next random draw and same game clock. The first two pairs were slower overall. [Raw pairs](compare.log) include all six.

## Controlled Chrome results

Apple M1, medium quality, 1280 × 720, normal speed, fresh headless Chrome on temporary loopback port 8159. Each town has 100 people ordered to gather food, 32 patches, 18 huts, two storehouses and a hall. The camera stays over the first town while all residents simulate. The initial map is fully known. Each run has two seconds of play before seven seconds of measurement. No builds or other tests ran alongside the benchmark.

| People | Submitted FPS before → after | 95th percentile gap in ms | Simulation ms per step | Game seconds per wall second |
|---|---|---|---|---|
| 100 | 60.03 → 60.00 | 20.3 → 20.2 | 1.91 → 1.87 | 1.00 → 1.00 |
| 200 | 59.88 → 60.02 | 21.4 → 21.1 | 2.94 → 2.77 | 1.00 → 1.00 |
| 400 | 59.63 → 59.76 | 24.7 → 24.4 | 5.66 → 5.48 | 1.00 → 1.00 |
| 800 | 56.30 → 55.35 | 31.6 → 29.8 | 10.92 → 10.18 | 0.97 → 0.96 |

[Before](base.log) and [after](after.log) cover one run per size. Individual JSON reports contain frame distributions and stage samples. Compare [before](before-800.json) and [after](after-800.json) at 800. The three gaps over 100 ms persisted. There is no demonstrated FPS gain at 800. The run measures controlled work contention, with 512 gathering, one returning and 287 idle. It cannot establish performance for a naturally grown empire, an unexplored map or a crowded single town. A non-triggering calamity timer was fixed in the fixture after the original browser baseline to allow exact native comparisons.

## Change and boundaries

[Baseline samples](native-base.log) showed worker decisions dominating the simulation. A prominent cost was repeatedly searching a fully known map. The work board now checks full exploration once per simulation slice and vision grid, excludes reversible reveal mode, and still invokes the actual target search whenever unexplored cells remain. The player food scan rejects distant forage outside both its travel envelope and cornerstones before scoring. Rival outpost ranges remain unchanged. The optimization runs in ordinary play, with no change to goals, scarcity decisions, random sequence, ownership, controls or visuals. No new top-level controls or colors. Owner review stays open at 37/98.

[Eight focused tests](focused.log) passed, including changed fog, reveal, both range limits and outposts. [Wider run](tests.log) had 54 passes, five failures and one private-save skip. All five also failed on an [unmodified copy](baseline-tests.log) of 99e048b. They cover the crop trial, rest, selection, surplus gathering and field forecast. [Typecheck and lint](checks.log) passed with three warnings. [Build and five bundle checks](build.log) passed. Next measure an older isolated settlement at 1× and 8×, then diagnose the long frame gaps.

## Reproduction

Use Node 22.15 and a fresh scratch directory. The comparison reads the baseline from a separate archive. Browser script only targets a disposable server.

```sh
mkdir -p .play/population-dec24/base
git archive 99e048b src package.json scripts/game-loader.mjs | tar -xf - -C .play/population-dec24/base
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/population-profile.mjs 800
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/population-comparison.mjs
HW_LOCAL_RELEASE=2026-12-24T01-00-00-000Z HW_LOCAL_STATIC=.play/population-dec24/client node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs
python3 -m http.server 8159 --bind 127.0.0.1 --directory .play/population-dec24/client
# From a second terminal
node scripts/population-browser.mjs
```
