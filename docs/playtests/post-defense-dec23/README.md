# C00 — post-defense civilian work (Dec 23)

Base: `2b4314160c814ee8a177b152929be56b1eb22fe3`. Controlled native simulation, sequential tests on isolated Linux Node 24.24.0, without owner saves.

Three reproduced regressions on untouched base: quiet Arm locals permanently held the woodworker armed; an emergency-armed ordinary hunter stayed armed after the enemy died; a sea campaign stripped an assigned patrol of its actual weapon and duty. See [baseline replay](hw-c00-baseline-replay.log).

The fix routes quiet local/empire musters through the temporary village-defense path, protects standing/watch/patrol duty, uses one eligibility check for emergency expiry and campaign completion, preserves the original civilian job and lock through mission cleanup, and returns weapons through normal physical stores. Explicitly persistent Arm adults remains separate. Early-age paid spear recruits are distinguished by the existing worker-militia spear reach representation. No new save fields or visual assets.

[Final focused raw output](hw-c00-focused-final.log): 6/6 passed. Controlled native Game.step woodworker returned the borrowed spear and delivered 28 wood by t173.9; ordinary hunter killed raiders in successive alarms (including a sea campaign), returned the same finite stock and restored locked food work; patrol stayed armed when actual sea campaign ended; two occupied halls stood down after quiet Arm empire in Auto. Generated pangaea native terrain: strict encode/decode of a defender already walking home after an actual alarm preserves terrain checksum, ID, locked wood job and exactly one returned spear; paid early spears and standing guards remain armed during explicit mass stand-down.

[Broader raw output](hw-c00-regressions.log): 36/40, including the first three new reproductions. Four failures reproduced on untouched base with matching assertions: full manufactured cargo/cache fixture, priority-switch work dispatch, paused craft fixture missing a progress object, and unseen alarm fixture (native contact visibility). Not new green tests, not weakened or skipped. Still unresolved. Full suite, mature-save multi-year validation and actual browser performance not evidenced.

Adjacent priorities: (1) distinguish old saves with permanently armed idle workers and no emergency/return marker from deliberately armed troops; no blanket stripping, retain explicit Stand down militia command for safe manual recovery; (2) exercise blocked/full/destroyed caches and physically occupied mature multi-town villages after successive raids; investigate planner-owned surplus holding and route through Claude. Owner play and gate review pending; C00 remains open, 37/98 unchanged.

Source-identical isolated candidate: [typecheck](hw-c00-typecheck.log), [development build](hw-c00-build.log) and [bundle smoke](hw-c00-smoke.log) all passed. Mac is not reachable in this environment (port 8126 refused); no local release or live browser test claimed.
