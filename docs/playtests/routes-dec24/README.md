# Dec 24 · Shared routes and seasonal riverbanks

Measured on the Mac against main 389984f. Source only. The running game, campaign, Lab and saves were left alone.

## Isolated comparisons

- A shared reverse search now pauses after settling the requested origin and expanding its neighbors. Resuming preserves heap order, slope weights, duplicate pops, global expansion budget, blocked starts and A* fallback. The memo accounts for the retained queue. A queue larger than 4,096 entries completes under the original budget. A single runtime scratch array holds tentative costs only during synchronous expansion.
- [Eight alternating paired batches](compare.log) of 120 routes on a 520² graded grid took a median 35.85 ms before and 6.73 ms after, down 81%. Across another 18,600 requests on plain and graded terrain up to 1040², all paths and null results matched, including 9,840 memo reuses.
- [Native simulation](native.log) from the same synthetic 125-resident save ran 720 steps per arm. Encoded saves matched exactly, with equal random state, population and strict reload. Only three shared fields were built. Field time dropped from 79.64 to 47.21 ms. Overall time increased from 15.85 to 17.72 seconds in this single pair. No overall speedup established.
- [Ten alternating paired repaints](bank.log) on 314,721 vertices took a median 60.59 ms before and 9.41 ms after, down 84%. Each color buffer matched byte for byte. The renderer locates each triangle once for all three channels. No mesh, color, physics, save, control, default, balance or society-specific change.

## Rendered check

Separate fresh Chrome contexts, temporary port 8159, 1280 × 720, same generated three-town fixture. The two runs below both include the route change. One 12-second CPU-profiled run per build at 8×. Results vary with load and the profile starts with its own overhead. The measured frame distribution excludes the initial profiling interruption.

| Build | FPS | Actual rate | 99th percentile frame | Drawn stalls | Worst scene sync |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Before repaint change](browser-stages.json) | 21.33 | 5.20× | 176 ms | 19 | 170 ms |
| [After repaint change](render-stages.json) | 26.45 | 6.37× | 96 ms | 3 | 49 ms |

Both runs exercised town navigation and map controls at four camera angles. [Before](browser.log) and [after](render.log) had no console or simulation errors. 30 FPS and sustained 8× remain open. These timings do not predict a player's campaign. The first result being slow matters even though earlier, lighter sessions reached 56 FPS. Next investigate remaining movement and seasonal painting costs.

## Reproduce

Node 22 with the project loader. From a disposable checkout, copy the supplied .mjs.txt samples into .play/routes-dec24 with the .txt suffix removed. Export the original files from 389984f to that folder as old.ts (src/game/flowFields.ts, adjust ./slopeTiers to ../../src/game/slopeTiers) and oldBank.ts (src/scene/bankTerrainLayer.ts, adjust ../game/ to ../../src/game/). Run each script from the repository root with node --experimental-strip-types --import ./scripts/game-loader.mjs. Generate towns.mjs once, then run compare.mjs, bank.mjs and native.mjs with before and after arguments in separate processes. The fixture was originally generated on the earlier main build for the older-save check. For measured.mjs old, serve a local Vite client at 8159 with local-play.html and the same isolated build ID as the harness. Only a disposable browser profile may be used.

- [Focused](focused.log) ran all 15 tests in bank-terrain, bank-repaint, flow-field-resume and flow-field-memo. Typecheck, scoped lint, local client build and [four bundle checks](final.log) passed.
- The existing flow-field and flow-options-native suites passed 11 of 12 [before](before.log) and [after](after.log). The same 120-person test failed on 15 builds exceeding its limit of 12. Both arms recorded 623 hits, 355 misses and only 15 arrivals. Investigate order interruption and navigation revisions before changing behavior. No tests weakened.
- All societies use the same paths and terrain. No new game rules, resources, visual unlocks or UI. The expected visible effect is fewer pauses during group travel and landscape updates. Owner review and V04 remain open.
