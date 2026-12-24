# Dec 24 · A water run no longer stops a returning fisher

A camp guard leaves a spear in stores and clears the home camp field to fetch water. The automatic village alarm mistook the missing field for a raid. The worker was protected from combat, so defenders stood still waiting for a target.

On seed 7, V16 archipelago, [before](control.log) the fisher stopped twice for worker 3094 at 246.5 and 261.1 seconds. The fisher still carried all three fish at 280 seconds. [After](after.log) the same water carrier passed within 3.4 metres. The fisher walked 750 metres round trip and delivered three at 264.5 seconds, 164.5 seconds after the horn. The clock, cargo, terrain and receipt rules are unchanged. The trace uses the Node test runner to retain the original camp. Running the file directly activates the older scenic relocation and gives a different route.

## Checks

- [52/58 checks](checks.log) including both V16 and four V19 bank trips, the carrier regression and finite camp coverage. All six failures were in priority-defense. [Original defense module](prior.log) reproduced the same six covering labor reassignment, crafts, combat, delivery, visibility and raid outcomes. Those remain open.
- [Type check and focused lint](verify.log) and [production bundle smoke](build.log) passed. Existing large chunk warning.
- [Isolated Chrome](browser.log) loaded the synthetic bank save, focused the game, sounded recall with V and resumed at 16×. Three credited once, zero left in hand, 3.34 metres from home, no page or simulation errors. This separate browser run took about 191 game seconds. The 180-second Node assertion is unchanged. No owner saves, Lab or live release touched.

![Fisher back at the village after recall](after.jpg)

## Design and next step

The camp support role belongs to raider camps. Every caller that checks active raiders or visible land threats now ignores that unarmed worker during a water run. Attacks, attack-moves and rearmed guards still count. Actual hits and manual mobilization keep their existing handling. The rule is active in ordinary games, with no new controls, visual assets, saved fields or panel overlap at 1280×720. Players see villagers keep working when a water carrier walks past. Source only, no owner acceptance or speed claim. V04 remains open. Next measure shared walking routes in the three crowded maps before changing routing. The separate sea exploration boat fishing failure remains open.

## Repeat on Node 22

Use an isolated checkout. The trace logs extra state and omits repeated terrain hashing between steps. The unmodified integrated tests below retain that assertion.

```sh
mkdir -p .play/coast24
for file in alarm measure old; do cp docs/playtests/coast24-dec24/$file.mjs.txt .play/coast24/$file.mjs; done
git show c7107d5:src/game/defense.ts > .play/coast24/defense.ts
BASELINE=1 node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/coast24/old.mjs --test .play/coast24/alarm.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test .play/coast24/alarm.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{defense-civilian-alarm,defense-neighbors,defense-horn,finite-camp,integrated-bank-fishing,v19-current-bank-fishing,priority-defense}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/coast24/old.mjs --test scripts/priority-defense.test.mjs
npm run typecheck && ./node_modules/.bin/eslint --quiet scripts/defense-civilian-alarm.test.mjs
HW_LOCAL_RELEASE=coast24 HW_LOCAL_STATIC=.play/coast24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/coast24/static/local-play.html .play/coast24/static/index.html && node scripts/bundle-smoke.mjs .play/coast24
node .play/coast24/measure.mjs after
```
