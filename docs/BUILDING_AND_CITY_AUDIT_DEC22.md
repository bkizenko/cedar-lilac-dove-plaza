# Hearthwild · What makes a city worth keeping?

Design audit of local 1d395111, December 22. For Boris and Claude. No simulation or AI changes. Claude owns strategic choice. This document specifies the opportunities, costs, observations and consequences the world should expose to that decision maker.

**The first city I would build is a river crossing.** A grain boat unloads beside a mill. A family sells bread on the road to the bridge. Their apprentice lives upstairs because walking from the far bank costs a fifth of a shift. A siege takes the bridge. Grain goes by boat, the old baker loses customers, and the apprentice moves to a new quay. Fifty years later the old street still ends at a pair of ruined piers. Those are design targets. Each event must arise from real people, routes, inventories and choices.

## What is actually useful?

- The strongest investments relieve measurable constraints. A grinder can clear a grain backlog, an oven can clear flour, and a staffed kitchen can turn raw catch into meals. They cannot substitute for one another. Trace one delivery from field to mouth before authorizing more farmland.
- The least convincing investments are those whose benefits are independent of place. In [sim](../src/game/sim.ts) having a market multiplies gathering time by 0.88. In [civic life](../src/game/settlements/civicLife.ts) a market or dock, three institution categories and 36 residents can qualify a settlement as a city. Neither condition requires customers, an occupied second floor or a single busy street. Keep the rank as a description. Make the trade benefit depend on actual exchanges and shorter searches.
- [Advancement](../src/game/advancement.ts) requires specific structures. [Rival development](../src/game/rivalDevelopment.ts) will seek missing prerequisites with 600 seconds of food cover and a passing investment check. A completed workshop can therefore indicate a progression requirement. Measure its bench hours, outputs and customers before calling it useful.
- A bad location can erase the value of a good building. [Crossings](../src/game/crossings.ts) rejects connected banks even if the detour is huge. The rival review looks for stranded residents or, above 300 seconds of reserves, scarce known wood and stone. It cannot value a shortcut to an existing trading partner through that search. Restaffing a paid bridge fixes a separate problem.
- Do not cut uncommon buildings based on counts. A fire reserve, fallback grinder or defended gate can earn its entire cost on one bad day. Compare the same shock with and without the investment.

## Vertical growth · verified gaps

**Two routes to the same roof.** [Housing](../src/game/buildingFabric.ts) reads the larger of the explicit storey count and one plus qualifying completed rebuilds, capped at six. The [structure model](../src/game/forces/buildings.ts) reads explicit storeys or its type default. Its limits range from one for wattle to six for dressed stone, with three for timber. [The scene](../src/scene/world.ts) already reads residential floors. [The housing ledger](../src/game/settlements/hearthCap.ts) already credits beds.

I passed the same plain house records to homeStoreys, buildingHousingPlaces and storeysOf using the game's Node loader. Each receipt below is a completed rebuild with targetEra 3. No wings. This probes readers, without claiming a live save reached each state.

| Rebuild receipts | Explicit count | Residential floors | Places | Structural floors |
|---:|---:|---:|---:|---:|
| 0 | absent | 1 | 7 | 1 |
| 1 | absent | 2 | 14 | 1 |
| 1 | 2 | 2 | 14 | 2 |
| 2 | absent | 3 | 21 | 1 |
| 5 | absent | 6 | 42 | 1 |
| 5 | 2 | 6 | 42 | 2 |

The mixed case matters immediately. A two-storey house with one rebuild and a two-storey explicit count has the same beds as a house with just that rebuild. Check both job orders before accepting payment. Do not sum legacy records because they may describe the same work.

**Why the skyline stays low.** A base hut and house both occupy 5.4 × 5.2 metres. A hut offers five places for 40 wood. A house offers seven for 24 wood and eight stone. A rebuild costs another 24 wood, eight stone and 48 seconds of work before hauling. Two adjoining houses and one two-storey house therefore have the same listed housing bill and 14 places. Going up saves one plot of 28.08 m² before setbacks. Going out offers a second door, less concentration of fire risk and potentially a better location. This is an excellent decision if the world values a plot.

