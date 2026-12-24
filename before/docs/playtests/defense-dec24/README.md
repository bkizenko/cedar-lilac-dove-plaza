# Returning to a paid batch after a raid

A resident who borrowed a spear returns it and finishes the original workshop order without another click. An explicit pause still wins.

On base `3771def`, automatic stand-down used the same interruption as a replacement order. This paused paid deliveries and detached makers from work in progress. The automatic defense return now retains the assignment. The simulation defers production until the actual weapon handoff, so neither work nor product delivery races the walk to stores. Other commands keep their ordinary cancellation behavior. There is no new save field or automatic restart of an already paused batch.

## What ran

- [Baseline](before.log) shows the original three paid phases all became paused. The fourth check on that initial draft could no longer pause the already detached maker. The final test uses the public project pause command and also covers a pause before the horn.
- [68 passing native tests](final.log) use Node 22.15. A single maker on generated terrain took the only spear, fought a real intruder and resumed carrying fibre, working at a hearth or returning cordage. Four fibre yielded four cordage once, including a strict save and reload during the return from an interrupted working phase. Two pause cases, explicit orders and two controlled towns in both work modes are included.
- [Initial wider run](suite.log) exposed a missing distance method in the old neighborhood test double and skipped a conditional save case. [Follow-up](extra.log) supplies the real game distance method, checks connected and disconnected paths and a foe outside the local alarm, and uses a disposable fresh start for the save case. Create that input before the final suite with the command below in a clean scratch folder under the repo. Logs omit local machine paths, colors and trailing spaces. No files from a player's village are needed.
- [Typecheck and focused lint](checks.log) passed with 22 warnings. [Staged client build](build.log) passed.
- [Isolated Chrome](browser.log) at 1280 × 720, Auto off. First the [empire horn](1-before.jpg), then box selection and [Repel two raiders](2-before.jpg). One horn event per click. Twelve defenders targeted the invaders each time. Six borrowed spears in wave one, three in wave two. A [second run](restage.log) used one in wave two and confirmed both deliveries again. The selection image comes from the second run. The town recovered its full six after each fight and all twelve kept their food assignments. Each time a former defender started gathering with empty hands and delivered 40 new food. The test advances the game in controlled steps between clicks. This measures game time, not frame rate or input latency.
- [Ordinary growth attempt](grow-1173128550.log) on the previous base used Full Auto on a Normal 21-society island for five wall minutes. At 7,002 game seconds it had 28 people and one finished hall. No two-town save was produced. The original probe returned success on timeout. The committed probe exits 2 if it does not find a qualifying village.

```sh
mkdir -p .play/defense-dec24
node --experimental-strip-types --import ./scripts/game-loader.mjs --input-type=module -e "import{Game}from'./src/game/sim.ts';import{encodeGame}from'./src/game/persistence.ts';import{writeFileSync}from'node:fs';import{coreStartOptions,defaultStartOptions,newWorldArgs}from'./src/game/startOptions.ts';const g=new Game();g.reset(-1173128550,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal'})).request);g.enterIsland();writeFileSync('.play/defense-dec24/fresh.json',JSON.stringify(encodeGame(g)),{flag:'wx'});"
DEFENSE_PRIVATE_SAVE=.play/defense-dec24/fresh.json node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/post-defense-*.test.mjs scripts/defense-*.test.mjs scripts/production-no-cache.test.mjs scripts/raid-selection-horn-witness.test.mjs
HW_LOCAL_STATIC=.play/defense-dec24/client node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs
# Serve the staged client on loopback port 8159 in a separate terminal.
# python3 -m http.server 8159 --bind 127.0.0.1 --directory .play/defense-dec24/client
node scripts/defense-browser.mjs
```

## Scope and next test

Applies to every society using the temporary defense return and paid production paths on a plain New game. A borrowed weapon still out of stock takes priority over an unfinished paid batch until its return. No new prices, materials, shapes, colors, controls or startup toggles. The existing horn and selection controls were reachable at 1280 × 720. The old battle message can be clipped below the new alert. The workshop test and the rendered food test are separate. The script now only targets the disposable stage. No 8126 release for this change while owner village safety is under review.

Still open in order of priority are repeated attacks in two towns grown in ordinary play, measured pursuit and input timings, and the clipped secondary alert. No claim of owner acceptance. Gates stay at 37/98.
