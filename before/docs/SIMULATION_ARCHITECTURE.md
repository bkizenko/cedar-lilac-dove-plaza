# From eight people to a league of cities

**Scope** · Architecture, AI and autonomy, time and scale. Source audit on 21 December 2026 at `1b4cb7d` (game `9a874e3`). Paths below are relative to `src/game` unless specified. The standing-order capacity fix below is implemented and unit tested. Other proposals are a plan. No new population capacity or measured performance gain is claimed. For the first playable experiment see [The last grain boat](CAMPAIGN-PLAYTEST.md).

**First decision worth building.** A town has food for one day. The capital has a month's grain across a broken bridge. Does the steward stop exports, hire a boat, or ask the ruler to release emergency timber? Let the player see the stopped cart, inspect the food actually accessible at home, choose one remedy, and watch delivery change the town's forecast. Revisit the town weeks later and account for every sack. Turning the camera away must never feed it.

## Source audit and seams

| Responsibility | Implemented behavior | Next engineering decision |
|---|---|---|
| Authority | `engine.ts` runs `Game.step` on the main path. When a `SimulationWorkerHost` owns the world it advances there, publishes a projection and receives read queries and commands. During transfer the engine stops main steps. `productionDeliveryAvailable` explicitly excludes a worker host. | Keep the main path for production until action parity is proven. Test commands against both owners. A projection cannot book cargo or spend stock. |
| Commands | `engineDispatch.ts`, `engineReadModels.ts`, `simulationWorkerRuntime.ts` use session epochs, request IDs, revisions and command sequences. Worker advance, presentation and checkpoint requests require a matching sequence. | Add matching query and command variants for every new intervention. An action carries the observed incident revision. If stale, return the new state without spending. |
| Time and order | `frameSimulation.ts` bounds frame work. `sim.ts` advances time, rulers, governance, skills and extension ticks before production. `realm/index.ts` runs autopilot, standing orders and then steward reviews. `settlements/incentives.ts` separately reviews claims, volunteers and local work. | Capture and test ordering. A due decision may precede this step's finished delivery. Define precisely when an arrival satisfies it and check once at the authoritative boundary. |
| Delegation | `realm/policy.ts` prefers governors and limits appointed stewards by government. `realm/autopilot.ts` provisions default orders once. `engineDispatch.ts` can fill town posts when government changes. `realm/steward.ts` reviews at most one policy per step. `realm/intents.ts` caps intents at eight and checks protected workers. | Keep manual capital start, independent local work, individual pauses, and paid tasks. Automatic delivery proposals require a separate check against actual exportable stock and a route. |
| Local exceptions | `settlements/localWork.ts` can initiate a chartered town's huts, warehouse and farm and assign builders. Its site logic reads team wood. `realm/orders.ts` scopes threat and idle workers geographically, but `stockOf` and `foodSeasons` use team 0. `settlement.ts` computes reserve seconds from team nourishment and demand. | A rich capital can mask an isolated shortage. Scope both forecasts and execution. Never report local famine when the simulation still lets the town consume a remote meal instantly. |
| Rival reasoning | `societyRuntime.ts` and `societyDecisions.ts` score goals and gate plans. A local player policy currently uses team 0. `tradeIntel.ts` and `tradeIntelHome.ts` carry observed commercial knowledge. | Extract a team-parameterized supply query and ranking function. Human and rival decision makers see only their own and reported information. Keep politics, competence, ties and risk appetite in scoring. |
| Abstraction | `realm/schema.ts` defines `VillageLedger`, including population bands, named individuals, stock, skills and sight. `settlements/runtime.ts` can substitute its counts into allegiance. `scripts/settlements-ledger-village.test.mjs` compares this with live allegiance within two points. | No complete economy handover here. The sanitizer checks version, hall and team only for a ledger. Build strict validation, reversible transitions and ownership tests before using it to execute production. |
| Rendering | `src/scene/world.ts` filters residents before allocating visible rig slots. `detailLevel.ts` limits Standard near rigs to 140. The simulation still advances people. | Check edges, decks, cliffs, selection and shadows. Reuse spatial sectors for candidate lists only after profiling. A model hidden by fog still consumes provisions. |

## Clock policy

Current saves carry several concepts of time. Preserve each one's existing conversion on load.

