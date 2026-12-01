# DESIGN: forces layer (wind, load, slope, ground, weather) for sailing, building, movement and fire

Author: Claude design advisor, 2026-11-30. Read-only pass. Base: `origin/main` at `819c976`. Files read: `transport.ts`, `slopeTiers.ts`, `seaStorms.ts`, `boats.ts`, `buildingTraits.ts`, plus `boatSailing.ts`, `sailingRules.ts`, `millPower.ts`, `buildingMaintenance.ts`, `carriedLoad.ts`, `haulage.ts`, `routeWear.ts`, `trails.ts`, `hydrology.ts`, `walkSlope.ts`, `extensions.ts`, `methods/schema.ts`, `types.ts`, and the `travelSpeed` line of `sim.ts`. No code changed, no tests or typecheck run.

Answers request 13 in `claude/requests-2026-11-30-evening.md` ("realistic but fun physics for sailing, building, etc.").

## BLUF

1. **Do not add a physics engine. Add one small rules module, `src/game/forces/`, that five existing systems read.** Most of the physics Boris wants is already in the code as separate tables: slope tiers and foundations (`slopeTiers.ts`), burden pace (`carriedLoad.ts`), sail force (`boatSailing.ts`), mill wind (`millPower.ts`), weather wear (`buildingMaintenance.ts`), flood water level (`hydrology.ts`). The problem is that each has its own weather table and its own numbers, so they disagree and nothing can be tuned in one place. Three different weather-to-wind tables exist today (section 1.1).
2. **The rule that keeps it fun: a force exists only where the player makes a decision about it.** Every rule must pass three tests: the player can see it before committing, it has one cause they can name, and there is something they can do about it. If a rule fails any of the three, it is cut. No rigid bodies, no per-beam analysis, no hidden rolls.
3. **Every structure gets one number, a margin** (capacity divided by demand), shown as four words: Sound, Strained, Failing, Collapsed. Margins are computed when something changes (placement, storm start, flood start, load change), never per frame.
4. **Bridges are the showcase.** Package B2 already has beam, trestle and stone arch with piers, a boat channel and cost per metre in its worktree. This design adds what B2 leaves open: maintenance (bridges are excluded from upkeep today), flood damage to piers, load limits for carts, truss and suspension, and Method rows so the ladder is learned, not age-gated.
5. **Sailing is nearly done by package E2.** Its `wind.ts` is pure, derived and unsaved, which is exactly the shape the forces module needs. The forces module re-exports it as the one wind, and mills, fire and building exposure switch to it. E2 loses nothing.
6. **Fire and mud are the two new consequences.** Wind-driven fire spread and rain-softened ground are the only new simulation state, both optional save fields, both event-driven with hard caps.
7. **Eight packages, F0 to F7.** F0 (the module) and F1 (bridges) first. Six Sonnet, two Opus.

Marking: claims about `origin/main` cite a file. Claims about B2 and E2 come from their uncommitted worktrees (`/home/claude/wt-B2`, `/home/claude/wt-E2`) as they stood during this pass; names may change before merge, so each is marked [UNVERIFIED at merge]. Historical notes are inspiration only and are [UNVERIFIED]. All numbers proposed here are design values to be tuned, not measurements.

---

## 0. The principle, stated as a test

A candidate rule goes in only when all four answers are yes.

| Test | Question | Example that passes | Example that fails |
|---|---|---|---|
| Decision | Does the player choose something because of it? | Span length picks the bridge technique | Wood grain direction in a beam |
| Visible | Can they see it before paying? | Ghost shows "Strained: span 14 m, timber beam carries 12 m" | A hidden 3% collapse roll |
| One cause | Is there one named reason at a time? | "Soft ground: needs piles" | A blended score of six factors |
| Remedy | Is there at least one action that fixes it? | Add a pier, shorten the span, use stone, wait for the method | "Unlucky" |

Corollaries used throughout:

- **Tables and ratios, not solvers.** Every force is a lookup or one line of arithmetic.
- **Warn, then degrade, then fail.** Nothing collapses without a visible warning stage first. Failure leaves a ruin that can be repaired for part of the cost.
- **Failure teaches.** A collapse or a lost hull feeds the Method system's loss incentive (`DESIGN-discovery` section 2.6), so a setback speeds up the fix.
- **Old saves are untouched.** Every new field is optional; absent means today's behaviour.

---

## 1. The shared forces module

### 1.1 What exists, and where it disagrees

