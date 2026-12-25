# Hall horn after partial prisoner integration

On `d0d6a152`, the controlled woodcutter fought off a raid, took custody of two prisoners with a borrowed spear, and physically guarded them for at least 600 game seconds. A strict Continue preserved custody time. Staggered integration alone worked, including the former guard returning one spear and delivering 28 timber. The hall horn spared the guard before partial integration. After the first prisoner integrated and the escort shortcut cleared, the same quiet horn reassigned the guard to watch. The remaining prisoner escaped after 30 seconds without a present guard.

The horn now checks living prisoner assignments when deciding whom to spare in the absence of a nearby threat. It collects those assignments once per call. The existing nearby-threat response still decides whether guards need to fight. No new orders, settings or save fields were required.

In the matched replay the horn left the remaining prisoner guarded for the next 42 game seconds. The final integration completed at game second 658.1. After a second strict Continue, the same guard returned one spear and delivered 28 timber from the locked job to the hall by second 742.7. Both freed residents retained their identities and each had one integration record with their original society.

Run with Node 22 and `NODE_OPTIONS=--experimental-strip-types node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/post-defense-work.test.mjs scripts/post-defense-reload.test.mjs scripts/prisoner-guard-queries.test.mjs scripts/defense-horn.test.mjs scripts/horn-charge.test.mjs`.

The suite passed 50 of 52 checks. Both morale failures in `horn-charge.test.mjs`, hopeless odds and being struck from behind, reproduced at the same assertions on the unmodified base. Those are combat counter follow-ups. The live-custody, horn, delivery and Continue checks passed.

The original mature two-town cooking replay remains first when its disposable Mac checkpoint is available. The read-only custody audit ranked a casualty during a nearby second raid next, with a surviving prisoner, strict Continue, and recovery before the escape timer expires. Then compare a distant automatic alarm in another district against the verified quiet manual horn. C00 remains open and acceptance is 37/98.
