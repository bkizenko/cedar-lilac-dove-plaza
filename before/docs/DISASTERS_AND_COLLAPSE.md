# When the grain boat stops coming

Campaign design and engineering notes • 21 December 2026 • source audit at `1b4cb7d`

**Status** — Design only. No playthrough or test claimed. Start after [The last grain boat](CAMPAIGN-PLAYTEST.md) has a functioning delivery, a real alternative route and measurable hunger. Carry [political commitments](POLITICS_AND_DYNASTIES.md) into the same fixture. Do not turn on every shock simultaneously during development.

## The moment to prove first

Winter is coming. The dry harbor has enough grain for two more crossings. A fever has left the fish sheds short of hands. A family has taken its boat to the outer landing. Your harbor steward wants two of the remaining dockhands for care work. Put a marker at the unfinished shipment. The player should be able to count the stopped workplaces and see which crew is missing.

| Decision | What actually happens | Next decision it creates |
| --- | --- | --- |
| Lend the dockhands | Two eligible people leave after handing over cargo. Neighbors carry food and water to the sick. The ship has to wait. | Negotiate a smaller shipment, postpone the timber order or breach the escort contract. |
| Divert to the outer landing | The captain needs a reachable alternate berth. A smaller party physically hauls supplies along a longer path. | Repair that road or pay for use of the upland family's carts. |
| Keep the main quay open | Workers stay on cargo duty. Unfilled care shifts and depleted stores persist. | Ask an ally to send actual provisions or accept a slower recovery. |
| Break the contract and feed the town | Only unshipped stock still under your control can be redirected. The creditor learns of a default through a returning ship or messenger. | Repay in spring, lose a voting partner or accept a garrison in return for relief. |

The numbers above describe a fixture. In a normal game show the real available workers, reserve horizon, travel estimate and deadline. An inaccessible alternate landing is disabled with a reason and a route preview. A quiet interval after the emergency should let the player rebuild, assess losses and change plans.

## Audit before editing

All module names refer to `src/game/` unless indicated. Read current sources before applying these observations to later revisions.

| Existing system | Failure to prevent |
| --- | --- |
| `sim.ts` calls both `tickCalamity` and `tickIllness`. The former can pick the first one to three living nonleaders and cut their health with a random fever. `healthRisk.ts` separately makes a seeded team check using site, livestock, housing and water. `pantry.ts` can sicken someone on emergency rations. | Replacing only the banner leaves overlapping effects. Keep the pregnancy clock updated by `tickIllness` if its illness logic moves. Route future illness causes through one shared resolver. |
| `healthRisk.ts` samples a first hall or camp and society totals. `waterQuality.ts` values covered sources. `injuries.ts` already excludes sick healers and gates some recovery. | A distant well must not protect an isolated village. Avoid charging two healers for a resident with both a wound and fever. Audit access and the actual source of collected water. |
| `villageWorkload.ts` explicitly records illness without inventing lost work. `src/ui/idleWhy.ts` can say a worker is resting. `sim.ts` recovery checks food and excludes several journey roles. | A tooltip cannot remove a shift. Make actual work, estimates and descriptions consume the same availability rule. A passenger away from home needs a recovery path. |
| `yearClimate.ts` changes annual temperature. `riverCurrents.ts` samples direction and speed along channels. `waterLineWorks.ts` and `canalBreach.ts` stage physical digs. `irrigation.ts` sets `IRRIGATION_PLAYER_RELEASE_READY` false. | These pieces do not establish a conserved river budget. Keep the experimental ditch UI closed until real digging, water access and geometry are validated. See [irrigation research](IRRIGATION_RESEARCH.md). |
| `refugees.ts` moves actual families from hungry known peaceful neighbors toward the player. `rulersRuntime.ts` invokes it during dynastic reviews. `sim.ts` checks for loss when no hall or people remain outside founding. | Generalize recipient choice. Prevent a society from sending the same family on two journeys. Preserve a viable displaced group before final defeat is decided. |

## H1 • Make care consume time

Use fictional conditions and abstract social effects. The game needs recognizable shortages and understandable choices. Medical predictions, named pathogens and real transmission models are outside scope.

