# Household production

## First visit

Open Village from the bottom bar, choose Craft, then choose a water vessel, light tunic or hide tunic. The first view previously put skills and a collapsed list of facilities and design notes ahead of the actual tasks. The first view now shows a finished object, what is held compared with what is needed for a batch, who can look for a source, and which workplace to place. The complete production catalogue and skill breakdown follow below. No new dock or HUD overlay.

Water vessels can be shaped at a hearth, dried on a rack and fired at that same hearth. Pottery shelters and kilns offer faster alternatives. Stored shaped clay or dry vessels shorten the workflow. Firing risks breakage. The firing site's generated pottery style appears when a firing site exists. Light and hide tunics use the existing direct recipes, four plant fibre or two hides at a sewing shelter. This is a first route into clothing. More elaborate processes, mending and wool remain available in the detailed controls.

## What actually changes

- The guide in src/game/householdOrders.ts reads the live recipe definitions, stocks, staged materials, current paid work, open orders, buildings, unlocks, and real residents. No second inventory, payment path or save fields.
- src/ui/HouseholdOrders.tsx is mounted in Village via src/ui/hearth/screens.tsx. The three object glyphs are inline vector UI art, not new world models. The controls use existing Hearth colours, dimensions and typography. The site shortcut exits the village screen and enters the existing placement tool. Survey uses the chosen adult's position or a named available adult's position only. It does not move or teleport anyone.
- The control places exactly one or five batches, or a reserve target of five batches' worth, through the existing engine dispatch path. The reserve is a target, not authorization to spend all materials immediately. Order review starts ordinary jobs as supplies, work slots, weather and workers allow. Stopping a plan leaves paid work intact. Delivery can be delayed and a target may overshoot by a partial batch. Pottery targets can cost extra batches after breakage.
- src/game/batchOrders.ts now asks an uncommitted worker to strip surveyed fibre if a queued recipe lacks it. The existing fibre system checks reachable paths, source reserves, seasonal growth and worker ownership. Locked workers and unknown patches remain protected. There is no automatic hunt. Clay and logs use the game's existing gathering flows. These controls serve player orders only. Rival societies retain their own work selection. No recipe advantage, material bonus or era privilege is added.

## Acceptance and remaining work

Run scripts/household-orders.test.mjs with Node 22, --experimental-strip-types --import ./scripts/game-loader.mjs --test. Check at 1280×720 and 1440×900 in a disposable game. Place a missing site, switch garments, survey from a forest, order one tunic with Auto work off, and follow the harvester and maker until delivery. Stop a standing order, then save and reload while the paid worker walks. Verify no duplicate inputs or workers. For vessels repeat using a covered shelter, a rain-exposed rack and pre-existing dry ware. Review the controls with a first-time player before claiming usability.

The household view chooses one compatible workplace. Multiple workshops and custom quantities remain in the detailed workplace controls. A known patch may be distant or unreachable. The follow-up should expose the exact carrier or path blocker with a map jump, show input destinations when goods sit in another town, let the player choose a preferred workshop and teach the first garment's use at delivery. Keep mass crafting subject to the same worker, season, storage and conservation rules.
