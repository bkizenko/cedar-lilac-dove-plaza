# DESIGN: resource ladder per era, discovery by practice, sectional ships, empire abstraction

Author: Claude design advisor, 2026-11-30. Read-only pass over the repo checkout (`src/game`, `docs/`, `claude/`, `ARCHITECTURE.md`, `AGENTS.project.md`). No code changed, no tests or typecheck run.

## BLUF

1. **No age after Iron adds a resource you have to go and find.** Classical adds none at all; Medieval steel, Renaissance paper and gunpowder are re-processing of goods already in store (gunpowder is a declared stand-in). Proposed ladder: tin as a real map node (Bronze), salt (Iron), silver-lead (Classical), pitch and hemp (Medieval), saltpetre and sulphur (Renaissance).
2. **Discovery becomes one general system for every craft, not a ships feature.** A `Method` is known by people, gained only through events the sim already records (batches, failures, watching, lessons, captives, records, voyages), and sped up by incentives (scarcity, loss, rivalry, patronage). There is no science yield. Books and the academy help a little and only with retention.
3. **Ships are the worked example.** Three ship tables exist today and only one is practice-gated. Replace them with sections joined into a hull plan, with a size envelope that grows only from hulls that were built and came home.
4. **Autopilot is two separate problems.** Attention (stewards, policies, standing orders, reports) can ship on today's maps with no change of simulation tier. CPU (ledger villages) comes after and reuses `docs/WORLD_SCALE_DESIGN.md` section 4.
5. **Ten packages, each for one helper, with a seams package first** so nobody else edits `types.ts`, `persistence.ts`, `sim.ts`, `production.ts` or `knowledge.ts`.
6. **Seven decisions are needed from Boris** (section 7); each has a default so work can start without waiting.

Marking: claims about the code cite a file. Anything I could not check is marked [UNVERIFIED]. Every historical reference is inspiration only and is marked [UNVERIFIED]; I fetched no sources.

Limits of this pass: the brief names `shipHulls.ts`, dockyards and a drydock building. None exists in the checkout; `drydock` is a port work in `navalClasses.ts`. The project docs listed for the session (status, requests, ledger, specs) are not in the repo's `claude/` folder and I could not read them.

---

## 1. Ages: audit and resource ladder

### 1.1 What each age adds today

Sources: `constants.ts` (`AGES`, `AGE_COST`, `AGE_STAT`, `AGE_CHOICES`, `BUILDINGS`, `UNITS`), `advancement.ts`, `bronze.ts`, `masonry.ts`, `coinage.ts`, `regionalGoods.ts`, `lateAgeRules.ts`, `lighting.ts`, `tradeFleet.ts`, `governance.ts`, `wonderDefs.ts`, `rivalOperations.ts`. This replaces the audit in `claude/PLAN-future-2026-11-15.md` section 6, which predates tin, bronze, masonry, steel, paper and gunpowder.

| Age | New raw resource on the map | New chains and goods | Buildings | Units | Other | Verdict |
|---|---|---|---|---|---|---|
| Stone (0) | food, wood, stone, clay, fibre, hides, wild animals | fibre, pottery, hides, cereal, bread, brewing, dairy, preservation, charcoal, sled to cart, housing; hulls by practice (`boatClasses.ts`) | about 37 of 48 types | worker, leader | raft, dugout; band council | Rich |
| Bronze (1) | copper extraction opens (`mining.ts:98`) | tin ore to tin to bronze to blades; coins from copper; olive oil and wine by climate; charcoal light | forge, watchtower, stables, vineyard, press, great cistern | spearman, archer, swordsman | sailboat; 3 governments, 6 policies; 5 wonders; rivals cast bronze | Rich |
| Iron (2) | iron extraction opens | bloom and consolidation; lime and dressed stone (facing, +25% hit points) | stone wall | hoplite | trading ship; oligarchy, republic, law code; 12 wonders | Adequate |
| Classical (3) | **none** | **none** (oil lamps burn existing olive oil) | temple, market, watermill | pikeman | merchantman; aristocracy, 2 policies; 9 wonders | **Thin** |
| Medieval (4) | **none** | steel and steel blades from bloom plus charcoal | keep, moat, windmill | cavalry | cog; 2 governments, 2 policies; 3 wonders; rival steel | **Thin** |
| Renaissance (5) | **none** | paper from cloth, books (speed bonus up to 12%, doubled by academy), gunpowder from charcoal, straw and bone | academy | arquebusier | galleon; 2 governments, 2 policies; 3 wonders | **Thin** |

Three structural findings:

- **Tin is not on the map.** `holdsTinLode` is a seeded yes or no per rival society; the player never holds one (`bronze.ts`). Tin reaches the player only by trade. Good pressure, but nothing to explore for or fight over.
- **The main reward for advancing is `AGE_STAT`** (1, 1.1, 1.22, 1.35, 1.5, 1.68 on hit points and damage) plus one binary pick. That is a number, not a mechanic.
- **Gunpowder admits it is a placeholder**: "Saltpetre and sulphur sources are not modelled" (`lateKnowledge.ts`).

### 1.2 Proposed ladder for the existing eras

Rule for every row: one located resource, one chain, one trade good, one new pressure, one rival behaviour. All follow the repo's physical-goods rules (paid batches, a carrier, delivery, nothing minted).

