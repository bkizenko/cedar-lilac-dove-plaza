# Workshop stock after capture · December 23

On main `6529b209ec7a36747650e3b85a1a28b5efe1ee24`, three units of bone already in a workshop's output buffer reached the former owner's stockpile after local handover and strict reload. The new owner had no available hauler. [Raw baseline](baseline.log) · [Nine focused regressions passed](regressions.log)

An intact workshop's staged inputs and finished output now follow its site. The buffer waits for the current owner's available carriers and credits their stockpile on collection. An old player order cannot stage materials at a foreign workshop. The test uses a generated valley, the existing handover transaction and strict save validation. It waits with the recipient's carriers unavailable, then verifies that three units of bone and three cordage reach the new owner once while the old balances stay fixed. It reloads and reviews again to check for duplicate credit.

    node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/building-stores.test.mjs scripts/production-reserves.test.mjs scripts/iron-batch-orders.test.mjs

## Design and boundaries

- The same site ownership and carrier availability rules apply to the player and rivals in ordinary play. The existing periodic hauling allowance limits collection. This batch uses the existing abstract haul review.
- No new control, visual, game setting, unlock or save field. After an intact capture, the stock at the site is available to its new owner when they can collect it. Rival production and trade planning stay in their existing systems.
- Next priority is the former owner's returning paid packet when it has no reachable cache. The 12-second fallback may look up a captured site by ID alone. Reproduce it separately in the no-cache test with local handover and strict reload. Also scope the reserve wait check to owned buffers, since a foreign stockpile with no hauler can stall a player order.
- Destroyed and missing sites still follow the legacy immediate refund path. Verify both cases separately from deliberate dismantling before changing them. Older orphaned buffers carry no site coordinates.
- The owner village incident and the active grand-strategy integration hold take priority over deployment. This workspace used native fixtures and an isolated Linux checkout only. No browser, mature FPS, or acceptance gate change. Verified gates remain 37/98.

The isolated Node 24 typecheck, scoped ESLint with zero diagnostics, development build and [six bundle checks](smoke.log) passed. The Mac checkout was unavailable here and loopback port 8126 refused the health check. The Mac agent last verified live release 2026-12-24T00-51-35-665Z on 3771def, before this change.
