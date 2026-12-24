# Dec 24 · Wildlife searches during worker assignments

Source only. The [8126 gate release](../gate24-dec24/README.md) stays in place.

Most searches reached the animal list with no job selected. This accounted for 22,452,861 out of 23,564,137 animal entries. Rejecting distant animals by comparison with an existing job would help only a small fraction. Nearby residents now share a list for their 50 m cell and food range while the game processes their turns. Each resident still checks reach and scores the surviving animals individually.

## Three generated maps

[Baseline](base.log) and [candidate](current.log) used 1,000 residents in ten towns with empty stores and ordinary Auto at 16×. Across 117,307 searches, **wildlife entries read fell by 52.96%** including 5,605,632 reads to build 28,438 lists plus 5,480,026 visits by workers. The [comparison](verified.log) found the same 4,313,460 animals reached scoring, counted across all searches. Assignment histories for all teams, stock, losses, random state and full save digests matched. The strict saves reloaded with 986, 996 and 999 residents. Hunger remains a problem.

| Seed | Simulated interval | Reads before | Reads after | Reduction |
| --- | --- | ---: | ---: | ---: |
| 42 | First 96 s | 5,760,776 | 2,125,044 | 63.11% |
| 42 | Next 96 s | 8,536,122 | 4,493,557 | 47.36% |
| 7 | First 96 s | 5,478,316 | 2,930,280 | 46.51% |
| -1173128550 | First 96 s | 3,788,923 | 1,536,777 | 59.44% |

## Performance remains open

[Chrome at 1280×720](candidate.jpg) measured 6.30 FPS and 3.36× actual simulation speed at 16×, over 14.92 seconds after warmup. The mean frame took 158.7 ms, p95 277.3 ms and worst 590.2 ms. No browser or simulation errors. No new control overlaps were visible. The [prior sample](../range24-dec24/README.md) ran at 6.27 FPS and 3.34×. No meaningful frame rate improvement was demonstrated.

The [isolated CPU profile](cost.log) of the second 96 seconds on map 42 matched the final strict save digest. Work assignment appeared in 6,027 samples, exploration in 4,713 and the worker routine in 10,213. The call stacks overlap. Next trace how often exploration asks for a new work assignment, which workers repeat a failed search, and which changes actually make work available. Keep direct orders, urgent food, new visibility, live occupancy and moving animals responsive.

## Design and checks

- The worker checks a conservative list in the original order. It uses the exact position, visibility, stock, current health, danger, reservations and route rules for each candidate. With a completed cornerstone, fewer than 64 eligible animals or assignments outside the resident loop, it uses the full search. The list is discarded before wildlife movement and on error. A work board rebuild during resident turns replaces it immediately.
- The ordinary game uses this search automatically. The same hunting decisions apply across societies. Only the player's existing 100 m and 200 m food searches use the shortcut. Rival outpost reach stays unchanged. No new resources, appearances, save fields or controls. Workers still see game move into or out of reach. Auto starts off.
- [62 checks](tests.log) passed. The [six range cases](new.log) include a moving herd in consecutive resident loops, negative coordinates, tied choices, changing vision, dead prey, a new cornerstone, urgent range and a replacement task list. The simulation test also checks the cache closes before wildlife move. [Typecheck and six bundle checks](build.log) passed. The [older reference differences](../range24-dec24/README.md) remain open.
- Only generated test worlds were used. No owner screen, save or Lab checkpoint was opened.

## Reproduction

Use the [ten-town generated maps](../fire24-dec24/README.md) under .play/fish24. Restore the accompanying .mjs.txt scripts under .play/prey24 with the .txt suffix removed. Use Node 22 from the repository root. Replay times overlapped other checks, so use the replay only for work counts and outcomes. Chrome and CPU profiling ran separately after those jobs finished.

```sh
for name in sim settlement;do git show 88bc3be:src/game/$name.ts > .play/prey24/$name.ts;done
mv .play/prey24/settlement.ts .play/prey24/base.ts
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/prey24/inspect.mjs .play/prey24/probe.mjs base ${pair%:*} ${pair#*:} || exit 1;done) > .play/prey24/base.log
(for pair in 42:360 7:180 -1173128550:180;do node --experimental-strip-types --import ./scripts/game-loader.mjs --import ./.play/prey24/inspect.mjs .play/prey24/probe.mjs current ${pair%:*} ${pair#*:} || exit 1;done) > .play/prey24/current.log
node .play/prey24/compare.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{food-task-range,assignment-candidates,assignment-food-query,assignment-range,assignment-scans,workboard-cache,workboard-district,workboard-task-invalidation,work-allocation,water-workboard,hunting-flight-range,hunting-projectiles,hunting-route-arrival,hunting,hen-trip-commitment}.test.mjs
npm run typecheck && HW_LOCAL_RELEASE=prey24 HW_LOCAL_STATIC=.play/prey24/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/prey24/static/local-play.html .play/prey24/static/index.html && node scripts/bundle-smoke.mjs .play/prey24
node .play/prey24/measure.mjs candidate
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/prey24/cost.mjs
```