- [Preferred homes](../src/game/housing.ts) require adoption, materials, 240 seconds of meals and at least 12 wood and four stone left after payment. A surplus in logs cannot cure missing stone. [Auto growth](../src/game/autoGrowth.ts) considers a floor on a housing request, needs an eligible house, slack and age 1 or later. Its candidate order favors shorter houses.
- [Rival floors](../src/game/rivalDevelopment.ts) need a crowded district with at least four residents, spare room at most 12% rounded up, an available local builder, permission to spend and room in the construction backlog. Another housing renovation or two unfinished active sites can block it. The lowest eligible house is considered first. This tends toward spreading first floors across homes. It does not establish the cause in any particular save.
- [Land value](../src/game/landValue.ts) measures territorial resources and travel features. The floor decisions above do not compare the alternative value of the plot they would save. Do not use a fertile territorial cell as a proxy for urban foot traffic.

## Build sequence for the city itself

1. **Unify floor accounting first.** One completed floor record per level with use, supported area, access, material, family or firm and construction date. The same count drives structure, cost preview, housing, rendering, fire, save/load and demolition. Serialize the existing receipts, resolve duplicates conservatively and retain old occupied beds. Flag legacy overheight homes for reinforcement without surprise collapse on load. Test rebuild then raise, reverse order, cancellation, blocked door, occupied renovation and reload. A paid addition must increase usable capacity exactly once.
2. **Measure the cost of a location.** Aggregate actual trips per street segment over a season, using existing journeys and coarse counters. Compare a new plot, a wing, a floor, a vacant room and doing nothing. Value saved worker time, retained productive land and improved deliveries. Charge construction, access, upkeep, lost frontage, water trips and added expected fire loss in worker-hours over the same horizon. Count a benefit once. Reserve survival labor and respect known terrain. Expose these alternatives to Claude's single planner. No new autonomous controller.
3. **Make a block worth living in.** Start with one mixed-use case, a baker below and a named household above. One footprint, separate inventories and a protected path from street to stair. Keep a working oven during safe additions. Count actual sleeping households and served customers. Test blocked stairs, eviction, inheritance, fire escape, vacancy and reuse. Keep kilns, livestock and heavy industry separate until ventilation, load and nuisance have consequences. A loft holds stock only within load limits.
4. **Let streets and services shape density.** Keep the busiest doorway approaches open. Houses front the worn route, freight uses a yard, wells serve queues and fire crews. Compare well throughput and escape time before adding residents. Fortified land, a quay and a road junction should produce distinct patterns. A flat frontier can rationally stay low. Add covered market stalls, shared courtyards, drains, stairs, alleys and workshops as parts of existing plots before adding more menu entries.
5. **Preserve a history of uses.** Give a plot a persistent identity across conversion, damage and rebuilding. Record founding household, owner changes, makers, notable goods, disputes and losses from real events. Let residents keep using an old street name after a bridge disappears. Keep a named object only when someone made it, inherited it or fought for it. A hall display can show its provenance later. Save sparse changes and reuse facade pieces at distance. Avoid a per-frame interior simulation.

## Acceptance before calling it a city

Run matching seeds with Auto and rivals on a river bottleneck, open plain and island harbor. First record three years with no gifts, forced workers or synthetic wars. Replay one separate checkpoint with a bridge closure or failed harvest. Separate natural and injected outcomes. Compare survival, actual work time, idle workplaces, cargo received, occupied beds by floor, footprint per resident, queue time at water and doors, travel to work, lost yields, repairs and frame time. Check reload during construction and after displacement. Retain one failed world as well as one successful one.

For each investment record the foregone alternative, known reason, resources spent, named beneficiaries, use during the following season and what would have happened without it. A mill that earns its keep in a river town and sits idle in a dry valley is a meaningful difference. Universal construction would be a poor target.

**The 500-year question.** At years 10, 50, 100 and 500, reconstruct one street from the surviving evidence. Who lived here? Why did they build upward? What shifted trade? Which household lost its livelihood, and what remains? A successful history lets the player inspect a place, person, route or object that explains each answer. No 500-year run is claimed here.

## Evidence from this audit

Seven suites ran serially through the game loader on Node 22. **40 of 41 checks passed** across civic-buildings, era-building-upgrades, forces-buildings, modular-building-growth, water-works-buildings, rival-powered-housing and building-growth. Tests include a paid rival floor in a crowded daughter settlement, more actual sleepers with an accessible door, six-storey geometry and a productive river mill. These are controlled scenarios. They do not prove natural uptake.