| Age | Resource (where it sits) | Chain | Trade good | New pressure | Rival behaviour | Inspiration |
|---|---|---|---|---|---|---|
| Stone | No addition. Optional later: obsidian or flint at volcanic or chalk geology for tool edges | n/a | n/a | n/a | n/a | Obsidian exchange networks [UNVERIFIED] |
| Bronze | **Tin as a physical lode** on a small seeded number of sites, biased to uplands and other landmasses; keep the per-society flag for old saves | existing `smeltTin`, `castBronze` unchanged | tin ore, ingots (already in `tradeNeeds.ts`) | you must find it, trade for it or take it | lode holders ration tin to enemies; non-holders send expeditions and raid ore carriers | Long-distance tin routes [UNVERIFIED] |
| Iron | **Salt**: brine springs inland, salt pans on flat arid coast, rare rock salt | pan or boil (fuel) to salt; salt plus meat or fish to salted rations with long life | salt loaves | preserved food limits how far armies march and ships sail; herds need salt | tolls on salt routes; fights over springs | Hallstatt salt mining, Roman salt roads [UNVERIFIED] |
| Classical | **Silver-bearing lead ore** at upland lodes | smelt to lead, cupel to silver (heavy fuel use, lead loss); silver coin replaces copper coin for large payments; lead sheet for cisterns, aqueduct joints and hull sheathing | silver coin, lead pigs | paying governors, standing army and hired crews in coin; a realm without silver pays in grain and its delegation costs more | hires mercenaries, bribes your governors, seizes mines | Laurion silver and the Athenian fleet [UNVERIFIED] |
| Medieval | **Pitch and hemp**: resinous pine stands (biome-local) and a hemp field crop | tar kiln to pitch; hemp to heavy rope and sailcloth | tar barrels, cable | hulls past a certain length leak without caulking; big rigs need heavy rope; unmaintained hulls rot | embargo on naval stores; burning tar kilns in raids | Baltic naval stores trade [UNVERIFIED] |
| Renaissance | **Saltpetre and sulphur**: nitre beds fed by pen dung, straw and ash (a curing batch like charcoal); sulphur at volcanic or hot-spring geology | real gunpowder replaces the stand-in recipe; cast bronze guns (renews tin demand) | saltpetre, powder kegs | stone walls stop being enough; magazines are a target and a fire risk | siege guns, raids on powder stores | Nitre beds and saltpetre collectors [UNVERIFIED] |

Why these five: each one feeds a system that already exists (preservation, coinage, governance, naval, siege), each is geographically uneven so trade and expeditions matter, and each is the missing input for a method family in section 2.

Also recommended: stop growing `AGE_STAT` after Iron for new games (decision D3). Let steel, armour, salt rations and powder carry the difference.

### 1.3 Later eras (sketch only, later phase)

Same rule, one located resource per era. Industrial: coal seams (coke, steam, rail; pressure is fuel and smoke). Electric: oil and rubber (power as a measured flow like the watermill; pressure is fuel supply lines). Information: silicon and rare earths (pressure is supply-chain reach). Orbital: propellant and light alloys (pressure is launch mass). Sea and space structures are covered by the ship model in 3.6. The era table in `PLAN-future` section 2 stands; nothing here contradicts it.

---

## 2. Discovery: one model for every technology and process

### 2.1 What exists and what is missing

The repo already has most of the evidence plumbing. It is bespoke per topic and still sits beside hard age gates.

| Exists | Where |
|---|---|
| Stages need, observation, experiment, proven, adoption; "No generic science queue" | `knowledge.ts` |
| Provenance kinds observed, experimented, demonstrated, taught, inherited, traded, captured, recorded, unrecorded | `knowledgeEvidence.ts` |
| Society practice per recipe: batches, failed batches, makers | `productionPractice.ts` (`ProductionDemonstration`) |
| Person practice per recipe, with captured and traded sources | `Unit.productionSkills` (`ProductionSkill`) |
| Person skills, 20 of them: aptitude, mastery, forgetting, teaching within 30 m, village tradition, guild, lapse | `skills.ts`, `skillRuntime.ts`, `docs/SKILLS_MODEL.md` |
| Watching makes a method "partly known" and never grants it | `observedKnowledge.ts` |
| Paid lessons from a foreign maker | `tradedTeaching.ts` |
| A captive's personal methods, usable after integration | `capturedKnowledge.ts` |
| Fired clay method records that can be authored, studied, traded and looted | `methodRecords.ts`, `methodRecordTrade.ts` |
| Frozen evidence from an adopted community | `inheritedKnowledge.ts` |
| Practice thresholds for hulls, sail, cart | `boatClasses.ts`, `sailingRules.ts`, `haulage.ts` |

| Missing | Evidence |
|---|---|
| Hard age gates remain on recipes, mining, units, buildings and trade hulls | `bronze.ts`, `masonry.ts`, `coinage.ts`, `regionalGoods.ts`, `lateAgeRules.ts`, `mining.ts:98`, `tradeFleet.ts` `minAge` |
| No process improvement: recipes are fixed tables; practice gives speed only, capped at +20% | `productionPractice.ts` |
| Failure is counted but teaches nothing | `failedBatches` is never read as an input [UNVERIFIED: I did not trace every reader] |
| No incentives: scarcity, loss and rivalry do not change what gets tried | no such module |
| No shared registry: each topic is its own code (`copperExperiment` flag, `cropTrial`, `boatPractice`) | `knowledge.ts` |
| Rivals advance by age | `lateAgeRules.ts` `tickRivalSteel`, `rivalOperations.ts` |

### 2.2 Principles

1. Knowledge lives in people. A society knows a method while someone alive can do it or a physical record of it survives.
2. Only physical events move knowledge. No points, no queue, no timer.
3. Progress is adjacent. A new method grows from one already in use, in a place whose materials and problems suit it.
4. Failure is evidence. A failed batch after real practice teaches more than one more success.
5. Copying is the normal route. Most societies get most methods from someone else. Copies start worse than the original and improve with practice.
6. Need and reward set the pace. Scarcity, loss, rivalry and patronage raise how often people try.
7. Study helps a little: it slows forgetting and makes copying from records possible. It never produces a method by itself.

### 2.3 Data model

New folder `src/game/methods/`. Pure data plus pure functions; `Game` wiring at the edge, as `governance.ts` does.

```ts
type MethodFamily='field'|'herd'|'metal'|'fibre'|'kiln'|'build'|'heal'|'arms'|'fort'|'navigate'|'hull'|'rig'|'tool'|'record'|'food'|'power';
type MethodDef={
  id:string;                      // 'metal.bloomery', 'field.threeCourse', 'hull.sewnPlank'
  family:MethodFamily; name:string;
  parents:string[];               // at least one must be 'working' in this society
  skill:SkillId; minMastery:number;          // best living practitioner
  evidence:{counter:CounterId;amount:number}[];  // counters the sim already keeps
  needs:{items?:ItemKind[];site?:BldType|PortWork;setting?:SettingId}; // 'openSea','pineStand','hotSpring',...
  incentives:IncentiveId[];       // which pressures apply
  trial:{recipe:ProductionRecipe|HullTrialId}; // a paid prototype batch at a real workplace
  effect:MethodEffect;            // opens recipe ids, building or unit types, ship sections, or bounded parameter changes
  eraHint:number;                 // UI ordering, rival pacing and legacy mapping. Never a gate.
};
type MethodStage='unknown'|'rumour'|'seen'|'trial'|'working'|'refined'|'lapsed';
type MethodState={
  v:1; stage:MethodStage;
  insight:number;                 // 0..1
  ceiling:number;                 // highest insight the channels so far can give (2.5)
  trials:number; failures:number;
  holders:number[];               // unit ids able to do it, cap 16
  provenance:KnowledgeProvenance[]; // existing type, cap 8
  firstAt:number; workingAt?:number; lastPractisedAt:number;
};
// state.methods?: {version:1; teams:Record<string,Record<string,MethodState>>;
//                  problems:ProblemId[];   // up to 3, ranked by the player
//                  bounties:Bounty[]}      // goods held in escrow
```

