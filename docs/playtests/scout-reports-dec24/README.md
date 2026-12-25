# Scout observations survive mixed handovers

Source 6798aff6aa0805120be77612831c20a9466351ce on 5904d82b. The local game stays on 73021bda pending release clearance.

One invalid transfer used to remove everything the same scout carried. Opening and autosave now check each report with the existing validator. They keep distinct, verified observations in order, remove duplicate entries and leave the original people and stored data alone. The strict check still rejects the original damaged snapshot. Lists above the existing size limits retain the previous fallback behavior.

## Evidence

- [Before](before.txt) both generated mixed cases failed. [After](tests.txt) 58 of 58 passed, including the two regressions and a rival scout with a duplicate, a wrong witness and two valid accounts. The original mixed case keeps one good shared report and one good carried report, removing two stale shared reports and eighteen stale carried reports.
- [Type check](typecheck.txt) passed. [Built client](bundle.txt) loaded five main chunks and both workers. The existing bundle size and dynamic import warnings remain.
- [Disposable Chrome at 1280×720](witness.txt) used a generated campaign with the only valid report on the scout and no valid shared copy. Continue shared that report under the normal player rules. A manual save committed, and reopening found the same witness, site and observation time. No personal browser or village was used.

Run on Node 22 with NODE_OPTIONS=--experimental-strip-types and node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 against save-structure-custody, save-always-opens, save-store, annexation-information-scout, observed-infrastructure, save3-repair, autosave-worker-payload, save-recovery-presence and autosave-worker-recovery in scripts/*.test.mjs.

The same automatic recovery applies to every society in ordinary games. No changes to resources, visual materials, goals, initial settings or controls. Players retain valid scouting information after recovering a damaged save. Owner review pending.
