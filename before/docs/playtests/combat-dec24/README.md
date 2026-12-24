# Battle controls and counter fights · December 24 UTC

A cohesive spear line can now slow a frontal charge. Archers step back while nocking if their opponents are closing and there is room. Riders can catch them. The Fight panel exposes the reason for the matchup, and First steps moves out of the way while something is selected.

## Native combat

Same controlled 5v5 executor and 20 trials per pairing on Node 22.15.0. Compare [before](before.json) and [after](after.json). Both record base HEAD `fb36827b6993381e52b13fc5f3b5bb6b8f3fd170`. After includes the working changes in this commit.

| Expected winner | Against | Before wins | After wins | Losses | Unresolved |
| --- | --- | ---: | ---: | ---: | ---: |
| Spearmen | Riders | 0 | 15 | 5 | 0 |
| Riders | Archers | 20 | 20 | 0 | 0 |
| Archers | Spearmen | 0 | 17 | 2 | 1 |

Each pair alternates factions and shares the same starting gap of 20, 24, 28 or 32 metres. Spawn jitter and individual traits vary. Existing faction bonuses remain. One attack-move per side, native targeting, projectiles, collision and casualties, 0.1-second slices. In archer seed 18 one archer and two spearmen remained at the 90-second limit. Scored as unresolved. These are controlled fights on level ground, without the campaign economy.

- The old formation matched left-to-right bodies to centre-out slots by ID. An intact front lost cohesion and a single fighter's diagonal pursuit could turn the whole line. Line and shield wall now keep neighbouring positions within a role. Facing follows the group's direction.
- Riders slow in the last spear length and need a second attack interval to recover after striking into a braced line or shield wall. That extra delay goes away on a flank, after cohesion or morale breaks, or without a formation. Damage multipliers and their caps are unchanged.
- Shooters no longer march through an enemy to reach a distant contact slot once in range. They take short terrain-checked steps backwards during reload, at less than the slower fighter's pace. A hold order stays put. There is no retreat once caught in melee.
- [36 sensitivity trials](variants.json) repeated seeds 1–4 with a single change each. Spears lost all four to eight riders, all four without formation and all four against padded riders. Archers lost all four against eight spears and all four against padded spears, splitting 2–2 without formation. Riders won all twelve variants. The armor runs check actual damage prevented. Rider dominance over bows still needs wider terrain and army mixes.

## Rendered controls

[Before orders](before-orders.jpg) and [after orders](after-orders.jpg) at 1280×720. The selection panel previously overflowed by 70 pixels and cut off five controls. Buttons now wrap, the guide returns on deselection and the count and Horn fit together above the minimap. No new top-level control.

| Clip | First visible movement | Submitted frames/s | Game seconds advanced |
| --- | ---: | ---: | ---: |
| [10v10 before](before-10.webm) · [data](before-10.json) | 55.1 ms | 59.9 | 9.03 |
| [10v10 after](after-10.webm) · [data](after-10.json) | 94.6 ms | 58.0 | 9.17 |
| [40v40 before](before-40.webm) · [data](before-40.json) | 71.3 ms | 53.5 | 9.10 |
| [40v40 after](after-40.webm) · [data](after-40.json) | 88.2 ms | 47.2 | 9.13 |

Fresh headless Chrome contexts on Mac with SwiftShader. Seed 42, controlled flat field, mixed spears and bows against raider cavalry, fog revealed. Actual engine and game loop. Both sizes selected the right kind by double-click (8 or 30 spears), box-selected 10 or 40 fighters, accepted right-click focus on an enemy, right-click move to open ground and Attack-Move through the Fight panel. The warm-up orders were paused. Pointer release on the destination resumed simulation. Latency measures that event to the first completed scene draw with movement over 1 cm. Frame rows contain elapsed milliseconds, simulation time, fighters moved and both living counts. The silent 30 fps WebMs capture the game canvas. The screenshots include interface overlays.

The before clips used 8126 release `2026-12-24T00-25-57-673Z`. The after clips used the staged production client (release field 0). These are single observations. An earlier stage measured 102.4 ms on 40v40. The 100 ms target is not reliably established. This is not a mature village benchmark or display scan-out timing. Direct horn and repel are covered by native tests, with a rendered one-click defense and pursuit sequence still to verify.

## Replay and checks

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-witness.mjs --out=/tmp/new-counter-run.json
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/combat-counter-variants.mjs --out=/tmp/new-counter-variants.json
node scripts/combat-browser.mjs
```

Use a fresh output name each time. The browser test uses 8126 and disposable profiles only. For an unmodified old client, `--baseline` records the known layout failures. For the staged client, serve the Vite local build on loopback 8159 with local-play.html and use `--stage`.

[Combat tests](focused.log) include role recognition, save/load, bracing and blocked movement, tactics, horn and repel. [UI tests](ui.log) check the guide, alerts and map. The existing UI suite initially assumed all five pins navigated and omitted Town districts. It now checks the four navigation names, the horn action and every layer in both modes. [Type and scoped lint results](type-lint.log) include 42 warnings, zero errors. Full repository suite and owner review remain open.

## Design review

Normal game rules for all combatants, including rivals and raiders where eligible. Existing formation training and raid exclusions still apply. No new options, art, goods or persisted fields. Old worlds without combat doctrine retain legacy spacing in combat. The aim is to preserve spear frontage and use bow range before impact. Existing Fight controls and the visible enemy tooltip explain the choices. Fixed acceptance stays 37/98.
