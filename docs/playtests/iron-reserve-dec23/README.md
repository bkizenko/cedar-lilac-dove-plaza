# Iron sword reserve · December 23

On main `cce8c50603f08cbec222eec8680b799c8898a784`, a Forge reserve for two iron swords had real ore and fuel but started no paid work in 20 simulated seconds. The reserve now uses the existing consolidation recipe for missing usable iron. Consolidation can request a solid bloom from an existing smelt. [Raw baseline](baseline.log)

The test uses a generated seed 42 valley with a legal forge, Iron Age eligibility, and 16 ore and 11 charcoal already delivered. It issues the existing reserve command and advances the simulation through two smelts, two consolidations and one sword batch. It reloads while the first bloom is in transit, checks the original payment and delivery, then checks that the reserve stops at two swords at 415.4 simulated seconds with two units of usable iron left. All [seven focused regressions](regressions.log) passed. A separate case verifies old saves can still use existing iron for swords and retain their ore and fuel while smelting is unavailable.

    node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/iron-batch-orders.test.mjs scripts/bronze-batch-orders.test.mjs scripts/production-reserves.test.mjs scripts/weapon-grades.test.mjs

## Design checks

- The player order uses ordinary paid Forge recipes, worker movement, stock and knowledge checks shared by the simulation. Rival production policy stays with Claude.
- An existing Forge reserve is available through normal play with the required materials and age. The reserve's shortage of usable iron drives the new work. Legacy iron still goes straight into the sword batch when available.
- This change adds no saved fields, art, materials or controls. In the existing Forge panel, a sword reserve can turn delivered ore and charcoal into swords.
- The prepared test covers one controlled settlement. Natural ore acquisition, the prior Iron repair regression, mature play and the two-town defense recurrence remain open. No frozen acceptance gate closes.

## Follow-up order

1. Reproduce workshop capture with finite staged inputs and output, then strictly reload. Multisociety reserve counts already exclude foreign buildings, but the buffer review credits team 0 after local handover. Verify both settled stock and a former maker's returning cargo separately.
2. Reproduce destruction and deliberate dismantling separately. A dead or missing site currently returns the whole buffer to team 0 even with no carrier. Old orphan buffers lack coordinates. Resolve custody and avoid conflating demolition refunds with salvage, then follow the existing husbandry backlog.

TypeScript, changed-file ESLint with zero diagnostics, the development build and [all six bundle checks](smoke.log) passed on the isolated Node 24 checkout. The build retained its bundle-size and dynamic-import warnings. This workspace could not reach the Mac checkout or port 8126. The latest independently reported Mac release is 2026-12-23T23-57-24-900Z, on the parent commit. Local release and browser checks for this change are pending.
