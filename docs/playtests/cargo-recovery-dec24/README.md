# Bulk cargo recovery after a carrier falls

Base 985b22c8ff9eb13ba1f2898a0aba87ab31fdb590. This batch addresses two actual custody losses without making a fleeing combatant artificially die.

- A worker who physically picked up a bulk parcel was not classified as a trade carrier. If they died on the return journey, production/corpse cleanup could erase the entire load. The executor now recognizes an active recovery return and original-owner mark, dropping the same finite items into a local parcel via the existing conservation path.
- A robber carrying marked goods could die at a full parcel table and lose the load. The existing pending-corpse mechanism now applies to that marked load; it remains on the body until an existing local merge or free slot is available. The same original owner and optional raid-band source survive the retry. Different band sources no longer merge.
- The two earlier fixture failures had distinct causes: a village with zero residents correctly ends the game, so the finder scenario now has a living but unavailable resident; the armed-raider interception scenario uses an actual raider instead of a neutral rival, whose alarm/rout behavior can cause escape. The bounded drive fails if the clock stops instead of hanging. No loss, diplomacy, pursuit or combat rules were changed.

The new tests record four real cordage units picked up and carried after strict reload, then dropped exactly once when their second carrier dies; and three pottery units remaining on a dead robber at the finite table limit, saving and continuing before a slot opens, and dropping once with the original owner. Controlled opening fixtures, not evidence of a complete natural campaign. No new saved fields or rules.

Reproduce:
```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test scripts/stolen-cargo.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{cargo-custody,land-trade-carriers,raider-bands,stolen-cargo,trade-needs}.test.mjs
```

- Original fixture diagnostics: [older fixture failures](old-fixtures.txt); neutral rival escaped with the 20 wood still physically carried at the end, not a guaranteed defeat.
- New regression baseline with the corrected unpaused fixture: [0/2](baseline.txt).
- Final [cargo suite](cargo.txt): 12/12. [Corrected new regressions](new-cases.txt): 2/2.
- The [broader run](integrated.txt) passed 56/57, with the sole failure from the newly written test's paused reload fixture; its corrected version passed above. Thus 57 distinct checks passed across the two runs; this was not a full repository test-suite run.
- Reintegrated without conflicts on c87f6c9f: [30/30 cargo and sea-exploration checks](integration.txt). The cargo executor and sea voyage changes exercise the same simulation tick.

- [Typecheck](integration-type.txt), [hosted development-mode build](integration-build.txt), [13/13 bundle evaluation](integration-smoke.txt) passed on the integrated source, including the simulation and autosave workers. [Focused lint](lint.txt) had zero errors and two unchanged unused-variable warnings.
- A new rendered-browser check was unavailable here (Chromium runtime missing); the Mac release was not changed or tested here. The complete repository suite has not been run.

## Design review

Shared player/rival/raider rules, available in an ordinary New game. A society physically retains existing goods and their history rather than receiving replacement goods, and a recovery worker's original duty retains its finite custody. No new visuals, controls, settings, resources or schema changes. Boris will see dropped bulk goods remain recoverable after a second carrier dies instead of disappearing. No Mac publication, rendered FPS measurement or new frozen gate acceptance (37/98). Further work: prove actual marked rival cargo return following interrupted missions, and audit mark admission at the same finite capacity. Owner review remains pending.

## Latest main replay

Reconciled the retained patch with `1f2a0ed8decd340fd1dd3c9c5115289ecfbfd0b4`. The cargo files had no overlapping changes. The two intervening C00 commits through `222bea7b7f6f972ae9f48b75774087ed2890b703` touched only their own test suites and handoff notes. The Mac lane owns the live release and C00 evidence. The natural first-winter replay in that lane shows the wounded former defender delivering wood after the source fix. The Mac lane also proved two controlled waves in each of Auto and manual play. The natural mature-campaign C00 gate remains open.

A read-only specialist traced two distinct follow-ups under V01 and the existing cargo backlog, in this order.

1. Keep a villager's own recovered bulk goods identifiable after an explicit order, new alarm or blocked return interrupts the recovery trip. The trip currently carries the only custody marker for an unbanded load owned by the same village. Prove pickup, interruption, strict reload and death, and check that a surviving carrier can still finish the newer order.
2. Require space for the original-owner mark before a foreign finder picks up an unbanded parcel. The current admission guard covers banded parcels. At the mark limit, an unbanded parcel can leave the ground without recording the original owner. Prove that the goods wait on the ground until a mark slot opens, then retain the owner through pickup, strict reload and death.

[Sequential cargo, sea exploration and retreat replay](latest-replay.txt) passed 33/33. The strengthened [full-table regression](raid-provenance.txt) passed after integration on `222bea7b`. It proves that an adjacent parcel of the same goods and owner cannot absorb a different raid band’s load, including across strict reload.

On the same integration, [TypeScript](latest-typecheck.txt), the [hosted build](latest-build.txt) and [13 bundle checks](latest-bundle.txt) passed on Node 24. The Mac checkout and requested Node 22 live deployment were unavailable to this runner. Its health probe to port 8126 was refused. The latest Mac handoff reported port 8126 healthy at `73021bda`. No new browser or mature performance measurements.
