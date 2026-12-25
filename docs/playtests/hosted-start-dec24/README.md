# Hosted startup and long fleet saves

Integrated the cloud [97-hull fix](../hull-save-dec24/README.md) at eee6540c and the UI team's standalone raider initialization change db9290a6. Tested source c8cf137fc505fdac6d2a2849737bf7bfdc0d3b8d. The Mac play server stays pinned to 73021bda. No public deployment or database migration.

## Startup

[Main at ea3fc8a2](before.txt) failed in seven modules even though its separate local client loaded. The hosted route bundle can register the raider callbacks before the frontier module finishes initialization. A function declaration and a binding available during module initialization allow that ordering without clearing the callbacks later.

The [hosted development build](after.txt) and [production build](production.txt) each evaluated all 13 chunks including both workers. The [local client](local.txt) evaluated all seven. [Type checking](typecheck.txt) passed. In [fresh Chrome at 1280×720](chrome.txt), the locally served production server and static assets handled New game, manual save and Continue with the same world and population and no page or simulation errors. No owner data was used.

## Gameplay checks

[52 of 55 tests passed](tests.txt), including all eight riverboat checks. A village built 97 paid boats with 96 controlled losses. Save and reload preserved every ID, owner, dock and hull health. Duplicate IDs still fail validation. The 12-living-vessel limit per people is unchanged.

[Four more tests](handover.txt) failed. Across both runs, the same seven failures occurred on the [unchanged base](base-tests.txt) and [baseline ambush replay](base-ambush.txt). Follow up on real-shore launching, three occupied village handovers, gate occupancy, queued crafting and the ambush of a wood carrier. No assertions changed.

Reproduce with Node 22.15, Vite build in development and production modes, scripts/complete-static-styles.mjs and scripts/bundle-smoke.mjs in a disposable checkout. Use NODE_OPTIONS=--experimental-strip-types with node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 on raider-bands, frontier-defense, riverboats, save-structure-custody, save-store, sea-raider-return, boat-real-shore and intact-boat-handover under scripts/*.test.mjs.

Both fixes apply automatically to all societies. No new artwork, goals, player controls, starting options or economic advantages. Players can open the hosted client and save long fleet histories once deployed. Owner review pending.
