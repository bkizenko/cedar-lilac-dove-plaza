# Renewed raid and the last prisoner’s escape

On `a4064578`, a controlled village raid, renewed attack and strict Continue preserved the active guard. Ordinary release near the hall returned one spear and the former guard delivered 28 timber. In the next replay, the guard was moved outside guarding range and the fixture advanced the unguarded timer to the end of the interval. The prisoner escaped through the normal actor update. Escape occurred on the same update as the periodic custody sweep. The sweep restarted stand-down and cleared the assigned logging job. The former guard returned one spear and delivered zero timber over the following 175 game seconds.

When custody ends, the sweep now uses the pending return if the guard already has one. The original job and lock stay with the resident until they reach a friendly supply drop and return the same loan. Ordinary finished custody still queues a return. This applies to all societies and uses the same saved fields.

In the matched replay, the last prisoner escaped at game second 18.1. The same guard returned one spear and delivered 28 timber to the hall by second 166.0 while keeping the logging assignment locked.

Run with Node 22 and `NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/post-defense-work.test.mjs scripts/post-defense-reload.test.mjs scripts/conflict-stand-down.test.mjs scripts/prisoner-guard-queries.test.mjs`.

The read-only custody audit found two adjacent cases. Direct guard reassignment may leave the previous guard’s shortcut referencing a living prisoner now guarded by someone else. Reproduce that first, following both guards and the same loan. Check the last captive’s death or integration on a sweep boundary second, including a prisoner without the optional shortcut. Rank both behind the original mature two-town cooking replay when its disposable Mac checkpoint is available. C00 remains open and the frozen count is 37/98.
