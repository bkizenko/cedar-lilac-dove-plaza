# Bronze blade reserve · December 23

Base `4b3a07ea36d45ad389ee2b5e8e4a954fa6f24b3a`. From Forge production, a reserve of two bronze blades now requests the missing alloy, tin ingots and usable copper through the existing paid production system. It respects the copper-smelting adoption rule. The order waits for actual materials and a reachable workplace.

The native test uses a generated seed 42 valley with authored Bronze eligibility, completed legal workplaces and a finite opening stock of six tin ore, sixteen copper ore and eight charcoal. It starts with zero copper, tin ingots, bronze and blades. The normal command gateway queues the reserve, and `Game.step` does the work. Strict reload occurs after the tin smelt has paid for its ore. The result is one tin smelt, two copper smelts, two alloy batches and two delivered blades from one blade batch. The reserve starts no extra batch and passes strict validation again. The witness ends at about 480 simulated seconds. Existing buffers still use the game's current collection rules.

On unchanged main the same reserve reached its first 20-second deadline with zero projects and untouched ore and fuel. A separate regression verifies that an older save without the copper smelting method retains both the pending order and its materials. [Raw baseline](baseline.log) · [7/7 focused regressions](regressions.log).

    node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/bronze-batch-orders.test.mjs scripts/production-reserves.test.mjs scripts/ages-early-bronze.test.mjs

This evidence covers an explicit player order under prepared conditions. Natural ore acquisition, rival planning, mature throughput and Mac play remain open. Next in the same queue is Iron consolidation, since Iron sword orders require usable iron and only the bloom precursor is wired. After that, verify buffer custody across workplace capture and destruction before changing the hauling abstraction. The existing Iron repair regression remains tracked under the previous age audit. Frozen acceptance stays at 37/98.

The isolated cloud checkout passed [TypeScript](typecheck.log), changed-file ESLint with zero diagnostics, the [development build](build.log) with existing bundle-size and dynamic-import warnings, and [all six bundle smoke checks](smoke.log). Mac checkout was unavailable here and port 8126 refused connection. Local release, browser verification and measured FPS remain pending.
