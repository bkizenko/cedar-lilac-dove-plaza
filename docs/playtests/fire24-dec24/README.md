# Dec 24 · Automatic hut foundations

A hut costs 40 logs before supports and groundwork. On map 42, eight huts used 64 stone at 50.13 game seconds, including 28 on one foundation. The housing planner checked the basic price. When a slope needed more, the placement command silently drew an unpaid plan and the housing planner counted its beds toward the shortage.

Automatic crews now check posts, footing materials and the existing timber reserve before ordering huts. They can try cheaper ground and check the fallback site too. Storms defer automatic hut orders. Manual plans, previous foundations and the separate timber home contract remain available.

## Ten towns, 1,000 residents, empty pantry

[Before](stone.log) · [After](paid.log) · [Comparison](summary.log). Three synthetic saves each ran 180 steps at 1/30 s, requested 16×. The final game time was 96.53 s. Each run passed snapshot validation, reloaded with the same final population and had no simulation errors.

| Map | Unpaid huts | Stone owed for huts | Food delivered | Hunger deaths | Population after reload |
| --- | ---: | ---: | ---: | ---: | ---: |
| 42 | 70 → 0 | 484 → 0 | 820.57 → 857.77 | 2 → 2 | 997 → 997 |
| -1173128550 | 74 → 0 | 616 → 0 | 852.30 → 882.31 | 2 → 1 | 994 → 997 |
| 7 | 71 → 0 | 903 → 0 | 687.41 → 744.00 | 1 → 2 | 994 → 992 |

Unpaid counts include all standing unfinished huts with planned costs at the end. Food delivered includes raw cargo. Survival varied by map. On 7 one extra resident died of hunger and one of wildlife. Total hunger losses stayed at five. The result supports the funding fix alone.

**Remaining gap.** Real site costs still draw heavily on stone. At 41.6 s on 42 three carrying cooks from the capital had 72 stone but zero wood in the shared stock. At 61.87 s there was wood but zero stone. No new central hearth appeared. Next measure both resources and valid sites on delivery between reviews, keeping Auto permissions intact. The earlier hearth trial stays out.

## Verification

[Tests](focus2.log) passed 48 of 49. [Unchanged housing code](baseTests.log) failed all three new tests and the same HOUSE2 watchtower assertion. That test calls the growth planner with ordinary shared-routes Auto, where construction is restricted. Keep it open for scope review. Typecheck and all six bundle checks passed. [Isolated Chrome](build.log) ran 3.85× at requested 16× and 7.21 fps with no page or simulation errors. V04 remains open.

**Design check.** All societies using the shared housing planner check the bills their placement command actually charges. Graded fees and storm drawings apply to the player's settlements. Ordinary starts keep Auto off by default. The goal is closing the bed shortage with materials on hand. No new materials, unlocks, visuals, controls or save fields. [1280×720](after.jpg) shows the ordinary docks clear of one another. The previously reported selected-building overlap is a separate open item. Players should see fewer empty foundations waiting for stone. Source only. No owner village or Lab checkpoint was opened.

## Repeat

Use Node 22 and the [same generated maps](../fish24-dec24/README.md). Run the map loop with the base import to get stone.log and without it to get paid.log. The base hook substitutes only homesForAll.ts from 005921e25.

```sh
mkdir -p .play/fire24
for name in base inspect stone measure compare;do cp docs/playtests/fire24-dec24/$name.mjs.txt .play/fire24/$name.mjs;done
python3 docs/playtests/fish24-dec24/prepare.py.txt
for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fish24/large.mjs $map || exit 1;done
(for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fire24/base.mjs --import ./.play/fire24/inspect.mjs .play/fire24/stone.mjs observe $map || exit 1;done) >.play/fire24/stone.log
(for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fire24/inspect.mjs .play/fire24/stone.mjs observe $map || exit 1;done) >.play/fire24/paid.log
node .play/fire24/compare.mjs .play/fire24/{stone,paid}.log
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/fire24/base.mjs --test --test-concurrency=1 scripts/{auto-hut-cost,house2-housing}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{auto-hut-cost,house1-housing,house2-housing,housing-funding-admission,local-auto-kitchen,slope-tiers,aisled-halls}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=fire24 HW_LOCAL_STATIC=.play/fire24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/fire24/static/local-play.html .play/fire24/static/index.html && node scripts/bundle-smoke.mjs .play/fire24 && node .play/fire24/measure.mjs after
```