| Force | Where it lives today | Problem |
|---|---|---|
| Wind for sails | `boatSailing.ts` `sailingWind` with its own weather table (clear .7, rain .9, storm 1.4, frost .5, drought .3, flood 1) | Private to sailing |
| Wind for mills | `millPower.ts` `MILL_RULES.windWeather` (storm 1.4, rain 1.1, mist .5, golden .8, frost .9) times a site exposure index | Second table, different values, no direction |
| Wind in E2 | `wind.ts` `WIND_RULES.weather` (clear .72, rain .92, storm 1.45, frost .55, drought .32, flood 1, golden .6), seasonal swing, gusts, storm gales [UNVERIFIED at merge] | Third table; the right one to keep |
| Slope for building | `slopeTiers.ts` `CLASS_PROFILES`, `tierFor`, `foundationBill` | Good; already one place |
| Slope for walking | `slopeTiers.ts` `WALK_SLOPE_COST`, `climbPace`, `climbFatigueRate`; routing reads the cost grid (`walkSlope.ts`, `sim.ts` path call) | Whether `climbPace` reaches live pace is [UNVERIFIED]: it is not a visible factor in `travelSpeed` |
| Load on people | `carriedLoad.ts` `burdenPace`, `CARRIED_LOAD_RULES` | Good |
| Load on boats | `carriedLoad.ts` `vesselLoad`, read by `boats.ts` `riverboatLoadSpeed` | Good |
| Load on carts and sleds | `haulage.ts` `HAULAGE.*.loadedSpeed`, `draftCart.ts` `loadedSpeed` | Flat numbers, ignore slope and surface |
| Surface | `trails.ts` `pathPace`, `routeWear.ts` `ROUTE_RULES.paceGain` | Same bonus for walkers and wheels |
| Ground | `slopeTiers.ts` `groundKind` (rock, soft-rock, unstable, plain), `floodSite` | Only adjusts foundation cost; no bearing limit |
| Weather on structures | `buildingMaintenance.ts` rain 1.35, storm 2 wear multipliers | Bridges, farms and trenches are excluded |
| Weather on water | `hydrology.ts` `weatherWaterLevel` (flood +0.55 m, drought -0.18 m) | Level only; nothing reads it as a force |
| Storm on hulls | `seaStorms.ts` damage per second inside a storm disc | Good; E2 adds circling gale wind [UNVERIFIED at merge] |
| Fire | none (`MASTER-BACKLOG` BLD-08, WLD-10, MIL-11 all NOT BUILT) | Missing |

### 1.2 Shape of the module

New folder `src/game/forces/`. Pure functions and frozen tables. No imports from `sim.ts` except as a type. No save state of its own except the two optional event records in section 5.

```ts
// forces/rules.ts : the one tuning file. Every number in this design lives here.
export const FORCES={version:1, wind:{...}, load:{...}, slope:{...}, ground:{...}, weather:{...}, structure:{...}, fire:{...}} as const;

// forces/wind.ts : adapter over E2's src/game/wind.ts (re-export, no copy)
windHere(g,x,z):{toward:number;strength:number;gale:boolean}     // E2 windAt + storms
exposure(g,x,z):number                                            // 0..1, reuses waterWorks.windmillSite terrain shelter
windLoad(strength,exposure,heightM):number                        // one line: strength^2 * exposure * height factor

// forces/weather.ts : one weather table for every reader
weatherFactors(weather):{wind:number;wet:number;waterRise:number;dry:number}

// forces/ground.ts
bearing(g,x,z):'rock'|'firm'|'soft'|'wet'                         // from slopeTiers.groundKind + floodSite + soil depth
wetness(g,x,z):number                                             // 0..1, from weather, drainage class and section 5.2 state

// forces/slope.ts : re-exports slopeTiers climbPace / walkSlopeClass, adds wheels
grade(g,ax,az,bx,bz):number
wheelGradeLimit(kind):number

// forces/load.ts
carryPace(loadFraction,grade,surface,wetness,carrier):number      // the one movement multiplier (section 4)

// forces/structure.ts
margin(capacity,demand):number
stateOf(margin):'sound'|'strained'|'failing'|'collapsed'
```

Rules for the module:

- **Callers ask the resolver, never `weather==='storm'`.** Same convention as `buildingTraits.ts` ("callers ask the resolver, never `type==='kiln'`").
- **Derived, not stored.** Wind, wetness baseline, exposure and margins are recomputed from seed, clock, terrain and weather. E2's wind already works this way ("Pure, deterministic, derived: no save field") [UNVERIFIED at merge].
- **Existing tables are re-exported, not moved.** `slopeTiers.ts` and `carriedLoad.ts` stay where they are; `forces/` imports them. This keeps their tests and owners unchanged.

### 1.3 Absorbing E2

What E2 exposes in its worktree [UNVERIFIED at merge]: `windNow`, `windAt`, `sailPolar`, `offWindAngle`, `strengthFactor`, `propulsion`, `voyageWind`, `windSummary`, `pointOfSail`, `WIND_RULES`; `seaStorms.seaWindAt`; a `WindReadout` UI part.

Plan:

1. `forces/wind.ts` re-exports `windAt` as `windHere` and adds `exposure` and `windLoad`. `src/game/wind.ts` stays E2's file.
2. `WIND_RULES.weather` becomes the single weather-to-wind table. `millPower.ts` drops `windWeather` and reads `windHere(...).strength * site.powerIndex`. `boatSailing.ts` already reads it after E2.
3. Sailing keeps E2's polar. The forces layer adds nothing to sailing except two consequences that create decisions: **gale on a raised sail** (rig condition wears faster above a strength threshold; the player or steward lowers sail) and **overloaded hull in a gale** (storm damage scales with `vesselLoad` fraction, so jettison or wait in port is a real choice).
4. If E2 renames anything before merge, only `forces/wind.ts` changes.

---

## 2. Bridges: the span ladder

### 2.1 What exists

`origin/main`: one "Timber bridge", `MAX_BRIDGE_SPAN=28`, cost scales as length/16 (`transport.ts` `bridgeCostScale`), banks must be within 18% grade of each other, deck step at most 2 m. Bridges are excluded from maintenance (`buildingMaintenance.ts` `excluded`).

B2 worktree, `bridgeSpans.ts` [UNVERIFIED at merge]:

| Technique | Max length | Max bay (clear gap) | Pier depth limit | Boat channel kept | Gate |
|---|---|---|---|---|---|
| Beam | 28 m | 28 m | none | 0 | none |
| Trestle | 80 m | 12 m | 2.2 m | 8 m | cordage practice and a practised builder |
| Stone arch | 120 m | 20 m | 3.5 m | 10 m | dressed-stone practice (masonry) |
| Truss | 150 m | n/a | n/a | n/a | declared, locked |
| Suspension | 200 m | n/a | n/a | n/a | declared, locked |

It also has `layoutPiers`, `chooseBridgeTechnique`, per-metre and per-pier cost and work, crew size, `hpMul` and a `wear` multiplier marked "for a future maintenance hook". `BridgeSpan` gains optional `kind` and `piers`.

One thing to settle with B2: beam `maxBay` is 28 m. A single timber beam spanning 28 m is generous [UNVERIFIED]. Leave it (old saves hold 28 m beam bridges) but flag such spans Strained under cart load (2.3).

### 2.2 What this design adds

**a. Method rows instead of ad hoc gates.** B2 gates on production practice directly. When `state.methods` is present, each technique is a `MethodDef` (family `build`), so it can be watched, taught, copied and lost like any other method.

| Method id | Parents | Evidence counters | Needs | Trial | Opens |
|---|---|---|---|---|---|
| `build.beamBridge` | none (known at start) | n/a | wood | n/a | beam |
| `build.pileBent` | `build.beamBridge` | bridges completed; cordage batches; piles driven for stilts foundations | cordage, shallow water | first trestle is the paid trial | trestle |
| `build.stoneArch` | `build.pileBent`, masonry methods | dressed-stone batches; lime batches; one trestle completed | dressed stone, lime, timber for centring | first arch is the paid trial; a seeded failure drops the centring and spends part of the stone | arch |
| `build.timberTruss` | `build.pileBent`, a saw or metal-edge tool method | trestles completed; roof frames of civic buildings completed | sawn timber, iron fastenings | first truss | truss (long clear bays, no piers in deep water) |
| `build.ropeSuspension` | `build.beamBridge`, heavy cordage method | cordage batches; rope bridges need two high banks | heavy rope, two banks above the water by a set height | first crossing | light suspension (people and pack animals only, no carts) |
| `build.chainSuspension` | `build.ropeSuspension`, iron methods | later phase | iron chain | later phase | cart-rated suspension |

Without `state.methods`, B2's `bridgeTechniqueLock` applies unchanged.

**b. Maintenance.** Remove `bridge` from the maintenance exclusion for bridges that carry a `kind` (old beam bridges without it stay exempt). Wear rate is the existing timber or stone rate times B2's `wear` (trestle 1.25, arch 0.2), times a traffic factor from `routeWear` corridor trips across the deck. The decision: timber is cheap now and costly forever; stone is the reverse.

**c. Flood.** `weatherWaterLevel` already raises water 0.55 m in a flood. On flood start, each bridge is checked once:

- Freeboard: deck top minus flood water (deck top comes from `bridgeDeckTop`). Below a threshold, the deck takes damage each flood check.
- Scour: each pier standing in a current (`riverCurrents.currentAt` speed) takes damage scaled by speed and technique. Trestle piles are vulnerable, arch cutwater piers resist, truss and suspension have no piers in the stream and are immune. That immunity is why the later techniques matter.
- The placement ghost shows the flood line and names the weakest pier before the player pays.

**d. Load rating.** Each technique has a rating: foot, pack, cart, heavy (siege ram, laden draft cart). Routing treats an under-rated bridge as closed to that carrier; the hover says why. A beam bay beyond a timber limit is foot and pack only. Rope suspension is foot and pack only. This gives carts and roads a reason to want better bridges.

