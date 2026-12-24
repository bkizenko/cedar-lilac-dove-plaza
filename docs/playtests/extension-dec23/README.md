# C04 — physical warehouse extension completion (Dec 23)

Source base: `041c12baf1aca6140f3dba14475f79e8f088c536`. Independent specialist audit, lead verification in an isolated checkout on Linux Node 24.24.0. No owner save, active browser, Claude-owned or visual file touched.

[Untouched base reproduction](hw-c04-before.log): a warehouse at legal double width was extended to its third module. Native workerAI reached paid progress 1, but the real worker at (20.73,40) was inside the future warehouse footprint and blocked completion forever. The work approach samples a 0.4x rectangle, while the completion safety check requires the whole half-footprint. This caused the same worker to be sent to the position that blocked the project.

Fix: survey the actual full warehouse frontage and use the closer arrival tolerance so the builder is physically outside the final solid warehouse. Do not bypass the building collision/safety check, material price, route connectivity, weather, or existing storage capacity.

[First focused run](hw-c04-focused.log): 12/14 across plot and expansion-focus, including 11/11 plot tests; 2 unrelated old colony charter failures reproduced with identical assertions on [untouched base](hw-c04-base-focus.log). Do not weaken these tests or claim them passing. [Additional depth case](hw-c04-depth.log): genuine first/second extension, second resident blocking full paid expansion; strict reload safely waits, resident physically moves out, depth becomes 18 m, capacity 820, total paid 120 wood, no double charge. No save fields changed. The width test additionally proves +200 storage and 60 wood exactly once on the completed third module and after strict reload.

Open C04: this is horizontal extension only, not proof of vertical housing, mills, renovation or all live mature-world routes. Next investigate crowded exterior approaches and existing vertical housing completion, keep real route and material blockers actionable. Current frozen gates 37/98.

Next vertical investigation should trace both existing routes: `src/game/forces/buildings.ts` / existing ProductionControls Add floor and `src/game/buildingFabric.ts` / EraUpgradeControls rebuild, with shared `homeFloors.ts` receipt reconciliation and `scripts/hearth-size-floor.test.mjs`. Verify actual build labor, materials, capacity, same building identity, save/load and rendered height without editing Claude's visual assets.

[Final plot suite](hw-c04-final.log) 12/12, including both new reproductions; [typecheck](hw-c04-typecheck.log), [development build](hw-c04-build.log), [six-chunk smoke](hw-c04-smoke.log) all pass. Raw outputs preserved. Port 8126 connection refused in this environment, no local release or browser witness.

Main advanced independently to `507fee3fedfe499d9e70cbad09227fbdcdafab1f` (C00 lost-store recovery). Preserved all its changes and reverified combined source in isolation: [12/12 plot tests](hw-c04-rebased-tests.log), [typecheck](hw-c04-rebased-typecheck.log), [development build](hw-c04-rebased-build.log) and [six bundle chunks](hw-c04-rebased-smoke.log) passed.