| Clock | Actual conversion | Consequence |
|---|---|---|
| Frame | At most three quanta of 1/30 second, 10 ms soft budget checked between steps, carry at most one quantum. | Heavy frames slow wall progress. Never compensate by awarding unearned harvesting or dropping a political event. |
| World | 1×, 2×, 4×, 8×. Night multiplies by 1.6. The resulting step is capped at 0.34 seconds, or 0.5 at 8×. | World step size varies with speed. Compare states by simulated timestamp and commands. Do not promise bit-identical outcomes across speeds. |
| Sun and crop | `calendarPacing.ts`, `daylight.ts` and `sim.ts` use 56.25 simulation seconds per day, paced sunlight and seasonal sunrise. Classic year 1,800 seconds, season 450. Long, Extended and Grand years 3,600, 7,200 and 14,400. | `settlement.ts` scales the default crop maturation to 45% of a year and adjusts yields. At Classic that is 810 seconds. Reuse these functions for forecasts. |
| People | Life and skill year 1,800 seconds. `rulersRuntime.ts` advances a dynastic year per 90 seconds, up to 32 in one catch-up call. A ruler change slows fast play. | Nine dynastic years pass during one Classic crop cycle. Twenty pass per resident year. A court member and a walking person cannot safely be joined by matching their ages. |

**Player control of time.** The selected speed and pause state persist through succession, alarms and timed decisions. Only explicit controls change the selected speed. The frame budget still limits how much the simulation can process in one frame. The 600-second report merge window and three banners per season remain in effect. Keep choices available in the journal while their deadlines are open. Future improvements should display days or seasons remaining, with optional wall time estimated from measured throughput.

**New-campaign experiment.** Try one common 1,800-second life year for courts and residents in a disposable Classic campaign. At 4× before night pacing and frame slowdown, 24 years take three hours of play. Compare that with a 900-second shared life year, retaining identical world work, food and movement. Measure time to first adult heir, caretaking burden, wars per reign and whether a player remembers three rulers. Choose after play. Shortening all work timers to get more history invalidates route and seasonal balance. The 900-second variant requires explicit conversion of age, education, fertility, growth, mortality, eligibility, regencies and training thresholds. Report year length separately from life pacing on non-Classic worlds.

Gate this behind an internal fixture first. A future optional serialized clock version stores a world origin, life-year duration and court epoch. Missing version means preserve legacy conversions. Never reinterpret an old court by dividing elapsed world time by a new constant. Audit all uses of `RULERS_YEAR_SECONDS`, `LIFE_YEAR_SECONDS`, `ageT`, year-stamped treaties, grave dates, grudges and orphan care before release. Keep the same IDs for represented individuals. A later “run until something needs me” action should reuse the existing speed control, simulate every consequence, stop on deadline, manual input, hidden tab or owner change, and never advance offline.

## First experiment in local provisioning

1. **Read-only trace.** Add `realm/supplyView.ts` with an explicit team, hall and observation time. Trace ready nourishment, reserved stock, known transport capacity, documented arrivals and active consumers. Start in an isolated fixture. Show “shared stores” wherever location is unknown. Do not divide food by population and treat the shares as deliveries.
2. **Separate ownership from location.** `pantry.ts` treats tribe food as a total refined by food lots. Inspect `readyNourishment` for team-specific edibility. `communityCaches.ts` and `storageCaps.ts` identify real storage places and capacity. A warehouse with room is not evidence of stored grain. Attach a source location to each new receipt. For legacy data keep the original pooled behavior until all withdrawal paths have location. Never materialize the same stock in multiple warehouses.
3. **Quote before committing.** Use `tradeCargo.ts` for cargo after water and feed, `tradePlanning.ts` for route choices and `tradeFood.ts` for lot withdrawals. Count stocks accessible now separately from expected arrivals. A known road closure invalidates an estimate immediately for observers. Unobserved trouble appears as an overdue shipment until news arrives.
4. **Reuse the executor.** A steward proposes a particular boat or carrier, quantity, source, recipient, cost and latest useful arrival. Check route, storage, labor, manual locks, spending and local reserves again at acceptance. Loading deducts once. A delayed crew carries its cargo until it delivers, returns, surrenders or loses it. The council can redirect the next available boat or release emergency stores. The existing Halls and Trade panels show the cause, ETA and one remedy. A physical crew leaves and a store visibly empties. Suppress repeated chimes for one incident.
5. **Close the loop.** Recompute remaining meals and output after actual unloading. Clear the warning when food is accessible. Keep the missed deadline, loss and remedy in the chronicle. Run the same fixture with the capital manual and a distant town paused, then with rival control. No free crossing, hidden inventory query or stolen labor.

