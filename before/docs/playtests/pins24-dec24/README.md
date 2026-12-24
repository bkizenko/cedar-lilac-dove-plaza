# Dec 24 · Keep the defense horn visible during First steps

At 1280×720 the guide covered the raider count and intercepted two of three sampled points on the defense horn. Emergency labels now avoid First steps, disputes, village reports and speed controls using the existing placement rules.

| [Original measurement](before.log) | [Updated measurement](build.log) |
| --- | --- |
| ![Guide covers the horn](before.jpg) | ![Five raiders and 303 mobilized visible below the guide](after.jpg) |

A disposable Chrome session loaded the ten-town test village, added a visible hostile spearman, sounded the horn and moved the camera to put the label beneath the guide. The updated label cleared it by 8 px. All three sampled points reached the button at 1280×720, at 1100×760 and again after hiding the guide. The marker retained its original screen coordinates on returning to 1280×720. The browser check measured hit targets without issuing a second horn order. [65/65 checks](tests.log), [typecheck](verify.log) and both [original](basebuild.log) and [updated](build.log) bundle checks passed.

**Design.** Players can see who is defending while the guide is open. The existing map labels use the same placement for every visible threat in ordinary games. No additional controls, art, simulation decisions, combat effects or save changes. Source only. The live release and owner data stayed untouched.

## V04 · What happened after two searches failed

[Seed 42 trace](retries.log) replayed all 4,488 shared requests from the [three-map profile](../paths24-dec24/README.md), matching revisions, endpoints, budgets, path lengths, cache hits and resumes. The path digest matched. A pair here means both the slope-aware and plain route search returned no path during one steering call.

- **Food searches.** All 118 residents with paired failures during exploration were searching for food. None were on a scout mission or expedition. Of 232 attempts, 104 repeated the previous failed destination and 76 of those followed a navigation revision. At the end, 61 were still exploring, 21 gathering, 16 building, 17 holding and three idle. The final positions of 45 were within five metres of the first failure. Time left to travel varied.
- **Hauling and gathering.** The larger search found a route on all 90 fishing retries and all 90 timber retries grouped under their initial gathering orders. No cargo increase was seen for those worker and site pairs in this short window. A path alone does not establish delivery. The per-pair log groups by first observed order. Its exploration row omits two workers first seen on other orders. The separate Exploration line tracks each actual exploration attempt.
- **Next.** Test nearer reachable exploration targets for food seekers on all three maps. Keep manual scouts independent and compare deliveries, hunger and deaths. Separately trace why workers replan successful long trips when a distant footprint changes. V04 remains open.

## Repeat

Use isolated checkouts, Node 22 and Chrome. Use the same generated fish24 inputs and paths24 capture hooks as the [previous run](../paths24-dec24/README.md), including the changed42 request file. Copy these witnesses to a scratch folder in each checkout. Use the before browser command on 49e5cf0 and the after command on the updated source.

```sh
mkdir -p .play/pins24
for file in measure trace; do cp docs/playtests/pins24-dec24/$file.mjs.txt .play/pins24/$file.mjs; done
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/paths24/inspect.mjs .play/pins24/trace.mjs witness 42
HW_LOCAL_RELEASE=pins24 HW_LOCAL_STATIC=.play/pins24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/pins24/static/local-play.html .play/pins24/static/index.html && node scripts/bundle-smoke.mjs .play/pins24
node .play/pins24/measure.mjs after
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{hearth-glance,hearth-glance-ui,hearth-glance-reads,ui4-glance-layout,first-hour-goals}.test.mjs
npm run typecheck
```