**Open failure** in [forces-buildings.test.mjs](../scripts/forces-buildings.test.mjs) at the carrierCutter case. The test found a span longer than 14 metres but received no cart exclusion function. It failed before comparing routes. Inspect span kind, load rating, active forces state and the closed-bridge list in [bridges](../src/game/forces/bridges.ts) before attributing the result to pathfinding. This test does not diagnose why a builder was never assigned.

## Register of all 55 building keys

I traced an investment or construction request for 33 keys. Nine have paths in both groups, 13 are tagged R and 11 Auto according to the path reviewed. Of the other 22, 15 have a use without a verified commission path, five need a dedicated decision trace (snare, vineyard, press, aqueduct and canal), one is the settlement centre and one is a historical alias. Group labels are lower bounds on coverage, not proof that another path cannot exist.

Read across for purpose, investment rationale, who can initiate it, consequences, and the campaign observation that would establish value. The last column is a proposed test or design change throughout. Verdict is a design recommendation. Each building links to a code entry point. [Catalogue](../src/game/constants.ts) prices below are base values, excluding dynamic costs, line lengths, free starts, labor, recipes, upgrades and site preparation. W wood, S stone, F food, C copper, I iron. A dash means no listed base materials. A number in parentheses is the minimum catalogue age index. Some sites require additional methods or world rules.

**Both** means a construction path was traced for Auto and rivals. **Auto** means player automation. **R** means rival. **Use** means a downstream role was located but autonomous commissioning remains unverified. **Untraced** marks an investment decision to investigate. No label gives a natural build frequency. **Alias** preserves an old key. The register covers the BUILDINGS catalogue, excluding separately modeled port works, equipment, monuments outside that catalogue and decorative variants.


### Homes, centres and movement

| Building · age · base bill | Verdict | Initiative | Current role and rationale | Proposed change and proof |
|---|---|---|---|---|
| [Town Hall](../src/game/sim.ts) (0) · 20W <br> `townhall` | Keep | Existing centre, founding needs checking | Anchor a settlement and receive local goods. A new hall should shorten journeys to work. | Settle a remote valley only if households can stay there. Count occupied homes and local deliveries after two winters. |
| [Frontier outpost](../src/game/buildingQueries.ts) (0) · 70W <br> `cornerstone` | Clarify | Use | Claim ground and deliver goods before a full town exists. | Make the outpost cheaper to try than a permanent move. Check deliveries actually shorten hauls and claims survive a dispute. |
| [Hut](../src/game/housing.ts) (0) · 40W <br> `hut` | Keep | Both | Early beds without stone, including larger communal versions. Makes sense on open land. | Compare household survival and walking time against a house. Avoid making every hut obsolete on the frontier. |
| [Timber home](../src/game/buildingFabric.ts) (0) · 24W 8S <br> `house` | Repair | Both | Seven base places, paid wings and floors. Valuable where walking or farmland makes sprawl expensive. | Unify height accounting. Compare occupied beds per plot and minutes to work before and after expansion. |
| [Storehouse](../src/game/storageReport.ts) (0) · 60W <br> `warehouse` | Keep | Both | Buffer spoilage and give haulers a destination near production. | Place by harvest or port traffic. Check delivered edible stock and spoilage against the same route without it. |
| [Timber bridge](../src/game/crossings.ts) (0) · 32W 4S <br> `bridge` | Broaden | R rescue or isolated resources, Auto restaff | Connect banks. Even connected banks may have an expensive detour. | Count actual crossings and time saved through winter. Watch a bypassed ferry quarter lose business or recover after a breach. |
| [Fishing Dock](../src/game/rivalDevelopment.ts) (0) · 40W <br> `dock` | Broaden | R coastal investment | Fish and transfer people and cargo. A working waterfront needs a trading partner or productive water. | Compare landed catch and completed voyages. Inspect unloaded inventory and idle days before adding another berth. |
| [Market](../src/game/sim.ts) (3) · 90W 40S <br> `market` | Redesign | R district | The gathering time multiplier is society-wide. A market can also satisfy advancement requirements. Neither proves a busy marketplace. | Price a local grain shortage, attract sellers, settle exchanges here. Observe arrivals, delivered prices and effects of closure. |
| [Stone Cairn](../src/game/influenceWater.ts) (0) · 20W 40S <br> `cairn` | Differentiate | R | Mark a claim with local influence. Overlaps the grove. | Let a named boundary dispute cite the cairn. If its removal never alters a claim, fold it into monuments. |
| [Sacred grove](../src/game/societyCivic.ts) (0) · 36W <br> `grove` | Differentiate | R | Influence and a place for a community tradition. | Give it recurring gatherings and a reason to spare old trees. Compare attendance after migration with the cairn. |
| [Temple](../src/game/societyCivic.ts) (3) · 60W 120S 40F <br> `temple` | Deepen | R district | Civic life, institutional support and age progression. Also carries base population capacity. | Tie relief and public gatherings to named households. Check who receives aid and whether loss displaces residents. |
| [Academy](../src/game/societyCivic.ts) (5) · 140W 160S 80F <br> `university` | Deepen | R advancement | Supports learning institutions and later advancement. A workshop can cover some learning needs. | Let a named apprentice carry a rare technique to another town. Observe whether knowledge survives the master's death. |