**Conservation invariant per good and ownership boundary**

```text
closing physical quantity =
  opening physical quantity
  + extraction + recipe output + imports
  - recipe input - consumption - spoilage - destruction - exports
```

Count stores, escrow, goods in transit, dropped lots and paid work in progress exactly once. Goods paid into an unfinished building must either remain in work in progress or have an explicit construction sink. Exclude derived totals and speculative forecasts. `reservationLedger.ts` promises capacity without deducting it. `tradeReservations.ts` removes the seller's spendable goods into a reservation. Adding both as separate physical stocks duplicates goods. Write tests with one 12-unit lot, 5 escrowed, 2 spoiled from free stock, then a cancelled contract. Expected free stock is 10 and escrow 0. A pair of domestic accounts must net to zero for a simple transfer. Log quantities and nourishment separately.

## Decision hierarchy and population scale

Population bands are playtest fixtures, never unlock thresholds. Delegation comes from actual institutions, staffed offices, communication and the player's instructions.

| Fixture | Player choice | Background work | Failure to test |
|---|---|---|---|
| 8–30 | Choose camp and first winter jobs | Individuals execute explicit chains. | Manual control silently replaced by Auto. |
| 132 | Protect a harvest or send a crew | Households refill assigned targets and care for dependents. | A locked potter gets drafted for hauling. |
| 300–1,000 | Choose town mandates and route budgets | Local stewards allocate actual hands and report shortages. | One failed convoy alerts every hall. |
| 1,000–10,000 | Set regional reserves, defenses and dues | Regional seats reconcile competing requests and convoy departures. | Two governors promise the same boat. |
| 100,000, research target | Decide league law, war, migration and succession | Stable regional accounting and sparse events. | A port generates ships or population when zoomed into. |

Each actor observes, enumerates feasible actions, estimates deficit relieved before the deadline, discounts by travel loss, labor and opportunity cost, then compares against keeping its current commitment. Keep one named cause and the top rejected alternative for diagnostics. Choose stable IDs for ties. Existing paid work, custody, explicit player orders and private stock restrictions are hard constraints. A steward can ask for a subsidy when it exceeds authority. A governor can reassign future capacity but cannot recall an already consumed lot. A private merchant can decline an unprofitable order. Persist commitments and cooldowns. Let rival personalities affect risk and preferred partners under the same rules.

**First scaling gain.** Cache membership per hall, task commitments and ready workers by revision to remove repeated full-unit scans in `reviewTowns`. Invalidate on birth, death, captivity, hiring, departure, return, leadership change and order edits. Compare indexed and reference selections before removing scans. Limit service latency with a fair queue. At one policy per step, reviewing 256 simultaneously due policies takes at least 8.53 seconds of unthrottled wall time at 30 steps per second. Urgent threats need a separate bounded lane. Measure worst wait and starvation, including 8× nights.

**Capacity audit.** Realm schema caps regions at 64, seven halls per region, policies, orders, reports and ledgers at 256 each, routes at 1,024 and recent transfers at 64. Three default orders per hall exhaust 255 slots after 85 halls even before custom orders. The original implementation incorrectly marked all 87 halls provisioned in a capacity fixture. Prefer region templates with sparse per-hall exceptions after profiling. Worker protocol caps actors per command at 128 and poses per frame at 20,000. A region mandate should target a scope and resolve eligible people on the owner. Do not submit one giant selection.

**Capacity fix, 21 December.** `realm/autopilot.ts` checks the missing defaults together, keeps user-edited and disabled equivalents, and records completion only after the full set and policy fit. A blocked hall waits for the next 30-second review. It neither spends IDs nor partially installs orders while waiting. The original 256-order, 256-policy and 256-completion limits remain. Completed halls do not lose their completion record to make space. Existing saves cannot distinguish an old partial automatic assignment from deliberate deletion. Respect existing completion flags to avoid restoring unwanted orders. The next UI task is to expose waiting halls and offer an explicit review for old ones.

Three focused cases passed in `scripts/realm-autopilot-capacity.test.mjs` using synthetic halls, normal order functions, and a JSON plus realm-sanitizer round trip. The 87-hall fixture now reports 85 complete, then 86 after two orders are freed. Check the existing full village and browser paths separately.

