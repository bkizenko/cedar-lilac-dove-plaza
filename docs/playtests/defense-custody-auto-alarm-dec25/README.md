# Automatic village alarms while a prisoner still needs their guard

On `ce6db9f5`, a nearby second raid and a casualty during custody passed through strict Continue. The same guard fought, resumed custody at game second 21.0, and after release returned one spear and delivered 28 timber from the locked job at second 149.0.

The distant case reproduced a different failure. After partial release cleared the shortcut, a raider on the other side of the hall was 46 metres from the hall and outside the guard’s nearby-threat radius. A nearby standing spearman charged as expected. The automatic call also put the guard into combat despite a living prisoner still assigned to them. The patched call now uses the same live guard list as the manual horn. It scans once per call and applies to player and rival village calls. Actual nearby combat still takes priority.

In the matched run the nearby defender repelled the distant raider while the temporary guard stayed at custody. After the last prisoner’s release, the former guard returned one spear and delivered 28 timber to the hall at game second 148.5. The nearby casualty replay produced the same result as on the base. All changes use existing save fields and existing commands.

Run with Node 22 and `NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/post-defense-work.test.mjs scripts/post-defense-reload.test.mjs scripts/prisoner-guard-queries.test.mjs scripts/defense-horn.test.mjs`.

Keep the original mature cooking checkpoint first when its disposable Mac copy is available. The read-only investigation identified two checks. Verify that a blow on the far side of the hall does not pull the same guard from custody through the separate damage alarm. Then repeat the far-side automatic call at a rival district and verify its actual post-release work. C00 remains open and acceptance is 37/98.

## Damage alarm follow-up

On `8ddf2f0d` the initial automatic call spared the assigned guard. A real combat damage event then injured the standing spearman 40 metres from that guard. With the raider still outside the nearby-threat radius, the separate damage alert nevertheless gave the guard an emergency and an attack order. The expanded replay uses the same assigned prisoner and checks physical custody immediately after the hit. The guard can still answer a nearby attacker or a blow that strikes the guard directly.

Next, mirror the native rival district call with a standing spearman in sight of the attacker, one actual temporary loan, and a rival wood receipt. The read-only specialist identified `tickAutoDefence` as the rival entry point because the player hall horn does not cover it. Then add a direct-hit control on the guard alongside the existing nearby casualty replay.
