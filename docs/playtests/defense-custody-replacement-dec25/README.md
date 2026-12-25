# Replacing a temporary prisoner guard

On `9e286e73`, the returning woodcutter from a controlled raid took two prisoners into custody. After transferring both to a second guard and loading a strict checkpoint, the woodcutter’s Work controls were unavailable. The former guard remained armed on hold with the logging assignment locked. The stores received zero spears and zero timber over the next 175 game seconds.

The outgoing guard’s shortcut now clears only if it names the transferred prisoner. Remaining prisoners keep their actual assignment, and the incoming guard still has to be physically present. The handoff leaves the outgoing guard’s order, saved job and weapon loan alone. This applies to all societies and uses the existing save fields.

In the candidate replay, after the first transfer the former guard still protected the remaining prisoner and kept the spear. After the second transfer at game second 16.5 and strict Continue, the former guard had Work controls while still carrying the spear. Both prisoners were guarded as the former defender returned one spear and delivered 29 timber from the saved job at game second 118.7.

Run with Node 22 and `NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/post-defense-work.test.mjs scripts/post-defense-reload.test.mjs scripts/conflict-stand-down.test.mjs scripts/prisoner-guard-queries.test.mjs`.

A read-only specialist traced the next two distinct custody cases. First reproduce the last prisoner’s death in transit with an independent living-prisoner control. An external death can leave the escort shortcut active before the end-of-custody sweep recognizes the guard. Then trace integration through strict Continue to a physical spear return and the same worker’s delivery. The original mature cooking replay outranks both when the disposable Mac checkpoint is available. C00 remains open and the frozen count is 37/98.