## Scaling without a second economy

| Stage | Scope and trigger | Release gate |
|---|---|---|
| A. Full detail | Keep combat, custody, named people, carriers, selected workers and commissioned projects explicit. | Establish reproducible clocks, ownership and stock traces first. |
| B. Batched planning | A quiet hall may defer routine plan scoring for a bounded interval while movement and consumption still tick. | No difference in command precedence, vital warnings or settlement survival across camera traces. |
| C. Shadow accounting | Replay completed local work into an inert summary. It may log differences only. | Exact transfers, identity and stock conservation. Record drift by recipe, labor, nourishment, travel and season. Compare starvation and defense outcomes, not just totals. |
| D. One reversible process | Fold only a bounded, already-reserved indoor batch between known input and finish events. Keep original site, artisan, paid inputs and work clock. | Repeated switches cannot restart a batch, add mastery twice, change yield or bypass fuel. Only one of the full and summary executors can issue output. |
| E. Quiet settlement | After D, model stable cohorts by connected settlement, real production capacity and scheduled events. Movement across a border stays explicit. | Round-trip mixed saves, damage sites, reroute carriers, break treaties and force succession. Never expand while structural or material drift remains. |

Camera proximity may request visual preparation. Eligibility comes from authoritative world state. Always restore detail **before** combat range, arrival, scouting contact, changing ownership, commands, shortages or loss of a required worker. Derive a wake-up margin from maximum approach speed and measured promotion latency. If detail cannot be prepared, stop advancing that interaction until it can be resolved. Add hysteresis to avoid repeated transitions. Keep representation-independent work and yield rules so moving the camera cannot make a mine more profitable.

### Proposed state contract for a future pilot

| Record | Persisted essentials |
|---|---|
| Process owner | world-local stable process ID, hall, team, authority mode, monotonic revision, simulation cursor, next due time, source site, paid work ID |
| Cargo transfer | globally unique sequence within campaign, source and destination owner revisions, lot identity and quantity, carrier, reservation type, state, deadline, last applied sequence |
| Resident partition | explicit IDs and separately counted unnamed cohorts, household links, age distribution, skills, health, obligations and protected positions |
| Continuity | queue order, event IDs, deterministic draw versions, unresolved decisions, clock policy, applied sequence watermarks |

No new record above is active in this build. Start with a separately versioned optional schema and a pure validator. Counts never include protected IDs twice. A person with a known name, lineage, manual order, story, skill monopoly, appointment, legal claim or player attachment retains identity. Do not collapse unique people into a statistical average. Promotion can only draw from a real remaining cohort with conserved age, role and household constraints.

One transition has one atomic publication. Freeze the process at a completed step, collect ownership and obligations, build a candidate on a draft, check IDs, quantities, locations, capacities and legal references, then atomically replace owner plus revision. Failure leaves the old executor active. Follow the draft-and-validate precedent in `settlements/secession.ts`. Invalidate indexes and delayed commands on success. Keep a permanent applied high-watermark per ordered stream, with explicit gaps for out-of-order deliveries. A 64-entry transfer history is for diagnostics and cannot prevent old replays. If a damaged summary owns goods, preserve the slot for recovery instead of dropping its inventory during sanitization.

### Determinism, threading and saves