### Food, water and animal power

| Building · age · base bill | Verdict | Initiative | Current role and rationale | Proposed change and proof |
|---|---|---|---|---|
| [Farm](../src/game/rivalFarming.ts) (0) · — <br> `farm` | Keep | Both | Convert seasonal work and suitable soil into a predictable harvest. | Compare cultivated area, yield, seed held back and meals eaten. A field count cannot diagnose a shortage. |
| [Cooking hearth](../src/game/rivalFoodProcessing.ts) (0) · 4W 4S <br> `hearth` | Keep | Both | Cook and warm residents with real fuel. A central fallback when specialist capacity fails. | Measure wait from raw catch to eating. Add a kitchen only if the queue persists with water, fuel and staff present. |
| [Threshing floor](../src/game/cerealProcessing.ts) (0) · 6W 2S <br> `threshingFloor` | Check | Use | Separate sheaves before milling. Worthwhile at harvest peaks. | Trace unprocessed sheaves and queues before buying another grinder. Show grain advanced per worker-day. |
| [Grinding stone](../src/game/cerealProcessing.ts) (0) · 2W 6S <br> `grindingStone` | Keep | Both | Speed flour production without a powered site. | Compare flour queues with hearth grinding and a functioning mill. Keep as backup only where downtime matters. |
| [Stone bread oven](../src/game/rivalFoodProcessing.ts) (0) · 8W 8S <br> `oven` | Keep | Both | Batch baking frees the hearth when flour, water and fuel arrive. | Check loaves eaten before spoilage. An empty flour bin calls for upstream work. |
| [Smokehouse](../src/game/autoGrowth.ts) (0) · 12W 6S <br> `smokehouse` | Keep | Auto, R use | Preserve fish and meat with less fuel per batch than a hearth. | Compare winter portions saved per log at a fishing port and inland. Avoid funding one for a grain surplus. |
| [Snare](../src/game/snares.ts) (0) · 3W <br> `snare` | Check | Untraced | Small-game trap usable before organized hunts. | Track edible catch per tending trip against gathering. Retire empty trapping grounds. |
| [Vineyard and olive grove](../src/game/vineyards.ts) (1) · 24W 2S <br> `vineyard` | Deepen | Untraced | Grow regional fruit for wine or oil on suitable ground. | Compare returns against lost grain acreage through a poor harvest. Record which region exported each vintage. |
| [Wine and oil press](../src/game/vineyards.ts) (1) · 30W 8S <br> `press` | Conditional | Untraced | Increase jars per fruit batch. Needs steady throughput. | Compare extra jars actually used or sold with construction and carrying costs. Share a press among neighboring growers. |
| [Animal pen](../src/game/autoWool.ts) (0) · 18W <br> `pen` | Keep | Auto wool | Keeps a herd for breeding and animal products. Feed, shelter and handlers are ongoing costs. | Compare viable offspring and winter losses with fodder consumed. Locate pens beside pasture and away from wells. |
| [Stables](../src/game/husbandry.ts) (1) · 40W 12S <br> `stables` | Broaden | Use | Train draft or pack animals for useful labor. | Compare carried loads and field work saved against feed and training. Follow a named team on its first freight run. |
| [Well](../src/game/waterWorksBuildings.ts) (0) · 8W 6S <br> `well` | Keep | R district | Draw water near homes when a bank is distant, crowded or inaccessible. | Count liters actually drunk per trip. Check queuing, quality and blocked paths before sinking another shaft. |
| [Cistern](../src/game/cisterns.ts) (0) · 6W 24S <br> `cistern` | Conditional | Use | Store water close to consumers and firefighting crews. | Compare dry days covered and response time with a reachable well. Show refill rate alongside capacity. |
| [Great cistern](../src/game/cisterns.ts) (1) · 10W 72S <br> `greatCistern` | Differentiate | Use | Larger reserve for a dense district. Offers little if inflow is already inadequate. | Compare one large tank to distributed small tanks under siege. Prefer a capacity upgrade if location never matters. |
| [Watermill](../src/game/rivalFoodProcessing.ts) (2) · 40W 16S <br> `watermill` | Keep | Both | Use current for flour throughput where a suitable bank exists. | Compare usable output over low water with a hand mill, including grain transport and downtime. |
| [Windmill](../src/game/millPower.ts) (4) · 36W 8S <br> `windmill` | Keep | R | Mill at an exposed windy site away from rivers. | Compare reliable flour delivered after uphill haul with river output. Protect the windward approach when the town grows. |
| [Aqueduct](../src/game/waterLineWorks.ts) (0) · 12W 48S <br> `aqueduct` | Broaden | Untraced | A commissioned downhill water line can serve a dense lower town. | Trace delivered liters and freed carrier time against wells. Break a section and measure which streets lose supply. |
| [Canal](../src/game/waterLineWorks.ts) (0) · 8W 4S <br> `canal` | Broaden | Untraced | Commission a channel between waters. A plausible shortcut needs a real route. | Require a loaded boat to use the route and save enough trips to repay excavation. Check if a transshipment town develops. |

