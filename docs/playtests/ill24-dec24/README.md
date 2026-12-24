# Dec 24 · A readable illness warning

The warning now names the raw food eaten and gives one step the village can take to prevent another illness.

![Two needs rows, a warning and a cooking remedy above Journeys](empty1280.jpg)

The [previous warning](../steady24-dec24/after1.jpg) ran past the visible stack and hid its remedy. Fish, meat and mixed emergency rations now have separate wording. A village with no hearth sees [Build a cooking hearth](missing1280.jpg). A half-built one prompts the player to finish it. A working hearth calls for fuel when needed, otherwise the message recommends cooking there. The check uses the existing meal recipe and counts eligible crop residue fuel. It runs only when a resident actually falls ill.

## Evidence

- [Simulation checks](tests.log) include [raw ration tests](../../../scripts/raw-illness-notice.test.mjs) for consumed amounts, unused meat, safe meals, damage, duration, risk, damaged and foreign hearths and fuel conservation. 47/48 passed. The [same remaining failure](control.log) also occurs with the unchanged f7c35c3 pantry. The existing meal-residue-fuel test expects automatic grain work to consist entirely of porridge projects. That issue remains open.
- [Browser run](browser3.log) with a disposable 1,000-person village. The [test](../../../scripts/laptop-notices.mjs) sets up four kitchen states and a controlled illness roll, then runs the actual people update. At 1280×720, two rows of needs, both lines of the message and the 44×44 Dismiss button fit above Journeys. The separate completion notice was checked at four sizes, including scrolling at 1024×768. No page or simulation errors.
- [Typecheck and lint](types.log) and [production build](bundle.log), including six bundle checks. The build still warns about chunk size.

Only the message changed. Existing emergency ration eligibility, Auto defaults, nutrition, risk, HP, duration and save fields stay the same for all societies. Plain New still starts with Auto off. No new artwork, controls or gameplay decisions. No owner browser, campaign, Lab or release changes. 8126 stays on c2aa763. No acceptance count change. Next profile failed exploration searches at 1,000 residents.

## Reproduction

Use a disposable checkout with Node 22, project dependencies, Chrome and Playwright. The last two commands reproduce the known failure.

```sh
mkdir -p .play/kilo24 .play/ill24
cp docs/playtests/kilo24-dec24/large.mjs.txt .play/kilo24/large.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/kilo24/large.mjs
HW_LOCAL_RELEASE=ill24 HW_LOCAL_STATIC=.play/ill24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/ill24/static/local-play.html .play/ill24/static/index.html && node scripts/bundle-smoke.mjs .play/ill24
node scripts/laptop-notices.mjs .play/ill24
./node_modules/.bin/eslint src/game/pantry.ts scripts/raw-illness-notice.test.mjs scripts/laptop-notices.mjs && npm run typecheck
cp docs/playtests/ill24-dec24/frozen.mjs.txt .play/ill24/frozen.mjs
git show f7c35c3c393166b109e32b9a3da629e3304f8bc6:src/game/pantry.ts > .play/ill24/pantry.ts
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{raw-illness-notice,emergency-grain-buffer,food-experience,meal-residue-fuel,residue-fuel,hearth-glance,critical-notice}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/ill24/frozen.mjs --test --test-name-pattern="native automatic grain" scripts/meal-residue-fuel.test.mjs
```