1. Add a versioned optional settlement incident record keyed by stable society and hall identity, with a camp fallback. Keep episode ID, phase, observed cause, time, committed care jobs, unresolved needs and prior report ID. Derive the headcount from actual people. Use the existing `sickUntil` field for an individual while adding one validated role for absence or caregiving. Keep older saves playable without back-paying illness costs.
2. Replace the random fever outcome. Route local illness and emergency-ration events to a single incident owner. Escalate only if aggregate strain persists, drawing on known arrivals, unmet care, shelter and real collection routes. A reported illness elsewhere gives the harbor a reason to prepare for an arriving vessel. News alone cannot damage a destination. Origins, religion and ethnicity never enter the health calculation.
3. Resolve transitions on scheduled settlement reviews and real arrivals. Use seeded event IDs and simulation time. Save pending transitions and the last review so reload cannot replay a shock. Display uncertainty and the strongest observed cause. A lone illness should not create a guaranteed disaster. Let relief prevent escalation.
4. Provide a common serviceability check used by worker selection, production, the workload forecast, stewards and combat availability. Finish or safely suspend handoffs. A person at sea, in custody, carrying paid material or in a caravan remains with that commitment until an actual transfer. A caregiver consumes a real shift. Use existing inventory withdrawal and delivery for care. Recheck capability and path on arrival. A camp, army or occupied hall follows the same rule.
5. Split impaired work, absence, recovery and death. Food, shelter, clean water service and care change the outcome. Start with reversible absence and prove it works. Gate permanent losses on a warned severe phase. Apply a death exactly once through the normal casualty and inheritance paths. Court members have separate identities in `dynasty.ts`. Pass court strain into the existing succession review only once per episode. Never kill a ruler by guessing which physical leader represents them.
6. In the current Needs or Halls view show **two shifts missing**, the jobs they interrupted, and **Assign care** or **Seek supplies**. A steward protects drinking water and minimum food service before offering workers, prefers a reachable relief source and asks before disrupting an explicit order. Rivals act on the same local facts. A manual capital stays manual.

**First test.** On an untouched copy of a populated save, place a paid order and reserve a delivery. Trigger one synthetic absence in the test harness only. Compare actual output, UI estimates, custody, carrier, care shifts and recovery with a no-absence run. Reload during handover. Verify a full shift cannot also work the field. Test a sick worker on an expedition and an unaffected second town. Confirm an empty hall cannot request labor. Re-run health risk, water quality, injuries, production, travel and save tests.

## W1 • Share a river before fighting over it

A dry spell shrinks a downstream field's available water. A new upstream channel is nearly complete. Selecting the gate previews the next irrigation turn, the downstream shortfall and the village that holds the next right. Offer a shorter turn, a shared repair crew, grain in exchange for a release or arbitration. Once the player agrees, a worker must reach and operate the gate. A signed agreement cannot change water by itself.

- Derive a directed graph from connected water bodies, established channels and commissioned works. Use one catchment ID per connected supply. Cache geometry by terrain and construction revisions. Compute a seasonal supply budget at a coarse interval. Never infer fresh inflow from a repeated query of a visible surface.
- Store volume, scheduled releases, effective withdrawals, return flows, losses, gate state and maintenance work per reach. Process upstream to downstream, breaking storage cycles at the next interval. Every upstream outflow enters the next reach once. Domestic withdrawals use the same budget as agriculture. Count returned water after its delay. Keep the accounting unit consistent.
- At each interval prove that opening storage plus inflows equals closing storage plus releases, consumptive withdrawals, queued returns leaving the reach and losses. A positive residual blocks acceptance. Never make more water by reloading, demolishing a channel, changing owners or re-routing a loop.
- Attach water obligations to the public agreement ledger. Store the diversion point, covered uses, season window, minimum downstream share, scarcity rule, maintenance shares and witnesses. A shortfall caused by a dry source and a witnessed illegal diversion have different remedies. A downstream ruler can contest a measured loss without learning the complete enemy inventory.
- For the first playable cut, irrigated furrows visibly recede and actual harvest forecasts change. Use the same water allocation in field growth and livestock or household collection. Do not alter the full river mesh until depth, currents, boat clearance, fishing and navigation invalidate together. Expose a separate visual test for that later work.
- Run one two-village watershed with reversed ownership, one branch, a broken gate, blocked crew, storage loop, drought, wet season, captured intake and no upstream village. Confirm that honoring the agreement has a cost and can avoid a conflict. Include an AI-only dispute with no player knowledge until news arrives.