`MethodEffect` kinds: `openRecipe`, `openBuilding`, `openUnit`, `openSection` (ships), `tune` (a multiplier on fuel, yield, failure rate or work seconds of a named recipe; each bounded in the table and never more than 0.25 from 1).

`refined` is where "tool and process improvements from repeated practice" lands: after a set count of successful uses by a holder above a mastery level, the method's `tune` effect switches on. Quality stays a time or loss multiplier, in line with the skills model's rule that effects never add goods.

### 2.4 Triggers

No tick invents anything. Insight changes only inside hooks at call sites that already exist:

| Event | Existing call site | Gain |
|---|---|---|
| Successful batch of a parent method | `recordProductionPractice` | small, scaled by maker mastery |
| Failed batch after at least a few successes | same, failure branch | larger, once per failure, bounded |
| Loss in use (hull sunk, wall breached, crop failed, patient died) | `seaStorms.ts`, `hullLossRecovery.ts`, siege, `cultivation.ts` | larger, tagged to the family |
| Useful delivery by the new thing | `recordWaterCargoDelivery`, production delivery | confirms `working` |
| Watching skilled work | `tickObservedMethods` | up to the observed ceiling |
| Lesson delivered | `recordTradedTeachingDelivery`, `beginProductionLesson` | large |
| Captive integrated | `capturedKnowledge.ts` | holder added |
| Record studied or replicated | `methodRecords.ts` | up to the record ceiling |
| Example artifact studied | `materialStudy.ts` pattern | up to the artifact ceiling |

When `insight` reaches 1, the needs are met and a holder of `minMastery` is free, the method appears as a proposed trial in the knowledge panel (same `KnowledgeTopic` shape, same "blocked reason" line). The trial is a paid production project. Its outcome is seeded: `hash32(seed, team, methodId, trials)` against a chance built from mastery, incentives and whether a working example has been seen, clamped 0.15 to 0.9. Failure spends the inputs, records the failure and raises insight for the next attempt. Success sets `working` and makes the maker the first holder.

Lapse: when no holder is alive and present and no record or book of the method is in a store, the stage becomes `lapsed` after a grace window. Insight falls to 0.6, so relearning is quicker than first learning. Buildings and goods already made stay. This extends the existing "X is fading" lapse in `skillRuntime.ts` from a speed penalty to real loss (decision D2).

### 2.5 Channels

| Channel | Existing code | Insight ceiling | Notes |
|---|---|---|---|
| Own practice and failure | `productionPractice.ts` | 1.0 | slow without incentives |
| Watching | `observedKnowledge.ts` | 0.4 | reaches `seen` only |
| Example in hand (bought, looted, captured) | `materialStudy.ts`, `stolenCargo.ts` | 0.6 | needs a holder of the parent method; may consume the example |
| Physical record or book | `methodRecords.ts`, `book` item | 0.8 | someone must study and replicate |
| Paid lesson, hired master, learner sent abroad | `tradedTeaching.ts`, `willingMigrants.ts` | 1.0, trial chance raised | the teacher must hold it; a society may refuse to teach rivals |
| Captured craftsman | `capturedKnowledge.ts` | holder directly | only after integration; can escape or be ransomed |
| Adopted community | `inheritedKnowledge.ts` | holder directly | frozen at handover |

Who you send matters. A trade party can obtain a lesson, a record or a hired master only when its trader has enough `trading` mastery to get the offer and a member has enough mastery in the method's own skill to follow the work. A low-skill party can only buy goods. This is the "advanced traders and skilled people" requirement stated as one rule for every family.

### 2.6 Incentives

Pure functions of live state, each 0 to 1. The multiplier on insight gain and on trial chance is `1 + sum(weight x value)`, capped at 3.

| Incentive | Read from | Example |
|---|---|---|
| Scarcity | stock versus use of the inputs of the method in current use | tin unobtainable raises iron trials |
| Loss | recent losses tagged to the family | hulls lost to storms raise sturdier-hull trials |
| Rivalry | a hostile or competing neighbour is seen using it | their pikes raise your pike trials |
| Market pull | unmet demand in `tradeNeeds.ts` for the output | neighbours want cloth |
| Patronage | a player bounty in escrow, paid to the maker on success | prize for a hull that completes a set voyage |
| Problem board | the family is linked to one of the player's ranked problems | "ships keep sinking" |
| Slack | food reserve above the floor (the test crop trials already use) | surplus frees hands |

### 2.7 How the player nudges it

Every nudge costs goods or people. None is a research order.

1. **Problem board**: rank up to three practical problems. This is the "player prioritises practical problems" rule in `AGENTS.project.md`.
2. **Trial bench**: mark a workshop slot for trials. It spends real inputs on proposed trials when a holder is free.
3. **Apprentices**: set apprentice places per master; uses `beginProductionLesson`.
4. **Patronage**: put goods in escrow as a bounty for a named outcome.
5. **Learning expedition**: send a skilled person with a trade party to stay at a foreign workshop or port. They come back a holder, or do not come back.
6. **Hire, ransom or capture a master**: through migrants, diplomacy and captivity as they exist.
7. **Buy and study an example**: acquire the artifact and give it to a master.
8. **Records and academy**: author records of working methods; books and the academy slow lapse and add one more concurrent trial. That is all "research" does.

### 2.8 The same model across domains

Each family uses 2.3 to 2.7 unchanged. The table gives the counters that feed it, example methods, the usual copying route, and the real-world pattern the design imitates. Every history note is from general knowledge and is [UNVERIFIED].

