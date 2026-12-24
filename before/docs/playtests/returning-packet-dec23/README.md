# Returning workshop goods after local handover · December 23

Base `389984f7684bad335b07e90d7d127b51a290e945`. A real paid cordage batch reached its returning phase, then the workshop transferred to another society through the existing local handover. The maker and paid batch stayed with the original society. The test strictly reloaded the world and blocked cache access in the fixture to exercise the existing no-cache fallback. On main, three of the four cordage units incorrectly entered the captured workshop's new-owner buffer. [Raw baseline](baseline.log)

The fallback now uses a workshop buffer only when the site still belongs to the returning batch's owner. The existing fallback credits the original society's stock in this case. The regression checks the same paid batch, no transfer to the new owner, completion once and strict reload. It exercises the game's abstract fallback stock credit. It does not claim physical ground storage or a new delivery route.

    node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/production-no-cache.test.mjs scripts/building-stores.test.mjs scripts/post-defense-production.test.mjs

The [first pass](first-pass.log) and the [replay on 8265be91](regressions.log) each passed 13/13, including returning stock, intact captures, paid post-defense work and manual pauses.

## Design checks and follow-up

- The ownership check uses the paid batch's society for player and rival work. It applies to ordinary play without new settings, materials, controls, rules for advancement, or save fields. A captured site keeps what was already stored there. A returning maker keeps their society's separate goods.
- A read-only review confirmed the adjacent reserve wait bug in `batchOrders.ts`. With owned usable iron, no charcoal and charcoal buffered at a foreign hearth, an order can wait on stock it cannot use. Compare a foreign-buffer case to an owned-buffer case in the Iron reserve tests before changing the wait predicate.
- Next check destroyed or missing workshops separately from intentional dismantling and compare stock across strict reload. Legacy orphan buffers carry no coordinates. Keep two-town defense and mature campaign performance open. The new regression provides no additional frozen gate credit.

Node 24 typecheck, scoped lint with two existing warnings and zero errors, the development build, and [all six bundle checks](smoke.log) passed on the replay base. No Mac checkout or port 8126 connection was available here. The Mac handoff last verified release 2026-12-24T01-59-56-657Z on 389984f. This patch awaits independent Mac and browser verification.
