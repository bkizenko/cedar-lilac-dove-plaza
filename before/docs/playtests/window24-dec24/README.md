# Dec 24 · Village reports beside the smithy

At 1280×720 the map column is 260 px and alerts can be 380 px wide. The village report used to cover 108 px of the alerts. It now leaves a 12 px gap. Narrow reports give the decorative seal's space to the text.

[Before](before-1280.jpg) · [After](after-1280.jpg) · [Narrow desktop](after-1101.jpg). A disposable Chrome page loaded a generated late-game village, opened a smithy, displayed a food alert, checked the report against the other docks and dismissed the news. Collisions went from [five of seven sizes](before.log) to [zero](build.log). No horizontal overflow. At 1101×720 the report scrolls vertically by 78 px. This check covers desktop layouts 1101–1920 px wide.

[Layout and news tests](layout-tests.log) passed 20 of 21. The catalogue test still expects 24 cards instead of 27, as [previously observed](../build24-dec24/ui-base.log). The new layout check passed. Typecheck and six bundle checks passed.

**Design check.** This is the existing news tray for all player societies, including a plain new game. No control, resource, visual material, simulation goal or saved state changed. At 1280×720 the player sees the report and alerts side by side with the smithy selected. Source only. The owner village and Lab were untouched.

## V04 · Why the capital has no fire

The [baseline](base.log) traced every scheduled food update between the ordinary 20-second building checks. On 42, two cooks from the capital were carrying paid food to remote hearths at 39.47 s. A reachable site 10 m from the hall needed six wood and six stone. The village had 11 and 81. At the next regular review, 41.60 s, it had zero wood. Across 96.53 game seconds there were 26 payable observations on 42, 13 on 7, none on -1173128550. These are individual observations, not distinct deliveries.

Two experiments built the first capital fire only for hungry multi-town Auto villages with two current paid trips, within the population ceiling, on explored reachable ground with real supplies. Both were removed.

| Map | Baseline cooked | [Five-second check](trial.log) | [Recheck on order count change](orders.log) |
| --- | ---: | ---: | ---: |
| 42 | 40 | 16 | 16 |
| 7 | 16 | 20 | 12 |
| -1173128550 | 0 | 0 | Not repeated |

On 42, a worker from hall 3429 claimed the new fire at 51.73 s in the first trial. At 56.53 and 58.13 two capital cooks left for other halls, even though the capital hearth was built. The second trial increased hunger losses on 7 from two to three. All eight runs passed strict snapshot validation and reload. [Trial checks](tests.log) passed 32 of 33 including the four new cases. The porridge failure [also occurs on base](original.log). No trial or test changes to cooking shipped.

**Next.** Measure how long distant workers occupy the new hearth before reaching it, when local ingredients arrive, and whether a nearby free cook could take a new order without redirecting any paid job. V04 remains open.

## Repeat

Use isolated directories and Node 22. [Browser script](report.mjs.txt) uses the same synthetic scenario as [the build checks](../build24-dec24/README.md) and an ephemeral server. For simulations, use the three generated maps from [the housing checks](../fire24-dec24/README.md). Start each trial from b7c4dba and apply either [first trial](buildonly.patch.txt) or [second trial](orders.patch.txt) separately in a disposable checkout. The second trial used 42 and 7 only.

```sh
mkdir -p .play/window24
for name in report inspect stone;do cp docs/playtests/window24-dec24/$name.mjs.txt .play/window24/$name.mjs;done
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{hearth-layout-contract,moment-feed,compact-production-controls,ui4-glance-layout}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=window24 HW_LOCAL_STATIC=.play/window24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/window24/static/local-play.html .play/window24/static/index.html && node scripts/bundle-smoke.mjs .play/window24 && node .play/window24/report.mjs after
for map in 42 -1173128550 7;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/window24/inspect.mjs .play/window24/stone.mjs observe $map || exit 1;done
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{local-auto-kitchen,cook1-cooking,fam9-hearth-hold,urgent-parallel-meals,council-kitchen,production-slot-snapshot,auto-hut-cost}.test.mjs
```