| Family | Counters that feed it | Example chain of methods | Usual copying route | How it really went [UNVERIFIED] |
|---|---|---|---|---|
| Agriculture (`field`, `herd`) | harvests, failed crops, soil tiring, draught seconds (`cultivation.ts`, `farmingProgress.ts`, `draftTraction.ts`) | seed selection, fallow, manuring, ard, heavy plough, two-course, three-course, terracing, irrigation | seed and stock carried by migrants and traders; watching a neighbour's fields | Crops and methods spread slowly along similar latitudes and soils; rotation systems arose regionally over many generations of trial, not by invention at one place |
| Metallurgy (`metal`) | smelting and forging batches, failed batches, fuel used (`copperMetallurgy.ts`, `bronze.ts`, `ironMetallurgy.ts`) | native copper working, ore smelting, alloying, bloomery, shaft furnace, carburising, casting moulds, cupellation | itinerant and captured smiths; ingots and finished blades as examples | Smelting know-how moved with smiths; iron spread fast once tin routes failed in the eastern Mediterranean; furnace designs stayed regional |
| Textiles (`fibre`) | spinning and weaving batches (`textiles.ts`, `fibre.ts`, `sheep.ts`) | hand twist, spindle whorl, warp-weighted loom, horizontal loom, felting, fulling, dyeing | marriage and household moves; cloth as example; captured weavers | Loom types are strongly regional; silk production left China through smuggled eggs and moved craftsmen |
| Ceramics (`kiln`) | forming, drying and firing batches, breakage (`pottery.ts`, `charcoal.ts`) | pit firing, updraft kiln, slow wheel, fast wheel, glaze, tile and brick, lime burning | potters moving; pots as example; kiln seen at a visit | Wheel and kiln spread unevenly; glazes were found by firing accidents and guarded by workshops |
| Building (`build`, `fort`) | completed and collapsed work, repairs, breaches (`construction.ts`, `masonry.ts`, `buildingMaintenance.ts`, `fortifications.ts`) | post and thatch, timber frame, dry stone, lime mortar, dressed ashlar, arch, vault, angled bastion | hired master builders; seeing a standing example; captured engineers | Master masons travelled between sites; fortification answered each new siege method, then spread by hired engineers |
| Medicine (`heal`) | recoveries and deaths under care, births (`healthRisk.ts`, `waterQuality.ts`). Needs a healing mechanic first; `SKILLS_MODEL.md` says none exists | wound cleaning, splinting, herb lore, quarantine, clean water rules, midwifery | healers moving; written recipes | Mostly local trial and custom with slow, uneven transmission through texts; much of it wrong for a long while. The game should allow methods that do little |
| Warfare (`arms`) | fights survived and lost, drill seconds, weapon batches (`warfare.ts`, `weaponFamilies.ts`, `combatDoctrine.ts`, `formations.ts`) | spear line, shield wall, pike block, composite bow, stirrup riding, siege ram, firearms drill | fighting against it (loss incentive); mercenaries; captured arms and deserters | Tactics were copied from enemies after defeats; mercenaries carried drill between states |
| Navigation (`navigate`) | water metres, open-sea metres, voyages returned, hulls lost (`boatPractice.ts`, `seaExploration.ts`, `seaStorms.ts`) | coast piloting, seasonal wind lore, star steering, sounding lead, written sailing directions | hired pilots; sailing with a partner's crew | Pilot knowledge was personal, oral and regional, and hired by the voyage |
| Hulls and rigs (`hull`, `rig`) | section 3 | section 3 | section 3 | section 3 |
| Tools and power (`tool`, `power`) | tool wear and breakage, mill batches (`workTools.ts`, `farmTools.ts`, `millPower.ts`, `haulage.ts`) | hafted axe, metal edge, saw, wheel and axle, rotary quern, water wheel, windmill, gearing | tools as examples; millwrights hired | Mills spread through millwrights and landlords who paid for them; local variants matched local streams and winds |
| Writing and records (`record`) | records authored, studied, replicated (`methodRecords.ts`), coin batches, paper batches | tally tokens, incised clay records, ledgers, paper, bound books, printing | scribes trained by scribes; captured or bought records | Writing began as accounting and spread with administration and trade; papermaking moved west through captured or migrant papermakers |
| Food keeping (`food`) | spoilage recorded, preservation batches (`foodPreservation.ts`, `brewing.ts`, `dairy.ts`) | drying, smoking, salting, fermenting, cheese, cellaring | household moves; traded foods as example | Regional by climate; found by spoilage and accident |

Two consequences for content work: every new chain in section 1.2 is written as two or three `MethodDef` rows plus recipes, not as an age gate; and the existing bespoke topics (copper prototype, crop trials, hull practice, sail, cart) become method rows that read the same saved counters.

### 2.9 Ages under this model

The `age` number stays for governance, music, UI and old saves. In a game with `state.methods`, a recipe, unit, building or section opens when its method is `working`; `eraHint` equals the old minimum age so content order is unchanged. Advancing an age keeps today's reserve and building checks and adds "a set number of that era's methods working" (decision D1). In a game without `state.methods`, every existing age gate applies exactly as today.

### 2.10 Rivals

Each rival holds the same `MethodState` map, updated on its existing coarse reviews. Each society gets one or two seeded home methods early, from its geography and seed, so neighbours differ and there is something to copy. Pace is `eraHint` scaled by `rivalCompetence.ts` economy. Rivals copy too: they watch at trade contact, send learners, poach masters, refuse lessons to enemies and embargo inputs. `tickRivalSteel` and the bronze and hoplite gates in `rivalOperations.ts` read method state instead of age when it is present.

### 2.11 Save compatibility

- `state.methods` is optional. Absent means the feature is off and legacy gates apply. New games switch it on through a world option, like `skillsVersion`.
- Validation follows `sanitizeGovernance`: unknown method ids are dropped, bad numbers clamped, never a fatal load error.
- `SAVE_VERSION` stays 17.
- Optional opt-in migration for old saves: `migrateLegacyMethods` sets `working` with provenance `unrecorded` for every method whose legacy gate is already met (age at or above `eraHint` and recorded batches, or a proven hull class).
- New person fields are optional and reuse `Unit.productionSkills` where possible.

### 2.12 Headless tests

