# Dec 24 · Cooking in the town that received the fish

A worker who just delivered supplies under ordinary Auto now tries an available kitchen in that town first for the same recipe. Town means the territory of the nearest working hall. Recipe order, council assignments, scheduled reviews and fallback to other towns stay intact. Admission still checks fuel, actual ingredients, occupancy and access. Delivery reviews skip the expensive availability check on unrelated workers.

[Seed 42 before](base.log) shows two workers crossing the map in opposite directions. At the first eight-second sample after each assignment they were 241 and 236 metres from their assigned fires, with other fires just 13 and 19 metres away. [After](after.log), the same two workers were 5 and 8 metres from their assigned fires. These are sampled straight-line distances, not path lengths.

## Three crowded maps

Ten towns per map, 1,000 residents, empty pantry, Auto, 16× requested, 180 steps at 1/30 s, save validation and reload. [Base](../food24-dec24/exact.log) and [changed](after.log) at 96.53 game seconds.

| Seed | Food delivered | Ready food produced | Ready food received | Food consumed | Hunger deaths | Population |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 42 | 791.51 → 752.45 | 0 → 8 | 136.51 → 138.45 | 1048.47 → 1024.42 | 1 → 1 | 997 → 998 |
| 7 | 769.42 → 748.42 | 16 → 20 | 44.42 → 56.42 | 1110.38 → 1111.38 | 1 → 1 | 991 → 992 |
| -1173128550 | 897.81 → 897.81 | 0 → 0 | 62.81 → 62.81 | 1201.76 → 1201.76 | 0 → 0 | 999 → 999 |

More food was cooked on two maps. Both saw less cargo and seed 42 also saw less consumption. All three ran out. The population differences came from wildlife. These short samples do not establish long-term food security. A [broader trial](wide.log) that sorted kitchens by estimated trip length even on scheduled reviews cut seed 7 production to 12 and increased hunger deaths to two. Rejected.

[Focused tests](tests.log) include two new passing checks for real paid cooking through delivery, a locked worker and an unfinished local hearth. Overall 36 passed, one private case skipped. [Base comparison](baseline-tests.log) reproduces all three other failures unchanged (porridge priority, 13 vs 20 cooks, rival stock 72 vs 36). The new local kitchen test also fails on base.

Typecheck and bundle smoke passed. [Isolated Chrome](build.log) on seed 42 ran at 4.07× with 16× selected, 7.63 fps over 14.94 seconds, no simulation or page errors. The [1280×720 view](after.jpg) shows the empty pantry and hunger alert.

Next check the raid direction arrow at the screen edge. For kitchens, investigate how often nonlocal assignments occupy the last working hearth while local deliveries wait. V04 remains open.

## Repeat

Use the [generated scenarios](../fish24-dec24/README.md) with Node 22.15. Run on this revision. The old module override is only for the baseline tests.

```sh
python3 docs/playtests/fish24-dec24/prepare.py.txt
for map in -1173128550 7 42; do node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fish24/large.mjs $map || break; done
mkdir -p .play/meal24
for name in old inspect measure meals; do cp docs/playtests/meal24-dec24/$name.mjs.txt .play/meal24/$name.mjs; done
git show 624989faa695476e53f9202f2fc52f5e17d6fe26:src/game/cerealProcessing.ts > .play/meal24/original.ts
for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/meal24/inspect.mjs .play/meal24/meals.mjs observe $map || break;done
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{local-auto-kitchen,cook1-cooking,council-kitchen,fam9-hearth-hold,meal-residue-fuel,parallel-grain-kitchens,raid-kitchen-recovery,urgent-parallel-meals,automatic-food-search-native}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/meal24/old.mjs --test --test-concurrency=1 --test-name-pattern='urgent kitchen with more raw grain|sixty adults|shared crisis review restores three rival|ordinary Auto uses' scripts/{local-auto-kitchen,cook1-cooking,parallel-grain-kitchens,raid-kitchen-recovery}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=meal24 HW_LOCAL_STATIC=.play/meal24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/meal24/static/local-play.html .play/meal24/static/index.html && node scripts/bundle-smoke.mjs .play/meal24 && node .play/meal24/measure.mjs after
```