**e. Cost, work and crew.** Keep B2's per-metre and per-pier tables. Add: arch needs timber centring that is returned in part on completion; pier work in water deeper than a wading depth needs a boat or raft at the site (reuses boats; no new mechanic).

**f. Ladder summary (proposed final table; numbers are design values).**

| Technique | Span | Bay | Piers in water | Rated for | Wear | Flood | Learned from |
|---|---|---|---|---|---|---|---|
| Beam | to 28 m | to 12 m Sound, to 28 m Strained | none | cart to 12 m, foot beyond | 1 | deck only | start |
| Trestle | to 80 m | 12 m | to 2.2 m deep | cart | 1.25 | deck and scour | rope and building practice |
| Stone arch | to 120 m | 20 m | to 3.5 m deep | heavy | 0.2 | scour, low | masonry |
| Timber truss | to 150 m | 40 m | few | heavy | 1.5 (rot) | deck only | saw, fastenings, trestles built |
| Rope suspension | to 200 m | clear | none | foot, pack | 2 (rope renewal) | none; gale closes it | heavy rope |
| Chain suspension | later phase | clear | none | cart | 0.6 | none; gale closes it | iron |

History notes for flavour only: timber pile bridges, masonry arches on cutwater piers, covered timber trusses and rope bridges over gorges are all attested long before iron chain bridges [UNVERIFIED].

---

## 3. Building rules

Buildings stay footprints with a type. No walls, beams or rooms are modelled. Four rules, each a table.

### 3.1 Span and load: roof span by material

One number per building: its clear span, taken as the smaller footprint side (already known from `BUILDINGS` and `buildingTraits.placementFootprint`). One table: maximum clear span per structural method.

| Structure method | Max clear span | Notes |
|---|---|---|
| Post and thatch | 6 m | start |
| Timber frame | 10 m | |
| Timber truss roof | 18 m | shares the method with the truss bridge |
| Stone arch and vault | 14 m | needs masonry |
| Later eras | reserved | iron, steel |

Effect: the Medium and Large size tiers in `buildingTraits.SIZE_TIERS` (footprint 1.35 and 1.7) and the big civic types are only Sound once the method that spans them is working. Before that the player may still build them as Strained with interior posts: allowed, costs extra wood, lowers work efficiency a little (posts in the way). The decision is "bigger now with posts, or wait for the truss".

Stored load: a warehouse or granary on a post platform (`stilts`) has a load ceiling; filling past it moves the building to Strained. Shown on the storage bar.

### 3.2 Foundations on soft ground

`slopeTiers.ts` already picks a foundation for slope and offers piles on flood sites, but only dwellings and light shelters get them and ground type only changes cost. Add a bearing rule:

| Bearing (from `forces/ground.bearing`) | Light (hut, rack, shelter) | Medium (house, workshop, storage) | Heavy (stone civic, keep, tower, wonder) |
|---|---|---|---|
| Rock | none | none | none, cheaper |
| Firm | none | none | stone footing |
| Soft (deep soil, shale, sediment) | none | stone footing | piles or raft, or refuse |
| Wet (marsh, flood bank) | piles | piles | refuse until a deep-foundation method is working |

A building placed without the required foundation is not refused when the tier allows a cheaper option; it is built Strained and settles: condition wears faster and the stress cue shows. Retrofitting a foundation later is a repair job at a premium. Decision: pay now, pay more later, or move to better ground.

The record goes in the existing optional `Building.site` (`SiteRecord`), extended with an optional `bearing` field. [UNVERIFIED: `SiteRecord` validation is strict about `foundation!=='none'`; F2 must extend `validSiteRecord` without rejecting old records.]

### 3.3 Height limits by material

Buildings have no storey count today [UNVERIFIED: I found none in the files read]. Use one optional integer, `storeys`, default 1, on types that can grow upward (house, tower, keep, warehouse), offered through the existing era-upgrade path in `buildingFabric.ts` (`extend` already exists for footprints; add `raise`).

| Wall material | Max storeys | Wind limit |
|---|---|---|
| Wattle and thatch | 1 | n/a |
| Timber frame | 3 | Strained above 2 on exposure over a threshold |
| Mud brick (if the chain is built, backlog ECO-29) | 2 | weak when wet |
| Rubble stone, lime mortar | 4 | none |
| Dressed stone | 6 | none |

Towers and windmills read `windLoad(strength, exposure, height)`: a tall timber tower on an exposed ridge is Strained in a gale. The same exposure makes the windmill there productive. That trade is the decision.

### 3.4 Stress, failure, repair

One margin per structure, recomputed on events only: placement, completion, storm start and end, flood start and end, a storage load crossing a threshold, repair.