## C1 • A region can fail in pieces

Use the upland, river and port settlements from the coast fixture. Record a cause and supporting event IDs for each transition. The examples below are possible links. Each needs its own trigger and a way out.

| Pressure | Visible effect | Recovery or counterplay |
| --- | --- | --- |
| Repeated dry seasons | A river strip lies fallow. Grain bids rise. Carts leave partially loaded. | Repair intakes, switch crops, draw local reserves or seek a second known supplier. |
| Flood or storm | A low landing closes. A crew waits in sheltered water. | A second landing, an inland route or a paid rebuilding party restores service. |
| Forest depletion and overgrazing | Woodcutters travel farther, feed runs low and hull repairs wait. | Rest pasture, protect regrowth or import timber. Verify changed travel and yield. |
| Earthquake or volcanic disruption, later | A geographically plausible cluster of damaged workshops or closed roads, with recoverable materials. | Rescue, clear debris and choose whether to rebuild here. Limit effects to modeled exposure. Avoid universal advance predictions. |
| Missed deliveries and arrears | A fleet short of provisions stays ashore. A patron loses protection contracts. | Renegotiate, pool escorts or shift the league seat. Require a real payroll system before using wages as a cause. |
| Displacement | Families leave with their actual possessions. A neighboring hall runs out of beds. | Offer farmland, admit skilled families, negotiate onward passage or return when safe. |
| Loss of security | Armed bands choose a poorly protected profitable route. An alliance may break. | Patrol, escort, share a landing or negotiate. A displaced family never automatically becomes a raider. |
| Administrative collapse | A provincial levy no longer arrives. An autonomous hall chooses a new patron. | Grant a charter, honor a local leader, reconstitute a smaller league or relocate. |

Start with two links and verify each independently. A reduced harvest can be absorbed by reserves. If grain never shipped, evidence can justify a default. A default cannot spawn a hostile fleet. A raiding coalition requires existing people, boats, provisions, observed opportunity and an attainable objective. A society can prosper while a neighbor collapses. Preserve ruins, surviving workshops and remembered claims through ownership changes.

**Recovery is the reward.** Let the household that learned shipbuilding sail away, work for another port and return a generation later as the only possible repair crew. Use `refugees.ts`, `nomadicCamp.ts`, `inheritedKnowledge.ts`, `societyBreakaway.ts` and existing settlement handovers. Preserve people, their skills and material custody. Check existing recipe proofs before declaring a technique lost. Offer continuation only through a living, reachable group with a valid political relationship. Never conjure replacement citizens or copy a treasury. If no eligible successor exists, retain the existing loss and chronicle.

## G1 • When several regions face the same crisis

**Proposed later campaign layer.** First prove local consequences in H1, W1 and C1 above. Reuse those outcomes when several linked regions are affected. A world crisis is a description of real events. Its declaration causes no extra deaths, damage or shortages. The following thresholds are starting values for test fixtures, not historical frequencies or predictions. A region here means an inhabited geographic basin or coast fixed for the episode. Players cannot change a crisis by redrawing administrative borders.

### Common rules for every society

- Derive a world episode from verified local incident IDs and the links between them. Keep an optional versioned record of kind, phase, first and last review, affected regions, contributing incidents, commitments, settled receipts and recovery streak. Each observer separately knows only what its own people, allies and messengers reported. An unseen theater cannot appear in a camera jump.
- Use the live seasonal calendar for slow reviews and dated event arrivals for urgent choices. Consolidate late reports without processing the same loss twice. When evidence first reaches the court, keep the selected speed, let the theme fall quiet and offer one illustrated situation card with **View affected places**, **Call council** and the next deadline. No event may force a historical choice just because time advanced. Routine repairs belong to authorized stewards. Escalation, capitulation and mass relocation require explicit authority.
- Give AI governments the same alternatives. Compare remaining food service, displaced households, obligations, livelihood loss, local support and delay using known estimates. Offer a truce, mediation or aid when it preserves more of their goals. Keep a neutral party's ability to refuse. The chronicle records the chosen reason and visible outcome, including crises averted.
- Review only changed regions and due commitments. Quiet regions hold conserved stocks, available shifts, named exceptions and queued journeys under a single simulation owner. Restore detailed state at a disputed gate, court, arrival or battle before resolving it. Use the food and cargo evidence in `simulationEvents.ts` carefully. One delivery may also be a food receipt. The bounded recent log cannot be the durable source of agreements. Add stable event references where absent.
- Track two milestones separately. A ceasefire or falling need can end an emergency. Restored homes, working routes and returning services determine recovery. Do not replenish losses when the incident closes. Parallel crises share workers, vehicles, water and warehouses. If a second disaster closes a damaged quay, retain both causes and count the closure once.