`claude/PERF-recommendations.md` records that the node sim runs far below real time, so tests inject events on fixtures instead of soaking. Files go in `scripts/` and run under `scripts/game-loader.mjs` like the existing `ages-*.test.mjs`.

| Test | Asserts |
|---|---|
| `methods-defs` | the parent graph has no cycle; every legacy-gated recipe, unit, building and hull has a method; `eraHint` equals the old minimum age |
| `methods-no-science` | with an academy, books and zero practice events over many sim-years, no stage changes |
| `methods-practice` | injected batches raise insight monotonically; no trial is offered below 1; inputs paid equal outputs plus recorded loss |
| `methods-failure` | on a seed that fails the first trial, insight afterwards is higher and the next chance is higher |
| `methods-channels` | watching never passes `seen`; a lesson reaches `trial`; an integrated captive makes it `working` only once materials and site exist; each ceiling holds |
| `methods-party-skill` | a low-skill trade party gets goods only; a skilled party gets a lesson |
| `methods-incentives` | same seed with and without scarcity: the trial comes sooner with it; multiplier never above 3 |
| `methods-lapse` | removing all holders lapses the method; a stored record prevents it; relearning needs less insight |
| `methods-determinism` | two runs of one seed give identical `state.methods` JSON |
| `methods-save` | round trip; a save without the field loads and all existing `ages-*` tests pass unchanged |
| `methods-rivals` | rivals with different home methods diverge; at least one transfer by contact in a scripted scenario |

---

## 3. Case study: ships

### 3.1 Today

| Table | File | Gate | Problem |
|---|---|---|---|
| `BOAT_CLASSES`: river ferry, scout canoe, freight punt | `boatClasses.ts` | water metres, loaded metres, goods delivered; a prototype must make a real delivery before another is built | the right pattern, three hulls only |
| `SHIP_DESIGNS`: war canoe to great galley, seven designs | `navalClasses.ts` | port works, materials and the base hull's practice (`commissionIssue` in `navalFleet.ts`) | a great galley needs no more experience than a punt |
| `SHIP_CLASSES`: raft to galleon, seven trade hulls | `tradeFleet.ts` | `minAge` and port tier | pure age gate; carries a `parts` list (hull, sail, oars, deck, second mast) that already hints at sections |

Also present: sail rig fitted to a hull after rowing practice (`sailingRules.ts`), port works with tiers (`navalPorts.ts`), a 12-hull cap per society (`navalFleet.ts`).

### 3.2 Hulls as joined sections

New folder `src/game/ships/`.

```ts
type Slot='keel'|'shell'|'propulsion'|'rig'|'steering'|'deck'|'hold'|'fighting'|'fittings';
type SectionDef={
  id:string; slot:Slot; name:string;
  method:string;                 // a MethodDef id that must be 'working'
  lengthM:number; beamM:number; draftM:number;
  hp:number; seats:number; crew:number; cargo:number;
  speed:number; seaworthiness:number;        // multipliers
  cost:{wood:number;stone:number;cordage:number;copper:number;items?:ItemStock};
  workSeconds:number; yard:PortWork[];        // port works the yard must have
  maxPerHull:number;
};
type HullPlan={id:string;name:string;sections:string[];medium:'water'|'underwater'|'orbit';
  origin:{team:number;at:number;designerId:number;copiedFrom?:{team:number;planId:string}};
  record:{launched:number;returnedLoaded:number;lost:number}};
type HullBuild={planId:string;dockId:number;index:number;progress:number;builderIds:number[];
  paid:ItemStock&{wood:number;stone:number;copper:number};phase:'laying'|'building'|'fitting'|'trial'|'paused'};
```

`deriveHull(sections)` is pure and returns the stats the sim uses now (seats, hit points, speed, hold, armour, ram, boarding, missiles, minimum crew, envelope). Compatibility rule and first test: canonical plans for the three `BOAT_CLASSES` and seven `SHIP_DESIGNS` derive exactly today's numbers. A boat with no `planId` keeps its `hullClass` and behaves as now, so no migration is needed.

### 3.3 Growing by trial

- **Shipwright as a person.** Add skill `shipwright` to `SKILL_IDS` (optional per-person entries, so saves are unaffected). Plans known and hulls launched sit on the person.
- **Size envelope.** A yard may lay a hull up to 1.25 times the length of the longest hull its master has launched that came home loaded. Between 1.25 and 1.5 it is allowed as a risky build with a seeded defect (leaks, lower seaworthiness) found on the sea trial. Each proven hull moves the envelope. Tuning numbers [UNVERIFIED].
- **New sections come from use.** Loaded metres in dugouts plus cordage feed `hull.sewnPlank`. Hulls lost in open water feed deeper keels and decks. Upwind metres under a square sail feed a fore-and-aft rig. Hull rot recorded at service feeds `caulk.pitch`, which needs the Medieval pitch of section 1.2. Bronze feeds a ram; real gunpowder and cast guns feed a gun deck.
- **A sea trial is the proof.** As with today's prototype rule, a new plan counts only after a loaded return.

### 3.4 Regional lines

Seed each coastal society's ship tradition from its home water, using `coastFingerprint.ts` and `deepWater.ts`: river and marsh lean to punts and barges, sheltered sea to oared hulls, open coast to keeled sailing hulls, island chains to outriggers. A tradition lowers the evidence needed for its own sections and raises it for others. Two neighbours then hold different good answers and each has something worth copying. Inspiration: Mediterranean shell-first and northern lap-strake traditions meeting and merging late; Austronesian outriggers [UNVERIFIED].

### 3.5 Copying ships

| Route | Rule |
|---|---|
| Foreign hull moored at your dock, or yours at theirs | a shipwright nearby reaches `seen` for its sections (ceiling 0.4) |
| Captured hull (capture exists in `navalFleet.ts`) hauled out on a slipway and taken apart | ceiling 0.6; the hull is consumed |
| Hired or captured foreign shipwright | becomes a holder; needs your yard works and materials |
| Learner sent on a partner's voyage or to their yard | returns a holder of what was practised |
| Trade party quality | per 2.5: no skilled trader and no shipwright aboard means goods only |

Trade hulls: `bestShipClass` picks the best proven plan whose hold meets the class cargo and whose yard tier is met, instead of `minAge`. Without `state.methods` it uses `minAge` as now.

### 3.6 Building in sections, from dugout to later eras

