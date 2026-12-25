# Prisoner duty after a village defense

The controlled native replay uses a manually assigned woodcutter, a real raid and retreat, and one stock spear. It assigns custody while that same defender is already walking back with the loan. The untouched `abb7b25f` replay passed strict save validation and guarded the prisoner after Continue, then lost the logging assignment and delivered zero wood for 145 game seconds after release. A second check found that releasing the most recently attached prisoner cleared the escort shortcut, and mass stand-down removed the remaining prisoner’s actual guard assignment.

The first custody assignment now retains the pending loan return and its civilian work. Stand-down checks the living prisoners assigned to the guard. Once duty ends, the original return path physically hands in the spear and the woodcutter can deliver timber. This uses the existing save fields for both player and rival residents. Old snapshots that already lost the pending return cannot reliably distinguish a borrowed weapon from standing militia.

With the fix, both captives reached custody before Continue. After the first release, the remaining captive kept their guard and the village still had zero spare spears. After the final release at second 32.3, the guard returned the one spear to the hall and delivered 28 timber there at second 170.9. The assigned logging job and its lock held, and the standing spearman stayed enlisted.

Reproduce with `NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/post-defense-work.test.mjs scripts/post-defense-reload.test.mjs scripts/prisoner-guard-queries.test.mjs scripts/conflict-intent.test.mjs` on Node 22.

The read-only custody audit confirmed that the native actor loop already prioritizes actual prisoners over ordinary work. It also identified the transition from an active alarm back to custody and the stale escort shortcut on a replaced guard as adjacent checks. The mature two-town renewed-alarm cooking replay remains the first C00 priority when the original Mac fixture is accessible. C00 remains open and the frozen count is 37/98.