### Materials, trades and workshops

| Building · age · base bill | Verdict | Initiative | Current role and rationale | Proposed change and proof |
|---|---|---|---|---|
| [Lumber Camp](../src/game/sim.ts) (0) · 16W <br> `lumber` | Keep | R | Shorten cutting work around a timber stand. | Count logs delivered per worker-hour including the return. Allow relocation as the forest recedes. |
| [Quarry](../src/game/sim.ts) (0) · 18W <br> `quarry` | Keep | R | Concentrate stone extraction near workable deposits. | Compare dressed building supply or usable stone delivered with loose collection. Look for a surviving quarry road after depletion. |
| [Crafting shelter](../src/game/autoFlint.ts) (0) · 18W 2S <br> `workshop` | Keep | Auto flint, R advancement | Extra benches and faster craft work once hall queues grow. | Route orders to busy specialists. Check completed tools and fewer broken-tool delays per season. |
| [Pottery shelter](../src/game/pottery.ts) (0) · 8W 2S <br> `potter` | Broaden | Use | Shape ware under cover and free hearth time. | Use water trips and broken vessel demand to size the shop. Track vessels that actually reach households. |
| [Pottery kiln](../src/game/autoBronze.ts) (0) · 8W 8S <br> `kiln` | Keep | Auto bronze | Fire dried ware efficiently and support the metal chain. | Batch work when fuel is scarce. Check fired ware and metal orders separately before commissioning another kiln. |
| [Forge](../src/game/autoBronze.ts) (1) · 70W 60S 10C <br> `forge` | Broaden | Auto bronze, R advancement | Turn metal into tools or weapons. Depends on metal supply and actual demand. | Follow an improved axe from ore to extra timber. Compare time saved before breakage against mining and fuel labor. |
| [Butcher and skin yard](../src/game/autoClothing.ts) (0) · 6W 2S <br> `butcher` | Clarify | Auto curing | Clean hides and extract tannin. Its name suggests a food job the curing chain alone cannot explain. | Expose hide preparation on the order. Fund a dedicated site only once carcass throughput justifies it. |
| [Food and skin drying rack](../src/game/autoClothing.ts) (0) · 4W <br> `dryrack` | Keep | Auto curing | Dry skins or preserve food without tying up a smoker. | Show what occupies each slot. Compare weather losses and waiting time when hides compete with fish. |
| [Tanning yard](../src/game/autoClothing.ts) (0) · 8W 2S <br> `tanner` | Conditional | Auto curing | Convert cleaned hides and tannin into leather with water and labor. | Place near hide supply and a usable water route. Count actual leather goods worn or traded. |
| [Clothing shelter](../src/game/autoGrowth.ts) (0) · 8W <br> `tailor` | Keep | Auto | Make clothing, yarn, woven goods and cordage from alternative inputs. | Queue a finished winter outfit and expose the limiting input. Measure warm households before winter. |
| [Clothing shelter](../src/game/workplaceTypes.ts) (0) · 8W 2S <br> `fibreWorkshop` | Alias | Redirect | Legacy clothing workplace resolves to tailor for new blueprints. | Keep old saves working. Never offer a second identical investment. Test a loaded old shop against the same order. |

