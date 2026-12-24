# Dec 24 · Battle sandbox

**In source and tested in a disposable build.** Open `/?sandbox=battle` in a build containing this change. Pick two forces, watch the fight on flat ground, then reset to try another matchup. Port 8126 remains on c2aa763 pending a named release. No owner review or acceptance change.

![Battle setup at 1280×720](ready.jpg)

- Each side can field 1–48 of any of the nine fighter types from scripts/combat-arena.mjs. Four or more can form a line, wedge, shield wall or open order. Start, pause, resume, change speed between 1×, 2× and 4×, or reset at any point. Reset keeps the picks and creates a fresh simulation. Individual outcomes can vary.
- Both sides get the same age and base stats for a given weapon. The arena removes the campaign's two society-specific starting bonuses for a fair comparison. Initial ranks use the game's actual formation geometry. The battle follows the headless arena's alternating 0.1-second order and calls the game’s own combat, movement, morale, formation and projectile routines. No economy ticks. Each tally counts people still fighting. A side loses when nobody stands, including when its survivors run. A stalemate ends after 90 simulated seconds.
- Top-down figures show facing, weapon, health after a hit and faded retreating units. Grid lines are five metres apart. Gold and clay distinguish sides only in this test view. The campaign gets no new equipment, unlocks, rules, controls or save fields. Plain New keeps Auto work off. Setup and controls occupy a single fixed dock below the field.
- [39/39 focused tests](tests.log) including all weapon choices, counts, formation geometry, projectile contact, routing, pausing, a draw, a clean second match, soldier orders and normal new-game setup. [Typecheck, production build, six bundle checks and lint](build.log) passed. Build size and timing warnings remain.
- [Chrome](browser.log) ran the local production entry in a separate profile on a temporary loopback port. No overlap among nine controls and the field at 1280×720, [1024×720](compact.jpg) and [390×844](narrow.jpg). Changed sides and numbers, paused, resumed, finished, reset twice including mid-fight, and opened the ordinary start screen separately. The static HTML preloads the shared saveStore script. No save key reads or storage writes, database opens, simulation or autosave workers, live reports or campaign engine appeared in the battle test. Synthetic save and update markers remained intact. The server route typechecked but was not run separately. The owner's tab, saves and Lab were untouched.

![Paused fight, archers against pikemen](paused.jpg)

## Reproduction

In a disposable Node 22 checkout with Chrome and Playwright installed, use the attached [browser test](smoke.mjs.txt).

```sh
mkdir -p .play/arena24
cp docs/playtests/battle-sandbox-dec24/smoke.mjs.txt .play/arena24/smoke.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{battle-sandbox,battle,combat-doctrine,formation-gating,soldier-orders,new-game-setup-screen}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=arena24 HW_LOCAL_STATIC=.play/arena24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/arena24/static/local-play.html .play/arena24/static/index.html && node scripts/bundle-smoke.mjs .play/arena24 && ./node_modules/.bin/eslint src/routes/index.tsx src/ui/GameApp.tsx src/ui/BattleSandbox*.ts* src/game/combatArena.ts scripts/battle-sandbox.test.mjs
node .play/arena24/smoke.mjs
```

Next measure the simulation at 1,000 people, then check the selected speed control and other HUD faults at 1280×720.