| Stage | How a hull is built | Uses |
|---|---|---|
| A, now | one section, one maker at a dock bench | existing `hullOrder` in haulage projects |
| B, existing eras | keel laid on a slipway, sections in order, several builders, one hull per slip, then fitting-out afloat | `slipway`, `drydock` works; the one-commission-per-dock rule |
| C, late existing eras | sections made at the same time in separate shops beside the yard, hauled in and joined; throughput is the number of shops; needs a `tool.standardParts` method | Venetian Arsenal as inspiration [UNVERIFIED] |
| D, later eras (sketch) | steel blocks built in halls and joined in a dock | prefabricated wartime cargo ships as inspiration [UNVERIFIED] |
| E, later eras (sketch) | aircraft carrier: hull blocks plus flight-deck and hangar sections, aircraft as a cargo kind. Underwater base: pressure-hull sections, no propulsion, anchored to a seabed cell (`medium:'underwater'`). Space station: pressure modules lifted as cargo by a rocket (a propulsion section) and joined in orbit (`medium:'orbit'`). Spaceship: the same joined modules with a drive section | the same `SectionDef`, `HullPlan`, `HullBuild` |

The claim is that one data model (sections, slots, joins, medium) carries all of it. Stages D and E are not designed further here.

### 3.7 Ship tests

`ships-derive-legacy` (ten legacy designs reproduce exactly), `ships-envelope` (cannot lay beyond 1.5; a risky build draws a seeded defect; a loaded return widens the envelope), `ships-section-method` (a section is refused while its method is not `working`), `ships-copy` (ceilings per route; a taken-apart hull is removed), `ships-build-conservation` (goods paid per section equal the plan cost; a paused build keeps what was paid), `ships-save` (round trip; boats without `planId` unchanged), and the existing `boat-classes`, `ages-late-ships` and naval tests unchanged.

---

## 4. Abstraction ladder: village, region, realm

### 4.1 Two problems, two stages

| Problem | Fix | Needs |
|---|---|---|
| Attention: too many villages to run by hand | stewards, policies, standing orders, reports | nothing new in the sim; works on today's maps |
| CPU and memory: too many entities | ledger villages, later regional rows | the tier rules already written in `docs/WORLD_SCALE_DESIGN.md` section 4 |

Ship the first before the second. The first is also the test bed that tells us which rates the second must reproduce.

### 4.2 What exists

- `governance.ts`: governments allow 0 to 6 governors; a governor is a person tied to a town hall; the effect today is up to 6% faster work within 90 m plus legitimacy and tax terms; quality comes from `leading` mastery. Policies are realm-wide multipliers.
- `focusModes.ts`: one global automation switch (crafting or war footing) that never overrides a player order.
- `strategicDirector.ts`: rivals choose a posture from measured needs in fixed windows. This is a steward brain already.
- `seasonReports.ts`, `villageWorkload.ts`, `commandGateway.ts`, `waystations.ts`, `caravanRoutes.ts` (`planCaravan`).
- `docs/WORLD_SCALE_DESIGN.md` sections 4 and 5: tiers T0, T1, T2, conservation rules, steward and governor roles in outline. This section turns that outline into interfaces and fits it to `governance.ts`.

### 4.3 The ladder

| Level | Unit | Who runs it | Player sees |
|---|---|---|---|
| Person, building | entity | job system, direct orders | everything |
| Village | a town hall and its footprint | player, or a steward under a policy | panels as today |
| Region | up to six halls round a seat | a governor (existing appointment) | one card: stocks, people, threat, open decisions |
| Realm | all regions | player; realm policies as today | realm map, digest, decisions |

A region is a cluster of halls round a seat, chosen by the player or by nearest seat. The fixed 1,024 m squares of the world-scale design are for wild land on bigger maps later; today's largest world (4,160 m, `worldOptions.ts`) would hold only sixteen of them.

Layers open with government: a band council appoints nobody, so the early game is unchanged. More villages than governor places run on standing orders only. That is a real reason to change government as the realm grows.

### 4.4 Interfaces

New folder `src/game/realm/`.

```ts
type Scope={kind:'village';hallId:number}|{kind:'region';regionId:number}|{kind:'realm'};
type Good=ResKind|ItemKind;
type StewardPolicy={
  v:1; scope:Scope; paused:boolean;            // paused while the player takes over
  stance:'grow'|'hold'|'fortify'|'specialise';
  weights:{food:number;build:number;defence:number;trade:number;craft:number;learn:number}; // sum 1
  reserves:Partial<Record<Good,number>>;         // keep at least this much
  foodSeasons:number;                           // keep this many seasons of food
  exports:{good:Good;above:number;to:'seat'|'realm'|number}[];
  speciality?:SkillId|MethodFamily;
  spendCap:Partial<Record<ResKind,number>>;     // per season
  allow:{build:boolean;levy:boolean;foreignTrade:boolean;trials:boolean};
  threat:'fortify'|'levy'|'evacuate'|'ask';
};
type Condition=
  {k:'stockBelow';good:Good;amount:number}|{k:'foodSeasonsBelow';n:number}|{k:'threatAbove';level:number}|
  {k:'idleAdultsAbove';n:number}|{k:'season';is:0|1|2|3}|{k:'buildingDamaged'}|{k:'methodLapsing';family:MethodFamily}|
  {k:'all';of:Condition[]};
type Action=
  {k:'requestCaravan';good:Good;amount:number;from:'nearestSurplus'|number}|{k:'build';type:BldType;max:number}|
  {k:'setFocus';mode:FocusMode}|{k:'callLevy';fraction:number}|{k:'holdTrial';family:MethodFamily}|
  {k:'assignApprentices';skill:SkillId;n:number}|{k:'alert';severity:Severity};
type StandingOrder={id:number;scope:Scope;when:Condition;then:Action;cooldownSeconds:number;enabled:boolean;lastFiredAt?:number;fired:number};
type Severity='info'|'notice'|'decision'|'alarm';
type Report={id:number;at:number;scope:Scope;severity:Severity;cause:string;text:string;
  jump:{x:number;z:number};orderId?:number;options?:{id:string;label:string}[];expiresAt?:number};
type Intent={scope:Scope;command:string;args:unknown;cost:Partial<Record<ResKind,number>>;why:string};
```

Steward loop, `tickStewards(g)`:

1. At most one village is reviewed per sim step, in rotation, on the window pattern of `DIRECTOR_RULES`.
2. Measure needs with the same inputs `strategicDirector.ts` uses, blend with the policy weights, evaluate standing orders.
3. Produce at most eight `Intent`s. Each goes through the same command path as a player click (`engineDispatch.ts`, `commandGateway.ts`) with an issuer tag, so ownership, cost and feasibility checks are unchanged.
4. An accepted intent writes an `info` report. A refused or over-cap intent writes a `decision`.
5. Never touch a person with a direct player order, a job lock or a paid task. This is the `focusModes.ts` rule.

Governor quality (`governorQuality`) sets how often reviews run and, by seed, what share of intents is missed or misplaced. No governor means standing orders only and no building. Pay in coin once silver exists (section 1.2). Loyalty and skimming are cut for now.

Steward building needs a layout source. Rivals already place buildings (`rivalConstruction.ts`). How separable that code is from rival team ids is [UNVERIFIED] and is the main risk of package P6; the fallback is that stewards only extend and repair, and the player places new kinds.

### 4.5 Reports and alerts

- A village report goes to its region. Inside the policy and spend cap, the governor handles it and it is filed as `info`. Outside, it becomes a `decision` for the player.
- The player is interrupted only by `decision` and `alarm`. Reports with the same `cause` merge. Interrupting items are capped per season; extra ones wait in the list.
- One digest per season per region, built by extending `seasonReports.ts` samples to be per hall.
- Every report has a camera jump and, where an order caused it, a link to that order.
- Storage: ring of 256 in `state.realm.reports`.

### 4.6 Dropping into detail

- Clicking a village on the realm map or a report jumps the camera there.
- "Take over" sets `policy.paused` for that hall. Leaving it unpaused resumes the steward after a short dwell, so a passing camera changes nothing.
- A direct order always wins over the steward for that person or building.
- Once ledger villages exist, the jump promotes the village first; the realm card shows the ledger until entities are placed.

### 4.7 Ledger villages (CPU stage)

Tier rules, conservation invariants, hysteresis and look-ahead promotion are as written in `WORLD_SCALE_DESIGN.md` 4.3 and are not repeated. Additions:

```ts
type VillageLedger={v:1;hallId:number;team:number;since:number;transferSeq:number;
  people:{bands:number[];roles:Record<string,number>};    // counts
  named:number[];                                          // unit ids never folded into counts
  skills:Partial<Record<SkillId,[hands:number,meanMastery:number,masters:number]>>;
  holders:Record<string,number>;                           // method id -> count of holders
  stock:{res:Record<ResKind,number>;items:ItemStock;food:Partial<Record<FoodKind,number>>};
  rates:{recipe:Partial<Record<ProductionRecipe,number>>;gather:Record<ResKind,number>;eaten:number;efficiency:number};
  sight:{x:number;z:number;radius:number}[];               // fog footprint stamped at demotion
};
```

- **Measured rates.** While a village is fully simulated, a recorder keeps its real output per season by recipe and role. A ledger village advances by those rates, times its labour and season, and consumes inputs from the recipe tables. A village on the ledger does what it was actually doing, so there is no free multiplier to exploit by moving the camera.
- **Who stays an entity.** Rulers, governors, commanders, method holders at the cap, and anyone the player named or pinned.
- **Buildings and fields stay as building records.** Only people, animals and carried loads fold into counts.

### 4.8 Grids

| Grid | Today | Under this design |
|---|---|---|
| Nav | `walkCells(size)`: 520 cells up to 2,080 m, then about 4 m cells capped at 1,300 (`gridScale.ts`) | unchanged; ledger villages do no pathing |
| Fog | `fowCells(size)`: 192 up to 2,080 m, capped at 1,024 | a ledger village keeps the sight disks stamped at demotion, refreshed at each review; nothing new is revealed |
| Rival memory | 32 by 32 coarse cells (`rivalDevelopment.ts` `rivalKnows`) | the same coarse grid draws the realm map |
| Influence, flow fields, trails | fine cells with caps | computed only round fully simulated villages; ledger villages hold their last border |
| Routes | corridors and waystations | a hall-to-hall graph: edge length from one path search when the link is made, cached, recomputed when a bridge or terrain edit touches it; caravans between ledger villages are records with a progress value on an edge |

### 4.9 Budget on an 8 GB Mac

Known figures: at most 3 sim steps per frame inside a 10 ms wall budget (`PERF-recommendations.md`); a fresh village saves at about 1.0 MB, mostly trees (same file); the world-scale design estimates a cap of 600 to 900 fully simulated entities [their estimate, not measured].

Targets for this design [UNVERIFIED tuning, to be measured by a budget test in the style of `scripts/bigger-maps-budget.test.mjs`]:

| Item | Budget |
|---|---|
| Fully simulated entities | fixed cap near 700; promotion waits when it is full |
| Steward work | one village review per sim step, at most eight commands per review |
| Ledger advance | arithmetic only; every ledger village each step, or in rotation above 64 villages |
| One ledger | at most 4 KB saved; 64 villages is about 256 KB |
| Reports | 256 kept |
| Promotion | rate-limited per frame, named people and buildings first |

Saves get smaller as villages move to ledgers, because folded people leave `units`.

### 4.10 Save format

```ts
state.realm?: {version:1;
  regions:{id:number;seatHallId:number;hallIds:number[];name:string}[];
  policies:StewardPolicy[]; orders:StandingOrder[]; reports:Report[];
  ledgers:VillageLedger[];                       // empty until the CPU stage
  routes:{a:number;b:number;metres:number;rev:number}[];
  transfers:{seq:number;at:number;hallId:number;dir:'fold'|'unfold';people:number}[]; // last 64
  nextId:number};
```

Absent means off. `SAVE_VERSION` stays 17. `validRealm` drops records that point at missing halls or people and never rejects the save. Existing `state.governance` is untouched; a region's governor is read from it by seat hall id.

### 4.11 Realm tests