### Defence and control

| Building · age · base bill | Verdict | Initiative | Current role and rationale | Proposed change and proof |
|---|---|---|---|---|
| [Palisade](../src/game/autoDefence.ts) (0) · 6W <br> `palisade` | Keep | Auto practice | Close a vulnerable approach cheaply and practice construction. | Test an attack from both sides. Count breaches and extra walking imposed on residents. Practice alone is a poor siting reason. |
| [Timber gate](../src/game/sim.ts) (0) · 12W <br> `gate` | Broaden | Use | Control passage through a barrier while keeping freight moving. | Locate where a working street meets a wall. Confirm traders pass in peace and attackers are delayed at war. |
| [Stone wall](../src/game/linearConstruction.ts) (2) · 12S <br> `stonewall` | Conditional | Use | Stronger permanent enclosure where a timber breach is costly. | Compare time gained against stone diverted from housing. Observe repair after siege and growth beyond the old wall. |
| [Defensive trench](../src/game/linearConstruction.ts) (0) · — <br> `trench` | Conditional | Use | Slow a land approach with little material cost. Also slows friendly traffic. | Compare defensive delay and civilian detours on a real approach. Leave an access lane. |
| [Flooded moat](../src/game/linearConstruction.ts) (4) · 4W 4S <br> `moat` | Conditional | Use | Water-dependent, stronger movement delay around valuable sites. | Compare delay to a dry trench after accounting for a gate crossing and alternate routes. |
| [Barracks](../src/game/sim.ts) (0) · 40W <br> `barracks` | Keep | Both | Provide drill, equipping and emergency shelter. The rival check needs over 600 seconds of reserves, stage 2 or higher, 40 wood and investment approval. Auto checks eight adults, threat or invasion timing and roof feasibility. | Compare trained defenders arriving, sheltered dependents and harvest labor lost. Look for a surviving veteran cohort. |
| [Watchtower](../src/game/autoDefence.ts) (1) · 60W 50S <br> `watchtower` | Keep | Auto | Cover approach lanes and fire at enemies in range. | Count warning time and shots before contact. Avoid overlapping empty sectors. Check night and flank approaches. |
| [Keep](../src/game/commanders.ts) (4) · 80W 160S 12I <br> `keep` | Differentiate | Use | Stronghold, extra capacity and command infrastructure. A barracks can also support command. | Make a captured gate and a held keep lead to different siege outcomes. Track evacuation and negotiated surrender. |

### Later industries

| Building · age · base bill | Verdict | Initiative | Current role and rationale | Proposed change and proof |
|---|---|---|---|---|
| [Ironworks](../src/game/ladder/industry.ts) (5) · 160W 180S 60F <br> `ironworks` | Conditional | R advancement | In coal worlds, turn ore and coke into pig iron. Can gate later advancement. | Follow a batch into equipment and compare usable metal per worker with earlier production. |
| [Brickworks](../src/game/ladder/industry.ts) (5) · 120W 120S 40F <br> `brickworks` | Conditional | Use | Fire clay and coal into bricks where the industrial chain applies. | Tie deliveries to a named masonry project. Verify consumption and construction savings before adding capacity. |
| [Colliery](../src/game/ladder/industry.ts) (6) · 150W 140S 50F <br> `colliery` | Conditional | Use | Work a coal seam using pumped extraction. | Measure net coal after pump fuel and transport. A distant mine should support a freight settlement only if deliveries pay. |
| [Power Station](../src/game/ladder/power.ts) (6) · 140W 170S 60F <br> `powerStation` | Conditional | R advancement | Supply a working electric network from a prime mover. | Measure hours supplied at actual loads. Observe which streets go dark when fuel or water fails. |
| [Machine Shop](../src/game/ladder/electric.ts) (7) · 130W 140S 50F <br> `machineShop` | Conditional | Use | Powered fabrication of lamps and telegraph equipment. | Follow installed devices back to parts and power. Expand only when downstream installations wait for equipment. |
| [Telegraph Office](../src/game/ladder/electric.ts) (7) · 90W 70S 40F <br> `telegraphOffice` | Check | Use | Use a wired set for communication in electric worlds. | Compare receipt and response time over a long route, then sever the wire. If orders remain instantaneous, identify which messages actually benefit. |
