# Dec 24 · Offscreen raid directions

The arrow now takes the place of the crossed swords when raiders leave the screen. The raid count and the number defending remain readable beside the map.

| [Before](before.jpg) | [After](after.jpg) |
| --- | --- |
| ![The map tabs cover the raid count](before.jpg) | ![The direction and both counts are visible to the left of the tabs](after.jpg) |

In a paused, isolated Chrome session with a generated ten-town village, the same rightward camera offset exposed two issues. [On base](before.log) the arrow sat inside the text bounds, and the map tabs intercepted all three sampled hit targets. The map alone had been included in placement checks. The updated placement includes its dock.

[Updated measurements](build.log) at 1280×720 put the right edge of the 235.14 × 52 px control 8 px clear of the map dock. All three sample points and the arrow center reached the raid button. Turning the camera left and then diagonally at 1100×760 kept the arrow inside the button and outside the text. Returning to the threat restored the swords and original width. The browser measured hit targets without issuing a second horn order. [66 passing tests and typecheck](tests.log) · [Original build](basebuild.log).

**Design check.** All societies use the same existing Hearth alerts in ordinary games. The existing arrow, colours and horn control stay in use. No new controls, unlocks, materials, decisions, simulation changes or save fields. No overlap with the checked panels at 1280×720. This is source evidence only. The live release, player data and Test Lab stayed untouched.

Next trace the remaining cross-town cooking trips in large settlements, including the time other workers wait for a free local hearth. V04 remains open.

## Repeat

Use Node 22 and Chrome in separate checkouts at 87a545d7 and the updated revision. Copy this browser check into both. Generate the synthetic input as in the [fishing run](../fish24-dec24/README.md). Run the browser command with `before` on base and `after` here.

```sh
python3 docs/playtests/fish24-dec24/prepare.py.txt
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/fish24/large.mjs -1173128550
mkdir -p .play/arrow24
cp docs/playtests/arrow24-dec24/measure.mjs.txt .play/arrow24/measure.mjs
HW_LOCAL_RELEASE=arrow24 HW_LOCAL_STATIC=.play/arrow24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/arrow24/static/local-play.html .play/arrow24/static/index.html && node scripts/bundle-smoke.mjs .play/arrow24
node .play/arrow24/measure.mjs after
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{hearth-glance,hearth-glance-ui,hearth-glance-reads,ui4-glance-layout,first-hour-goals}.test.mjs && npm run typecheck
```