### Five distinct campaign tests

#### World war • The neutral harbor

Two opposed coalitions must each field at least two independently governed combatants. Confirm active commitments in two separated theaters across two reviews, including one observed interregional deployment or supply voyage. Until then classify the fighting as local. Start from `alliances.ts`, `rivalWarGoals.ts` and the escort contracts in P1. Require a known partner and an actual decision to honor a call. A chain of friendly relationships is insufficient.

A neutral harbor has one available berth. An ally asks for it while a rival requests safe passage for displaced households. Grant one, schedule alternating windows under inspection or host a conference. Show fishing boats tied up, missing workshop hands and a convoy waiting at the harbor mouth. A rival can withdraw from an alliance if protection fails. End the war only after fighting and active hostilities stop across the participating theaters. Demobilize people, return leased vessels and negotiate unpaid claims individually. Replay with the same opening dispute but a successful conference. Confirm no distant army appears solely because a pact was signed.

#### Pandemic • The last working ferry

Require overlapping H1 emergencies in three connected regions across at least two societies, with two consecutive reviews showing unmet care or broken essential services. Keep illness abstract and fictional. These are administrative strain thresholds. Modeling real pathogens is outside the game design.

A ferry can bring replacement care workers or collect food before the crossing closes. The neighboring council may loan staff against a later harvest obligation. Show occupied rest houses, waiting passengers and quieter docks. Institutions can coordinate reciprocal aid and reopen services in stages. End the shared emergency after two reviews with core coverage restored and no new qualifying region. Continue unresolved local care. Compare a coordinated response, isolated decisions and a disconnected unaffected region. Assert that sending personnel reduces availability at home and that a global label never applies a second health penalty.

#### Nuclear war • The unanswered message

Reserve this branch for a later era with explicit strategic institutions, communications, civilian continuity plans and tested diplomatic safeguards. The current electrical progression alone never qualifies. Model only a political crisis, an abstract decision and humanitarian consequences. Exclude technical weapon mechanics, targeting, delivery or real-world damage calculations.

Two recognized strategic powers in an active war and a failed mediation round open a summit. The player can seek mutual restraint, accept third-party verification, negotiate withdrawal or continue talks while preparing civil relief. Require a fresh, explicit sovereign decision by an empowered actor for any escalation to nuclear war. Silence, missing communications, AI delegation, an expired timer or a broken save must never authorize it. Rival sovereigns must independently evaluate restraint, survival and diplomacy. No automatic retaliation.

If escalation occurs, resolve a single authored regional disruption once. The map falls quiet. Rail arrivals stop, lights dim where service fails and surviving communities request refuge. Use actual power availability from `ladder/power.ts` when restoring service. The player chooses between repairing the clinic district, receiving displaced families and reopening a food route. Aid agreements, succession and reconstruction can outlive the original powers. Verify that historical early starts cannot activate this without later qualifying institutions, an unanswered summit remains peaceful at the strategic level, reload cannot repeat the loss, and rivals honor a verified stand-down.

#### Environmental collapse • The river remembers

Require three consecutive seasonal reviews in two linked basins with persistent measured depletion and a real shortfall in food, water or timber service. A single dry summer cannot qualify. Connect paid withdrawals in W1 to `farmDepth.ts`, fallow decisions and actual tree harvests. `forestEcology.ts` supplies placement and appearance guidance. Its visible saplings do not create harvestable wood.

Two cities can ration withdrawals, rest shared land, fund restoration through a timber levy or relocate industry to a willing partner. Show abandoned terraces, longer timber hauls and fields returning one strip at a time. Let upstream and downstream interests disagree over who should bear costs. Require two growing seasons of stable resource budgets and successful local supply before declaring recovery. Test a profitable export boom with and without rotating harvests. Ensure imports can save households without falsely repairing local soil.

