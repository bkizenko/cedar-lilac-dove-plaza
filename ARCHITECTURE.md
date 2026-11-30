# Architecture and execution contract

Keep Game as the simulation facade and WorldView as renderer. Engine owns input, fixed-step scheduling, persistence, music and lifecycle; React consumes snapshots and calls commands. Do not couple React state to per-frame simulation or put Three objects in saves.

Current: src/game/{sim,types,constants,worldgen,rng,save,engine,audio}.ts; src/scene/{world,meshes}.ts; src/ui/{GameApp,Hud}.tsx. Add focused modules input.ts, navigation.ts, music.ts, persistence.ts only at exercised seams. Future system extracts: game/systems/{economy,construction,combat,wildlife,technology}.ts, game/ai/{director,economy,military}.ts, game/data/{units,buildings,technologies}.ts, scene/assets.ts. constants.ts re-exports stable IDs while extracted consumers migrate.

Command boundary: select ids; issue move/attack/gather/build/research; simulation validates ownership, life, visibility, terrain, cost. Presentation never changes balances. Rendering gets stable entity IDs, interpolated transforms and event records. Save IDs are unique across entities/nodes; reference restoration resolves after arrays are built. Explicit versions on save envelope. DTOs exclude DOM, Three, callbacks and selection pointers.

Simulation ticks 30Hz, capped catch-up (max 3 ticks per rendered frame after 100ms delta cap), rendering independent. Existing speed/night scaling stays within the step until timing migration is tested. Serialize all gameplay timers; replay determinism later replaces every simulation Math.random with persisted RNG. Browser audio follows real elapsed time, never accelerated simulation time.

Testing: scripts/game-tests.ts against pure simulation/persistence/navigation; test fixtures use deterministic map seed and explicit placements. Include cost conservation, blocked route, reference rebinding, corruption rejection and order lifecycle. Browser tests additionally prove screen focus, real keyboard events and audio decoding. Production preview must match development.

Read ASTRA_BACKLOG.md and one relevant spec per task. Before changes read targeted methods, not all source. Mark actual tests and remaining limitations in DEVELOPMENT_STATUS.md; never mark visual/behavioral criteria complete from code inspection. Keep tasks small, preserve working systems and avoid unrelated dependency upgrades.

## Building traits

A behaviour that applies to many buildings (rotation, size tiers, local storage, automatic slot filling) lives in ONE shared place and is looked up by resolver, never by `type==='kiln'` in the caller.

- `src/game/buildingTraits.ts` is the registry. Each trait is a table plus a resolver:
  - **Rotation.** `rotatable(type)` is true for every building except those named in `ROTATION_EXEMPTIONS`, each with a stated reason (gate has its own facings, linear walls, bank-aligned dock/bridge, excavations, the house planner, drawn plots). `footprints.ts` (`orientableBuilding`, `turnableBuilding`) only adapts it. To make a building rotatable, delete its exemption row; a new building is rotatable by default.
  - **Size tiers.** `SIZE_TIERS` (small/medium/large: footprint scale, extra slots, efficiency, cost) and `SIZE_TIER_TABLE` (which building has which tiers). Adding a tier to a building is a table entry. `placementFootprint`, `tierCost`, `tierSlots`, `tierEfficiency` are the only readers. `productionSlots` and `craftingBenches` add `tierSlots`; `craftingWorkplaceRate` multiplies `tierEfficiency`, which every production and crafting path already uses. Grain plots (threshing floor, grinding stone, oven) take their tier from plot area. A tiered building stores optional `tier` (validated in `persistence.ts`).
  - **Local storage.** `LOCAL_STORE_BASE` and `localStoreCapacity(b)`: input and output buffer per building, scaled by tier, shown in the craft-site panel (`craftSiteReport().localStore`).
- `src/game/slotFill.ts` is the workplace trait that starts a batch in every free slot after the first one (`fillProductionSlots`), called from the `begin-production` command and the craft panel.
- Rule of thumb: if you are about to write a second `if(type===...)` for the same behaviour, add a table to `buildingTraits.ts` instead.
