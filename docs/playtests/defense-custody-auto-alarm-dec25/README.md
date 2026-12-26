# Automatic village alarms while a prisoner still needs their guard

On `ce6db9f5`, a nearby second raid and a casualty during custody passed through strict Continue. The same guard fought, resumed custody at game second 21.0, and after release returned one spear and delivered 28 timber from the locked job at second 149.0.

The distant case reproduced a different failure. After partial release cleared the shortcut, a raider on the other side of the hall was 46 metres from the hall and outside the guard’s nearby-threat radius. A nearby standing spearman charged as expected. The automatic call also put the guard into combat despite a living prisoner still assigned to them. The patched call now uses the same live guard list as the manual horn. It scans once per call and applies to player and rival village calls. Actual nearby combat still takes priority.

In the matched run the nearby defender repelled the distant raider while the temporary guard stayed at custody. After the last prisoner’s release, the former guard returned one spear and delivered 28 timber to the hall at game second 148.5. The nearby casualty replay produced the same result as on the base. All changes use existing save fields and existing commands.

Run with Node 22 and `NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/post-defense-work.test.mjs scripts/post-defense-reload.test.mjs scripts/prisoner-guard-queries.test.mjs scripts/defense-horn.test.mjs`.

Keep the original mature cooking checkpoint first when its disposable Mac copy is available. The read-only investigation identified two checks. Verify that a blow on the far side of the hall does not pull the same guard from custody through the separate damage alarm. Then repeat the far-side automatic call at a rival district and verify its actual post-release work. C00 remains open and acceptance is 37/98.

## Damage alarm follow-up

On `8ddf2f0d` the initial automatic call spared the assigned guard. A real combat damage event then injured the standing spearman 40 metres from that guard. With the raider still outside the nearby-threat radius, the separate damage alert nevertheless gave the guard an emergency and an attack order. The expanded replay uses the same assigned prisoner and checks physical custody immediately after the hit. The guard can still answer a nearby attacker or a blow that strikes the guard directly.

Next, mirror the native rival district call with a standing spearman in sight of the attacker, one actual temporary loan, and a rival wood receipt. The read-only specialist identified `tickAutoDefence` as the rival entry point because the player hall horn does not cover it. Then add a direct-hit control on the guard alongside the existing nearby casualty replay.

## Rival district replay

On `56c3e5f4`, the shared village call borrowed one spear from a rival store. The woodcutter repelled the first raider. The controlled fixture positioned the guard away from storage so the custody assignment could arrive before the return. After the second raider appeared, the rival `tickAutoDefence` call rallied the nearer standing spearman and kept the actual guard with the remaining prisoner after the escort shortcut cleared. The version-2 flat fixture uses the rival planner opt-in for the call and drops that newer terrain option before checking the strict save. After Continue and the final release, the same woodcutter returned one spear at rival store 705 and delivered 28 timber by second 81.0. The player’s spear stock stayed constant. This is a new regression check for existing behaviour.

The read-only review ranked a ranged direct hit beyond 35 metres as a distinct guard control. It exercises the hit victim’s right to respond when the bystander protection would otherwise apply. For C01, keep the old matrix as a historical comparison and run the equal-count mirrored cases through the current field loop, recording temporary rout, retreat, surrender and death separately. The original mature cooking replay remains first when the Mac checkpoint is available.

## Direct hit control

On `fa4eca4c`, a controlled field-gun hit reached the guard from 38 metres while a live prisoner remained after partial release. A nearby friendly spearman kept the shooter visible. The guard took damage, targeted the attacker and retained the prisoner assignment and loan through strict Continue. The fixture moved the shooter out of the vicinity to end the attack. The original guard resumed custody at second 18.1, then returned one spear after release and delivered 28 timber from the locked job to the hall at second 134.9. This is regression coverage for existing behaviour.

For the pending combat matrix, the read-only review identified two distinct comparisons. Run matched equal-count forces both ways through the current field loop with 12-person companies so the commander threshold is exercised. Keep the historical five-person witness separate and compare its temporary routs with actual retreats and field results. Coordinate the evidence scope on issue #4 before touching Claude’s combat work or beginning the separate `CODEX_NEXT` age sequence.
