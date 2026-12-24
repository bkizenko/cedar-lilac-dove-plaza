# Dec 24 · Resuming paid transport work

Tested in isolation on the Mac against 64865d0. Source only. The owner session, campaign, saves, Lab and installed release were left alone.

## What happened

A canoe maker who could not reach the bench would stop after eight seconds without progress. A background review could immediately assign the same job to that person again. The old route and stall timer could also survive a deliberate Resume. A rival shipyard could keep picking the same blocked builder while another was free.

- Automatic reviews skip blocked routes. The player's automatic reassignment also respects stations, job locks, carried goods and existing commitments. Shipyards can pick another eligible builder. A paused project keeps its paid inputs and progress when no one can take it.
- A direct Resume from the existing ledger or craft site can retry the route. A successful reassignment drops the old path and progress timer. Hard restrictions including cargo and journeys still apply. Project and bench ownership stay with the existing work coordinator.
- A stalled project names the blocked route and offers a remedy. No new saved state, controls, colors, shapes, materials or cost changes. Ordinary games use this logic with Auto work still off at the start. The same route limit applies to every society. The existing goal is to finish paid transport work when a maker can actually reach the workplace.

Boris can resume a stalled canoe after clearing its route without paying again. Owner review and the frozen acceptance count remain unchanged.

## Evidence

[Original code](original.log) failed the existing blocked boat maker check and the five new cases. [Final integrated run](integrated.log) passed 14/14. Tests include the actual craft-site Resume handler, a strict save round trip, an unavailable loaded maker, an automatically selected replacement, and a rival shipyard finishing the reassignment without another purchase. The canoe test ended with a single finished canoe and the original cost of 20 wood and two stone. The rival retained eight seconds of paid hull progress.

[Broader run](focused.log) passed 61/63 during development. It included the first three new cases. Two independent failures also reproduced on the original code. The cart capacity check expects 72 stone and gets 96. The worn-tool check expects no automatic repair when Auto work is off, while current upkeep explicitly repairs worn-out tools in that mode. The original assertions and gameplay settings are untouched. [Typecheck, local build, four bundle checks and scoped lint](build.log) passed with two existing unused imports in SettlementLedger.

Next return to the measured 265-resident worker assignment cost and compare exact seeded outcomes. Track the older cart and tool expectations separately. No performance gate has been closed.

## Reproduction

Use Node 22.15.0 with dependencies installed. Run the original and broad checks separately because both contain known failures. The hook reads the four original game modules from git. The browser UI is covered by build checks only.

```sh
mkdir -p .play/retry
cp docs/playtests/transport-dec24/original.mjs.txt .play/retry/original.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/retry/original.mjs --test --test-concurrency=1 --test-name-pattern='wheels require|a worn-out tool|blocked boat maker|^transport retry' scripts/haulage.test.mjs scripts/player-directed-work.test.mjs scripts/transport-retry.test.mjs scripts/water-pack.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/transport-retry.test.mjs scripts/water-pack.test.mjs scripts/haulage.test.mjs scripts/haulage-projects.test.mjs scripts/cart-upgrade-queue.test.mjs scripts/player-directed-work.test.mjs scripts/automatic-voyage-crew.test.mjs scripts/road-and-shipwright.test.mjs scripts/riverboats.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 --test-name-pattern='^transport retry|a blocked boat maker|sled orders|paid hull construction|interrupted handcart|legacy resident resume|resume click|busy loaded sled|building crafting reaches|ship-use' scripts/transport-retry.test.mjs scripts/water-pack.test.mjs scripts/player-directed-work.test.mjs scripts/riverboats.test.mjs scripts/haulage-projects.test.mjs scripts/cart-upgrade-queue.test.mjs scripts/production-work.test.mjs scripts/road-and-shipwright.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=2026-12-24T03-47-00-000Z HW_LOCAL_STATIC=.play/retry/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/retry/static/local-play.html .play/retry/static/index.html && node scripts/bundle-smoke.mjs .play/retry && ./node_modules/.bin/eslint src/game/haulage.ts src/game/shipwright.ts src/game/playerSeaVoyages.ts src/game/craftSiteReport.ts src/ui/SettlementLedger.tsx scripts/transport-retry.test.mjs
```