| State | Margin | What the player sees | What happens |
|---|---|---|---|
| Sound | 1.0 and above | nothing | normal wear |
| Strained | 0.75 to 1.0 | amber tag on hover, a lean or sag in the model, one line naming the cause | wear times 2; work efficiency down slightly |
| Failing | 0.5 to 0.75 | red tag, creak sound cue, banner once, cracks or props shown; occupants leave; carts refuse a bridge | condition falls steadily; a countdown in sim days is shown |
| Collapsed | below 0.5, or Failing left unrepaired past its countdown | ruin model | building becomes a ruin: part of its materials recoverable, stored goods partly lost, nobody is killed outright (people inside take injury risk only if injuries exist; today they do not) |

Rules:

- A structure can never go from Sound to Collapsed in one step. A gale or flood moves it at most one state per event check.
- Collapse is deterministic given state and seed. No per-tick dice. The only seeded roll in the layer is which Failing structure a given storm pushes over, hashed as `seaStorms.ts` hashes storm placement.
- Repair uses the existing repair flow (`buildingMaintenance.ts` `queueBuildingRepair`, `repairQuote`). A new repair kind "reinforce" removes the cause (add posts, add a pier, add a footing) and is quoted the same way.
- Each collapse posts a loss event tagged `build` or `fort` for the Method loss incentive.

---

## 4. Movement and work

### 4.1 One pace function

Today `travelSpeed` in `sim.ts` multiplies about fifteen separate factors. Do not rewrite it. Replace three of them (`loadedHaulSpeed`, `pathPace`, and slope where it applies) with one call:

```
carryPace(loadFraction, grade, surface, wetness, carrier)
  = loadTerm(carrier, loadFraction) * gradeTerm(carrier, grade) * surfaceTerm(carrier, surface, wetness)
```

Each term is a small table per carrier.

| Carrier | Load capacity (existing) | Grade | Surface | Mud |
|---|---|---|---|---|
| Person | `CARRIED_LOAD_RULES`, min pace .52 | `climbPace` as today | trail bonus small | small penalty |
| Sled | `HAULAGE.sled` capacity 2 | poor uphill | poor on bare ground, good on snow and frost | small penalty |
| Pack animal | capacity 2 | good | trail bonus small | small penalty |
| Handcart | capacity 3 | refuses above a wheel grade limit; routing detours | large bonus on beaten route or road, penalty off-trail | large penalty; bogs on soft wet ground |
| Draft cart | `DRAFT_CART_RULES` capacity 6 | same limit, slightly better | as handcart | as handcart |

### 4.2 Why this makes carts and roads pay

Carts today are a flat capacity and speed (`HAULAGE.cart.loadedSpeed .94`). Under this table the cart is clearly best on a beaten or engineered route on gentle ground in dry weather, and clearly worse than a porter off-trail, uphill or in mud. That creates three decisions that do not exist now:

1. **Where to put the road.** A route that contours around a hill beats a straight line over it for wheels. The route overlay colours each segment by wheel grade.
2. **When to surface it.** A beaten route is worn by use (`routeWear.ts`). A new "surfaced" stage (gravel or paved) is a paid linear work (reuse `linearConstruction.ts`) that ignores mud and raises the wheel bonus. Backlog SHP-13 ("stronger trails, engineered roads") lands here.
3. **Which carrier for which job.** The job assigner already picks haulage; it reads `carryPace` to estimate trip time so carts go on road jobs and porters on hill jobs.

### 4.3 Work

Only two work couplings, to keep it small:

- **Slope at the workplace** already costs extra labour through `foundationBill` and `COST_RULES.steepSlowdown`. Keep.
- **Lifting.** Raising heavy goods (stone above the first storey, bridge arch stones, wonder blocks) multiplies work seconds by a height factor unless a lifting method (ramp, lever, later a treadwheel crane) is working. One table, one multiplier, shown in the build quote as "no hoist: +40% labour".

---

## 5. Weather and fire coupling

### 5.1 One weather table

`forces/weather.ts` maps each `Weather` value (`clear, mist, rain, storm, frost, golden, flood, drought`, from `types.ts`) to four factors: wind, wet, water rise, drying. Sailing, mills, maintenance wear, drying racks, mud and fire all read it. The existing numbers move in unchanged where they agree; where they differ (the three wind tables), E2's wins.

### 5.2 Rain and mud

- `wetness(x,z)` is derived: a global wet level that rises in rain, storm and flood and falls in clear, golden and drought, scaled by a per-cell drainage class from soil and slope (rock and slopes drain; flats, clay and marsh hold water).
- The global wet level is one optional saved number, `state.forces.wet`, updated on the weather tick only. No per-cell stored state.
- Effects: cart pace (section 4), extra wear on unsurfaced routes used while wet (ruts), soft-ground bearing drops one class while saturated (a Strained building on soft ground can go Failing in a long wet spell), drying racks (already weather-aware in their hint text).
- Remedies: surfaced roads, drainage ditches (`irrigation.ts` and trenches exist), stone footings, waiting.

### 5.3 Fire

Fire is the one new event system. It follows the pattern of `seaStorms.ts`: an optional saved record, checked on a coarse interval, hard caps, seeded hashing.

