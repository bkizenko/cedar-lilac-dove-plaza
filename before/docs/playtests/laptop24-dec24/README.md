# Dec 24 · Laptop notices and speed controls

The well completion notice fits above Journeys at 1280×720, and the selected speed stays gold under the pointer.

![Before, with a clipped notice and Dismiss button](before1280.jpg)
![After, with both lines and Dismiss visible](verified1280.jpg)
![Selected speed while hovering in Chrome](verifiedSpeed.jpg)

## What changed

- The [comparison](compare.log) on main 6957f27 and the first styling pass used the [same banner](compare.mjs.txt) in disposable Chrome sessions. At 1280×720 the notice used to extend 39 px below the visible stack. Two needs rows and the two-line note now fit. The card spans y 273–323, Dismiss stays 44×44, and Journeys begins at y 334. Extra cards and longer text can still require scrolling.
- Selected clock buttons keep the existing gold and dark ink when hovered. The [browser check](../../../scripts/laptop-notices.mjs) verifies actual hover and at least 4.5 to 1 contrast for 16× and Resume. The screenshots use a generated 1,000-person, ten-town village. The test presents a well completion message through the game banner function and dismisses a higher priority raid warning first.
- Two checks caught old 10–13 px text declarations in hearth.css. The town count, local statistics labels and receipt style now use the existing small text size. The ten-town counter fits at 16 px or larger in all four tested sizes.

## Verification

[Final build and browser run](final.log) · [83 HUD checks and lint](checks.log) · [Typecheck](types.log) · [Baseline](baseline.log) · [First styling pass](rebuild.log)

The browser checked 1280×720, 1366×768 and 1440×900 without manual scrolling. At 1024×768 it scrolled the notification into view and clicked Dismiss. All six bundle checks passed. The production build still warns about chunk size.

## Scope

All societies use the same interface in a plain New game. Auto still starts off. No new controls, materials, simulation behaviour or save fields. The existing notice and minimap stay separate at 1280×720. No change to the owner's browser, saves, Lab, live build on 8126 or acceptance count. Next repeat V04 with 1,000 residents and no calendar jump to separate catch-up work from recurring costs.

## Reproduce

Use a fresh disposable checkout with Node 22, Chrome, Playwright and project dependencies. The [fixture generator](../kilo24-dec24/large.mjs.txt) refuses to overwrite an existing file.

```sh
mkdir -p .play/kilo24 .play/laptop24
cp docs/playtests/kilo24-dec24/large.mjs.txt .play/kilo24/large.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/kilo24/large.mjs
HW_LOCAL_RELEASE=laptop24 HW_LOCAL_STATIC=.play/laptop24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/laptop24/static/local-play.html .play/laptop24/static/index.html && node scripts/bundle-smoke.mjs .play/laptop24
node scripts/laptop-notices.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{clock-tooltip,hud-docks-layout,hearth-contrast,hearth-glance-ui,hearth-glance,hearth-first-needs,hearth-size-floor,hud-minimise,hearth-layout-contract,ui4-glance-layout,critical-notice}.test.mjs
./node_modules/.bin/eslint scripts/laptop-notices.mjs
npm run typecheck
```