- Keep one writer. Queue external commands by simulation boundary, owner epoch and monotonically increasing sequence. Within a boundary give each event a stable ordering key such as due time, phase, hall and event sequence. Limit wall work by pausing the queue between atomic events. Never silently skip expired obligations.
- Seed persistent geology and rare outcomes by world seed, feature version, stable target ID and committed attempt sequence. Reopening a panel, retrying a command or loading a save must never redraw an outcome. Keep decorative random choices independent. `sim.ts` still uses `Math.random` and `simulationWorkerProtocol.ts` explicitly describes non-replayable legacy randomness. Compare invariant traces today. Claim complete replay only after gameplay draws are audited and versioned.
- Use workers for isolated read-only analyses first. Stamp results with navigation, terrain, stock and observation revisions and reject stale answers. Transfer owned scratch buffers only. Double-buffer volatile poses, avoid snapshotting a whole world per frame and never detach the authoritative fog arrays. Worker migration follows equivalent commands, checksummed fixtures, lifecycle cancellation and typed projection tests.
- `persistence.ts` snapshots the game, scrubs trade state and supports typed fog for worker encoding. Exercise `validateGameSave` and actual decode, including world regeneration. Checkpoints must come from the owner, never a stale presentation. `autosave.ts` and `autosave.worker.ts` are separate from simulation ownership. Preserve generation and slot checks across imports and retries.
- `saveStore.ts` uses local storage for small payloads and IndexedDB overflow with an in-memory mirror and pointer. The overflow threshold is 2,000,000 characters. A successful immediate read can still be pending. Test durable reopen in a fresh isolated profile after commit, quota failure, stale slot, missing pointer target and interrupted write. Preserve existing durable data. Changing a preview port changes browser origin. A blank slot there does not establish loss on the original port.
- Keep deployed saves outside test fixtures and Git. Use read-only imports into a fresh origin. Restore the previous release pointer on failure, retaining hashed chunks. Never load a new authority-bearing save into an older build that cannot interpret its owners. Keep the last verified pre-migration save independently recoverable.

## How to qualify the next batch

From the game root, Node 22.15 with type stripping, one suite at a time. These are **recommended commands**, not new run results.

```bash
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{frame-simulation,engine-frame-clock,reign-continuity,rulers-long-save}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{realm-core,realm-autopilot,realm-autopilot-capacity,town-auto,settlements-ledger-village,trade-reservations,settlements-ownership-safety}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{save-store,save-roundtrip-legacy,simulation-checkpoint-save,simulation-worker-core}.test.mjs
```

1. Record baseline commit, release ID, device, renderer, viewport, graphics settings, selected camera, starting population and a private fixture fingerprint. Use identical fresh copies, a fixed command script and no concurrent builds. Run small, 132, 300 and only then larger synthetic fixtures.
2. Open Menu → Performance. Warm up and reset. Capture 10 seconds paused, then separately reimport and capture 30 seconds each at 1×, 4× and 8×. Repeat three times. Compare controlled stationary view, moving camera and an unseen second town. Track simulated seconds advanced per wall second so discarding more backlog cannot masquerade as a speedup.
3. Record frame median, p95, maximum, stalls above 100 ms, simulation phase p95, scene sync, CPU drawing submission, draw calls, scheduling debt, path requests, late reviews and autosave latency. Add missing counters before claiming measurements. Report heap only where supported and separate JS from GPU memory. Compare matched **simulation** horizons for economic outcomes.
4. Deliberately block a road mid-delivery, destroy a store, kill the steward, reload between loading and unloading, move the camera repeatedly, then offer an expired choice. Require zero duplicate payments, phantom deliveries, missed deadlines, lost named IDs or new negative stocks. Count warnings by unique incident and ask a player to identify the cause and recover without debug tools.
5. Initial engineering targets, subject to desktop measurement, are p95 frame interval within 33.3 ms at 1× on the reference 132-person run, no new stalls above 100 ms, and a measurable drop in simulation time per simulated minute at 300. Publish failures and raw conditions. Never mark a release gate from a synthetic target alone.

**Historical evidence.** [November measurement notes](FRAME_PERFORMANCE_MEASUREMENTS_2026-11-02.md) logged 47.2 FPS at 1× and 23.3 FPS at 4× on an 8 GiB M1 as the village grew from 245 to 313. Autosave peaks were 75–86 ms. Different states and older code make these diagnostic leads only. [World scale design](WORLD_SCALE_DESIGN.md) contains longer-range map proposals. Larger geometry does not validate population capacity.

## Research behind the engineering choices

- [Glenn Fiedler, Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/) explains runaway catch-up work. Measure dropped wall progress next to frame rates.
- [Factorio developer diary 421](https://factorio.com/blog/post/fff-421) describes dependency analysis and a disappointing threading experiment. Profile the largest connected workload before splitting it.
- [Warhorse Studios, Supporting Thousands of NPCs, GDC Vault](https://gdcvault.com/play/1035718/Supporting-Thousands-of-NPCs-in) discusses separating AI levels of detail from behavior scripting. Keep a single command interface across coverage tiers.
- [MDN, Transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects) explains ownership transfer and detachment. Transfer scratch data only.
- [MDN, IndexedDB transaction completion](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event) distinguishes a committed transaction from a pending request. Include restart tests for actual recovery.