```ts
// state.fires?: {version:1; nextCheckAt:number; index:number; fires:Fire[]}   (cap 64 active cells, 32 records)
type Fire={id:number; cells:number[]; startedAt:number; cause:'hearth'|'kiln'|'lightning'|'raid'|'field'; ended?:boolean};
```

- **Ignition** has a named cause every time: an untended fire workplace in drought and wind, a lightning strike in a storm, a raid torch, a stubble burn. Chance is zero unless drying and wind are both above thresholds. Stone and tile buildings do not ignite from embers.
- **Spread** runs on a coarse grid on the fire check, not per frame: from each burning cell to the downwind neighbours, with probability from `windHere` strength, fuel class (thatch, timber, standing crop, dry forest, grass) and dryness. Upwind spread is near zero. Rain ends it. Water, bare earth, stone, roads and ploughed strips are breaks.
- **Decisions it creates:** spacing between thatch buildings, where to site kilns and forges relative to the prevailing wind (the wind readout shows it), firebreaks, tile or stone roofs as an upgrade, a well or cistern within reach, a bucket line (a work job that needs people and water).
- **Warning before loss:** smoke cue and banner at ignition; a burning building loses condition over a visible period and can be saved; a burned building is a ruin with partial recovery, as in 3.4.
- **Forest:** `forestEcology.ts` has succession; a burned stand resets to an early stage. Backlog WLD-09 and WLD-10 fire rows land here.
- **War:** raid arson and siege fire use the same spread (backlog MIL-11). Gated off for rivals until the player-side rules are proven.
- **World option** `fireVersion`; absent means no fire, so old saves are unchanged.

---

## 6. Legibility, saves, budget

### 6.1 What the player sees while placing

One placement card for every structure, same layout as the slope line `assessSite` already produces (`label`, `detail`, `colour`).

```
Stone arch bridge · 46 m · 3 piers                       [ SOUND ]
Carries: carts and heavy loads
Flood: deck clears high water by 0.8 m · pier 2 stands in fast current
Cost: 180 stone, 46 wood, 9 dressed stone, 3 lime · crew 6
Why not longer: 20 m is the widest arch your masons can spring
```

Rules for the card:

- One state word, coloured with the existing `SLOPE_COLOURS` (green, amber, orange, red).
- At most one cause line per force, and the worst one first.
- Always a "why not" or "to improve" line that names an action or a method.
- The ghost itself shows: piers, the flood line, a wind arrow at exposed sites, a soft-ground hatch, and red segments on a road ghost where wheels cannot climb.

Standing structures: hover text (`buildingHoverText.ts`) gains the state word and cause. Strained and Failing change the model slightly (lean, props, cracks) so it reads at a glance without a panel. A "stress" map overlay lists every Strained or Failing structure, worst first; this is also the steward report hook (`DESIGN-discovery` section 4.5).

Movement: the route overlay colours by carrier; the unit hover shows the one largest slowdown ("Cart: mud, 55% pace").

Wind: E2's `WindReadout` [UNVERIFIED at merge] is the one wind display; the fire and building rules point at it.

### 6.2 Save compatibility