#### Optional speculative campaign • The silent towns

Zombies belong only to a separately selected speculative world premise or an explicitly forked copy of a campaign. Historical worlds and all legacy saves default to no supernatural branch. No automatic era change, chance roll or ordinary pandemic can unlock it. Store the premise immutably in the new world's metadata. Never alter the parent save. If this branch is unavailable, preserve the copy and explain the incompatibility.

An authored fictional disturbance begins beyond a silent frontier town. A second lost settlement and a severed refuge route elevate it to a regional emergency. Use bounded fictional crowd groups with stable IDs and map positions. No disease model or real population conversion formula is needed. Bring survivors home by ferry, divert scarce carpenters to gates or offer a rival joint access to a defended valley. AI rulers may accept a temporary truce, open a corridor or consolidate a smaller territory. Missing lights, abandoned carts and an interrupted town bell carry the warning. Recovery requires a viable refuge and two consecutive supply journeys through reopened ground. Test with historical mode, a copied speculative world and a reload during evacuation. Historical simulations must retain identical outcomes and consume no speculative random draws.

### Evidence required before a world-scale release

Use the original three settlements as one region and add distant, independently provisioned basins. Run each eligible scenario with one threshold missing, exactly at threshold, one successful diplomatic intervention and one failure followed by recovery. Repeat without the player as a participant. Save immediately before and after escalation, then compare receipts, casualties, political commitments and incident milestones. Match detailed and summarized runs at every authority handoff. Record frame times and peak memory against the same map with no active episode. Reject a crisis that changes only a multiplier or a notification, has no plausible off-ramp or discloses unobserved rulers and locations.

## Feedback, performance and acceptance

Give one action-bearing urgent report per incident and location. A ferry bell falls silent, quay traffic thins and a worker walks to a sick household. Reserve an illustrated chronicle page and a restrained return of the settlement theme for evacuation, refounding or a consequential succession. Never play a funeral cue twice after loading. Use the existing Hearth dock, mute controls, keyboard focus, camera jumps and reduced-motion behavior. At 1280×720 verify the alert cannot cover a material cost or decision timer. Use observed facts and dates. A crisis report must not reveal an unseen enemy.

Batch quiet settlements. Queue only work due at the next review. Maintain one authority across loaded and summarized towns. Rehydrate before a contested transfer, occupancy change or casualty. Simulate no absent worker twice. Record worst review duration, counts of deferred events, worker reservations, memory and frame times against the same world without the feature.

Run a fixed seed four ways. Use one exposed harbor, a second supplier, a reserve policy and an untouched control. Hold the test shock constant. Compare delivered food, missed promises, migration, recoverable work, loss of control and time until first functioning route. Repeat with AI-only neighbors and one save during evacuation. Interview a tester with alerts hidden. Ask where the shortage began, what was sacrificed and what they would build next. A perfect predictor or a single forced response both fail the design.

## Historical evidence and its limits

- [Cornell's report on the central Anatolian tree-ring study](https://news.cornell.edu/stories/2023/02/rare-drought-coincided-hittite-empire-collapse) identifies severe dry years around 1198–1196 BCE. [Nakassis's review of Cline](https://sites.utexas.edu/scripts/wp-content/uploads/sites/3428/2017/05/nakassis_2016_mouseion.pdf#page=3) discusses competing and interacting explanations for the wider Late Bronze Age disruptions. A local coincidence cannot establish why every polity changed or identify a single cause of the Sea Peoples' movements.
- [Jedwab, Johnson and Koyama on the economic impact of the Black Death](https://www2.gwu.edu/~iiep/assets/docs/papers/2020WP/JedwabIIEP2020-14.pdf) motivates labor bargaining and institutional consequences. [Pandemics and Cities](https://cmepr.gmu.edu/wp-content/uploads/2022/02/BBB_Combined_Revision_1_FINAL.pdf) finds uneven urban recovery associated with trade access and geography. Model the value of surviving connections. Avoid a universal wage increase or a fixed recovery timer.
- [University of New Mexico report on Valencian irrigation associations](https://crsinfo.unm.edu/crs-reports/reports/acequias---jose-rivera---2022.pdf#page=3) describes canal users sharing scarcity and resolving disputes. Rotation, inspection and collective maintenance are design inspirations. Avoid projecting one institution onto all societies.
