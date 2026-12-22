# The first profitable journey

## What the player can do now

Open a known settlement's offer sheet. The regional goods rows show fruit in the local stores, the next vessel, expected output, or the reason the batch cannot run. Where local fruit is unsuitable, **Ask for jars** fills in the requested good. The player still chooses what to pay and sends the proposal. No remote inventory is read and no goods change hands on a click.

The test coast has three settlements. On a wet bank, a wine import saves a growing season and the cost of an outlying vineyard. A dry slope favors olives. Temperate woods admit vines. A wetland town can instead plant on a suitable slope away from its capital, wait through establishment, send a picker and press the harvest. That changes which imports it needs. Watch the picker return, then check the actual fruit and jars in stores.

- Generation 21 onward uses the plot's ecology, altitude and a common late summer baseline for planting. This keeps a passing storm from choosing a permanent crop. At harvest the live weather matters. Vines establish for a year and olive trees for two. Unpicked fruit is lost over winter. Older worlds keep their historical camp climate and mixed food recipe.
- Pressing spends six delivered units of fresh fruit plus one amphora, pottery vessel or timber cask. The press house improves yield from two to three jars. Its third jar and the loss of amphora storage both count before charging. Sharing jars cannot create more food than pressing used on current maps.
- Rival societies can produce four jars above their ordinary table reserve. The same surplus and physical carrier rules apply to offers. There is no guarantee of a buyer. The player remains in charge of pressing.
- Limits of this pass. Wild and cultivated fruit share the berries lot. A suitable home region or previously productive plot permits use of pooled fruit. Specific fruit species, estates and harvest lots are not tracked. The first successful ripening qualifies a plot while it stands. Pressing still completes as a command, without a staffed press cycle. This pass does not teach AI builders to seek new vineyard sites. The three-settlement test supplies adults, mature methods via the age fallback, pottery, and starting stores. It tests offers' inputs and a pickup/delivery boundary, not a full shipping voyage.

## Technical map

| Responsibility | Code |
| --- | --- |
| Placement, harvest and pickup | sim.ts placementIssue, vineyards.ts |
| Ecology and growing season | ecology.ts, ecologicalProvinces.ts, yearClimate.ts |
| Gate, recipe, storage and serving | regionalGoods.ts, containers.ts, pantry.ts |
| Owner read model and existing offer sheet | playerTrade.ts, NeedsTradeControls.tsx |
| Reserve, choice, proposal, reservation and receipt | tradeNeeds.ts, tradeFood.ts, tradeLoading.ts |
| Physical route alternatives | coastalTrade.ts, rivalTrade.ts, barter.ts |
| Reported partner facts and learning | tradeIntel.ts, tradeIntelHome.ts |

Run from the game directory with Homebrew Node 22.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/three-harvests.test.mjs scripts/trade-ui-regional.test.mjs scripts/vineyard-press.test.mjs scripts/trade2-containers.test.mjs scripts/trade-player.test.mjs
```

Use the actual New Game preset for visual acceptance. Check each site with only the field footprint visible. A tester should predict the crop, identify the first shortage, deliver fruit, understand the vessel cost and decline a bad exchange. Mark these observations in the playtest journal. No UI screenshot alone settles this.

## Next playable test — The last grain boat

Start from docs/CAMPAIGN-PLAYTEST.md. Trace a preserved fish load before adding new commodity IDs. Salt already exists as a loaf, brine has a processing chain, dried fish has its own lot, and food travels as a typed cargo. Verify their compatibility across every route. Make preservation a decision between rack time and an expended loaf. Extend the existing production station, workers and animations. Show expected edible arrival at the offer, including the range of loss after a delay. Let a shared forecast drive both AI and player suggestions. Show an unloading vessel and the expected provisions arriving, with one soft arrival sound.

Keep a single owner at each step. Stock becomes reservation, reservation becomes named cargo, cargo becomes delivered stock, returned goods, physical wreckage or recorded spoilage. Avoid a second withdrawal when a convoy changes vehicle. Reconcile stock plus work in process, escrow, cargo and dropped parcels against starting amounts, production, consumption and losses. Reload mid-crossing, cancel at the quay, divert to a second settlement, change ownership and sink the convoy. Save optional lot information and preserve quoted amounts independently of today's price.

A later seasonal contract reserves an amount and date, not a second pile of goods. The visible test is a flood stranding the ship before winter. Move goods by cart, pay another city for landing rights, or keep the cargo at home. A damaged reputation should change the next offer through observed missed deliveries. A household should remember the merchant who fed it.

## Research prompts

- [Woods Hole Oceanographic Institution, ancient shipwreck cargo](https://www.whoi.edu/cms/files/Shipwrecks_68265.pdf) connects vessel form with production and trade, while actual cargo analysis exposes mixed and unexpected contents. Keep container shape separate from contents.
- [University of Texas, environmental history of the Mediterranean](https://sites.utexas.edu/butzer/files/2017/03/Butzer-2005-EnviroHistMedWorld.pdf) informs the distinction between a promising slope and the labor needed to maintain tree crops. Calendar fractions and output counts are design parameters, not historical estimates.

## Trade quote and transport invariants

A lost actor or wrecked boat can leave a stale reference. The snapshot repair path drops those broken journeys. An impossible price has a different failure mode. Silently deleting a corrupt quote can throw away the record of a promise or reserved cargo. On load, malformed terms stay visible to the strict validator, which rejects the damaged snapshot. A legacy offer with no quote still loads. A proposed offer with a saved quote must show exactly what both owners would surrender. After loading begins, physical quantities may fall below the original quote. Verify these cases with scripts/trade-player.test.mjs and scripts/save2-trade-scrub.test.mjs.

The transport conservation fixture isolates a confounding activity. On seed 123456 one rival washes six tin ore for food while the stone and wood caravan travels. The transport test starts workable tin stores at the normal production cap and reconciles every nonfood good, including all the ore, across stores, escrow, carriers and parcels. No change to live tin output.