- `SAVE_VERSION` stays as it is. No required field is added or changed.
- New optional fields only: `state.forces?` (`{version:1; wet:number}`), `state.fires?`, `Building.stress?` (`{v:1; state; cause; since}` stored only when not Sound), `Building.storeys?`, `SiteRecord.bearing?`, `BridgeSpan.kind?` and `piers?` (B2's), `BridgeSpan.rating?`.
- World options `forcesVersion` and `fireVersion`, in the style of `skillsVersion` and `tideVersion`. Absent on a loaded save means every rule here is off and today's code paths run.
- Sanitizers register through `extensions.registerStateSanitizer`: clamp numbers, drop malformed records, never reject a save (same contract as `methods/schema.ts`).
- Old bridges (no `kind`) are beam bridges, stay exempt from maintenance and flood, and keep their 28 m span.
- Margins, wind, exposure and per-cell wetness are never saved.

### 6.3 Per-tick budget

`PERF-recommendations.md` records that sim steps are already capped (3 per frame, 10 ms wall budget) and that the node sim runs slower than real time. The forces layer must cost nothing noticeable.

| Work | When it runs | Bound |
|---|---|---|
| `windHere` | on demand by sailing, mills, fire | a handful of `sin` calls; cache per sim tick |
| Exposure, bearing, drainage class | once per placement or per building on load; cached by position | reuses `surveySite`, at most 81 height samples |
| Structure margins | on events only (placement, weather change, load threshold, repair) | O(buildings) once per weather change, not per tick |
| Bridge flood check | once at flood start, then on the existing maintenance review | O(bridges x piers) |
| `carryPace` | replaces existing multipliers in `travelSpeed` | table lookups; slope and surface read from the existing cost and trail grids |
| Mud | one number on the weather tick | O(1) |
| Fire | on a coarse check interval, only while a fire exists | at most 64 burning cells, 8 neighbours each |
| Stress overlay | when the overlay is open | O(buildings) |

Budget test (`forces-budget`): step time on a mid-game fixture with the layer on stays within a stated margin of the same fixture with it off. No new per-frame array passes in `world.ts`; the render layer reads `Building.stress` and nothing else.

---

## 7. Work packages

Ordered by dependency. No two packages own the same file. Tests go in `scripts/` under `scripts/game-loader.mjs`, built on fixtures with injected events (no long soaks, per `PERF-recommendations.md`). Phases have no durations: a phase ends when its tests pass and Boris has seen it in a browser.

Sonnet = mechanical, table-driven, well-specified. Opus = cross-cutting, touches hot paths or needs judgement on feel.

### Phase 1: foundation and showcase

| # | Package | Model | Owns | Tests | Depends on |
|---|---|---|---|---|---|
| F0 | **Forces core.** `rules.ts`, `wind.ts` adapter over E2, `weather.ts`, `ground.ts`, `slope.ts`, `load.ts`, `structure.ts`; `state.forces` schema and sanitizer; world option. No behaviour change: nothing reads it yet except `millPower.ts`, which switches to the shared wind | Opus | `src/game/forces/*`, `millPower.ts`; one-line seams in `types.ts`, `worldOptions.ts` by handover from whoever holds them | `forces-rules` (tables frozen, every weather value mapped), `forces-wind-single-source` (mill and sail read the same strength), `forces-ground` (bearing classes on fixture terrain), `forces-determinism`, `forces-save` (round trip; save without the field loads unchanged), `forces-budget` | E2 merged |
| F1 | **Bridge ladder, part two.** Maintenance for kinded bridges, flood and scour, load rating and routing refusal, centring, Method rows, truss and rope suspension unlocked | Opus | `bridgeSpans.ts`, `transport.ts`, `crossings.ts`, `bridgeWorkApproach.ts`, `src/game/methods/defs-bridges.ts`; the one-line exclusion change in `buildingMaintenance.ts` by handover | `bridge-ladder-methods` (each technique opens only when its method is working; legacy lock without `state.methods`), `bridge-maintenance` (trestle wears faster than arch; old beam bridge exempt), `bridge-flood-scour` (trestle pier in current is damaged, arch less, truss none; never Sound to Collapsed in one check), `bridge-load-rating` (cart refuses a foot-rated span and reroutes), `bridge-truss-suspension` (span, bank-height rule, gale closure), `bridge-legacy-save` | B2 merged, F0 |

### Phase 2: buildings and movement

| # | Package | Model | Owns | Tests | Depends on |
|---|---|---|---|---|---|
| F2 | **Foundations and bearing.** Bearing table, required foundation by weight class, settling when skipped, retrofit repair | Sonnet | `slopeTiers.ts`, `siteAssessmentV2.ts`, `siteFoundation.ts`, `scripts/slope-tiers.test.mjs` additions | `foundation-bearing` (each cell of the table), `foundation-settle` (skipped footing gives Strained and faster wear), `foundation-retrofit`, `foundation-old-site-record` (old records still validate) | F0 |
| F3 | **Span, height, stress and failure.** Roof-span table, storeys, wind load on tall and exposed structures, the four-state margin, ruins and partial recovery, "reinforce" repair, loss events to Methods | Opus-reviewed Sonnet | `src/game/forces/buildings.ts`, `buildingFabric.ts`, `buildingMaintenance.ts`, `buildingTraits.ts` (span and weight-class tables only) | `structure-span` (large tier Strained before truss method, Sound after), `structure-height` (timber refused above its limit), `structure-wind` (exposed timber tower Strained in gale, sheltered one not), `structure-stages` (one state per event, warning always precedes collapse), `structure-repair` (reinforce clears the cause), `structure-loss-event` | F0, F2 |
| F4 | **Carry pace, carts and roads.** `carryPace` wired into `travelSpeed`, wheel grade limit in routing cost, surfaced-road stage, assigner uses trip estimates | Opus | `forces/load.ts` wiring, `haulage.ts`, `draftCart.ts`, `routeWear.ts`, `trails.ts`, `walkSlope.ts`; the `travelSpeed` edit in `sim.ts` by handover | `pace-parity` (with the option off, pace equals today's on fixtures), `pace-cart-road` (cart beats porter on beaten level route, loses uphill off-trail), `pace-wheel-grade` (cart detours around a steep segment), `pace-surfaced-road` (ignores mud), `pace-assigner` (cart chosen for the road job) | F0 |

### Phase 3: weather consequences

| # | Package | Model | Owns | Tests | Depends on |
|---|---|---|---|---|---|
| F5 | **Mud and sailing consequences.** Global wet level, drainage class, rut wear, soft-ground saturation; rig wear in gales, storm damage scaled by hull load | Sonnet | `forces/ground.ts` wetness, `forces/weather.ts`, `seaStorms.ts`, `sailingRules.ts` (after E2 releases them) | `mud-wetness` (rises in rain, falls in drought, never negative), `mud-cart-penalty`, `mud-saturation-bearing`, `sail-gale-rig-wear`, `storm-load-damage` (laden hull takes more than an empty one), existing `sea-storms` and `sailing-rig` tests still pass | F0, F4, E2 merged |
| F6 | **Fire.** State, ignition causes, wind-driven spread on a coarse grid, breaks, bucket line job, ruins, forest reset, raid arson hook | Opus | `src/game/forces/fire.ts`, `src/game/fireFighting.ts`, hook lines in `forestEcology.ts` and `raidParty.ts` by handover | `fire-no-ignition-when-wet`, `fire-spreads-downwind` (same seed, wind turned 180 degrees, mirrored result), `fire-breaks` (stops at water, stone, road, ploughed strip), `fire-rain-ends`, `fire-cap` (never above 64 cells), `fire-bucket-line` (saves the building when water and people are in reach), `fire-determinism`, `fire-save` (absent field means no fire code runs) | F0, F3 |

### Phase 4: presentation

| # | Package | Model | Owns | Tests | Depends on |
|---|---|---|---|---|---|
| F7 | **UI and visuals.** Placement card, ghost overlays (piers, flood line, wind arrow, soft-ground hatch, wheel-grade colours), stress overlay and report, lean and crack model states, fire and smoke visuals, sound cues | Sonnet | `src/ui/forces/*`, `src/scene/forces/*`, `buildingHoverText.ts` | `forces-card-model` (one state word, one cause per force, always a remedy line), `forces-hover-text`, `forces-overlay-model` (worst first); browser tour checklist for the visuals | read models from F1 to F6; may start on F1's as soon as they exist |

Side by side: F1 and F2 after F0; F3 and F4 after F2 and F0; F5 and F6 after F4 and F3. F7 trails each.

Handover notes for the orchestrator:

- `types.ts`, `sim.ts`, `worldOptions.ts` and `persistence.ts` are seam files owned elsewhere (`DESIGN-discovery` P0). Every forces package asks for its one-line seam instead of editing them.
- F1 must not start until B2 lands; F0 and F5 must not start their wind and sailing parts until E2 lands. Both worktrees were uncommitted during this pass.
- `buildingMaintenance.ts` is owned by F3; F1's exclusion change is a one-line handover.

## 8. What to cut or defer

- Rigid-body or particle physics of any kind, including falling debris. A collapse is a state change and a ruin model.
- Per-beam, per-wall or per-room structure. One margin per structure.
- Earthquakes, landslides, snow load. Add only if a decision appears for them.
- Hull stability, heel and capsize modelling. E2's polar plus load-scaled storm damage is enough.
- Per-cell saved moisture. One global number plus a derived drainage class.
- Fire for rival settlements until the player-side rules are tuned.
- Chain suspension and iron or steel structures: later phase with the Industrial sketch in `DESIGN-discovery` 1.3.
- Injuries and deaths from collapse and fire, until an injury system exists (backlog lists injuries as unbuilt).

## 9. Decisions for Boris

Defaults are what the packages assume unless told otherwise.

| # | Question | Options | Default |
|---|---|---|---|
| FD1 | Can buildings actually collapse? | (a) yes, after visible warning stages; (b) no, they only lose efficiency | **(a)** |
| FD2 | Is fire on in new games? | (a) on; (b) a start-screen option, off by default; (c) not built | **(b)** until tuned, then (a) |
| FD3 | Do old saves get any of this? | (a) no, new games only; (b) opt-in switch per save | **(a)** |
| FD4 | Should carts be worse than porters off-road? | (a) yes, clear trade-off; (b) carts never worse, only better on roads | **(a)** |
| FD5 | Keep 28 m single-beam bridges as they are? | (a) keep, rate long ones foot-only; (b) shorten the beam limit for new games | **(a)** |
| FD6 | May the player build Strained on purpose (posts in a big hall, no footing on soft ground)? | (a) yes, with the cost shown; (b) refuse placement | **(a)** |

## 10. Limits of this pass

- B2 and E2 were read from uncommitted worktrees; every name from them is [UNVERIFIED at merge].
- I did not trace whether `climbPace` and `climbFatigueRate` are applied to live unit pace; `travelSpeed` shows no slope term, routing does use the slope cost [UNVERIFIED].
- I did not confirm a storey or height concept anywhere in `src/` beyond the files read [UNVERIFIED].
- `waterWorks.windmillSite` exposure is assumed reusable for building exposure from its use in `millPower.ts`; its internals were not read [UNVERIFIED].
- No numbers here were play-tested. Every table is a starting value for `forces/rules.ts`.