| Test | Asserts |
|---|---|
| `realm-steward-commands` | a `grow` policy with a food floor makes the steward issue a farm build through the gateway; spend cap never exceeded in a season |
| `realm-player-wins` | no steward command reaches a person with a player order or job lock; a paused policy issues nothing |
| `realm-orders` | each condition and action kind fires once per cooldown; disabled orders never fire |
| `realm-reports` | same-cause reports merge; the interrupt cap holds; every report's jump is inside the map |
| `realm-governor-limit` | a band council delegates nothing; villages beyond the governor count get standing orders only |
| `realm-conservation` | random fold and unfold sequences keep head count and every good exact |
| `realm-rate-match` | one village run for a season fully simulated and on the ledger ends with stocks inside a stated tolerance |
| `realm-determinism`, `realm-save` | same seed gives the same `state.realm`; round trip; a save without the field is unchanged |
| `realm-budget` | step time with eight steward villages stays inside a stated margin of the baseline |

---

## 5. Implementation packages

Ordered. One helper each. No two packages list the same file.

| # | Package | Files it owns | Depends on |
|---|---|---|---|
| P0 | **Seams.** Optional fields and one-line hooks only, no behaviour: `methods?`, `realm?`, boat `planId?`; validator, tick and knowledge-topic hooks; an extension registry so new items and recipes register from their own files | `types.ts`, `persistence.ts`, `sim.ts`, `knowledge.ts`, `production.ts`, `skills.ts` (add `shipwright`), `worldOptions.ts` | none |
| P1 | **Method core.** Definitions, state, insight, trial, incentives, lapse, legacy mapping and migration; method rows for every existing gated recipe, unit and building | `src/game/methods/{defs,state,insight,trial,incentives,lapse,legacy}.ts`; `scripts/methods-{defs,no-science,practice,failure,incentives,lapse,determinism,save}.test.mjs` | P0 |
| P2 | **Method channels and nudges.** Adapters over watching, lessons, captives, records, examples; party-skill rule; problem board, bounties, trial bench, learning expedition | `src/game/methods/{channels,party,patronage,expedition,problems}.ts`; `scripts/methods-{channels,party-skill}.test.mjs` | P1 |
| P3 | **Ladder A: tin node, salt, silver-lead.** Node placement, recipes, method rows, trade goods | `src/game/ladder/{tinLode,salt,silverLead}.ts`, `src/game/mapgen/ladderNodes.ts`, `scripts/ladder-a-*.test.mjs` | P0; method rows after P1 |
| P4 | **Ladder B: pitch and hemp, saltpetre and sulphur.** Includes replacing the stand-in powder recipe for new games | `src/game/ladder/{navalStores,nitre}.ts`, `lateAgeRules.ts`, `lateKnowledge.ts`, `scripts/ladder-b-*.test.mjs` | P3 (shares `ladderNodes.ts` by handover, not in parallel) |
| P5 | **Ship sections.** Sections, plans, derivation, envelope, yard builds, copying, legacy plans; trade hull choice | `src/game/ships/*`, `navalClasses.ts`, `boatClasses.ts`, `boatPractice.ts`, `boatKnowledge.ts`, `tradeFleet.ts`, `navalFleet.ts`, `navalPorts.ts`, `scripts/ships-*.test.mjs` | P1, P2 |
| P6 | **Stewards, orders, reports, regions** (attention stage) | `src/game/realm/{regions,policy,orders,steward,reports}.ts`, `governance.ts`, `focusModes.ts`, `seasonReports.ts`, `scripts/realm-{steward-commands,player-wins,orders,reports,governor-limit,determinism,save,budget}.test.mjs` | P0 |
| P7 | **UI.** Methods panel and problem board, yard and plan screen, realm map, policy editor, report list | `src/ui/methods/*`, `src/ui/ships/*`, `src/ui/realm/*` | read models from P1, P5, P6 |
| P8 | **Ledger villages** (CPU stage) | `src/game/realm/{ledger,rates,promote,routes}.ts`, `scripts/realm-{conservation,rate-match}.test.mjs` | P6 |
| P9 | **Rival parity.** Home methods, rival copying, embargo, rival use of ladder goods | `rivalOperations.ts`, `rivalTrade.ts`, `rivalDevelopment.ts`, `rivalMethodRecords.ts`, `src/game/methods/rivals.ts`, `scripts/methods-rivals.test.mjs` | P1, P3 |

Can run side by side after P0: P1, P3 and P6. After P1: P2 and P9. After P2: P5. P7 follows whichever read models are ready. P8 is last.

Later phase, not packaged: Industrial and onward resources, sectional stages D and E, regional rows for wild land, bigger maps.

---

## 6. What to cut

- Obsidian and flint for the Stone Age. Stone is already rich.
- Method quality as extra goods or better items. Keep refinement to time, fuel and loss multipliers.
- Governor loyalty, skimming and rebellion by delegation. Use quality only for now.
- A separate province level between region and realm. Add it only when maps grow.
- Medicine methods until a healing mechanic exists; keep the family as a reserved name.
- Free-form ship designer UI. Ship plans start as fixed lists the yard proposes; the player picks and names.
- Ledger tier for rival societies. Rivals stay as they are until P8 is proven on the player's villages.
- Printing as its own chain. Books already exist; printing can be one `tune` method on `bindBook`.
- Any new "science" building or yield. The academy keeps its small retention role.

---

## 7. Decisions for Boris

Pick one each. The default is what packages will assume unless told otherwise.

| # | Question | Options | Default |
|---|---|---|---|
| D1 | What makes an age advance in new games? | (a) today's reserves and buildings only; (b) those plus a set number of that era's methods working; (c) no button, the age is declared when the methods are working | **(b)** |
| D2 | Can a society really lose a method when its last holder dies with no record? | (a) yes, it lapses and must be relearned faster; (b) no, only slower work as today | **(a)** |
| D3 | Flat age stat multiplier after Iron in new games? | (a) keep growing to 1.68; (b) freeze at the Iron value and let materials carry it | **(b)** |
| D4 | Tin for the player? | (a) trade only, as now; (b) real lodes on the map, rare, biased away from the start | **(b)** |
| D5 | Old saves and the method system? | (a) stay on age gates for good; (b) offer a one-time opt-in conversion | **(a)** now, (b) later |
| D6 | May a steward place new buildings? | (a) yes, any kind the policy allows; (b) extend and repair only, the player places new kinds; (c) never | **(b)** first, then (a) |
| D7 | Which comes first after the seams package? | (a) discovery core; (b) stewards; (c) resource ladder | **(a)**, with (b) and (c) beside it by other helpers |
