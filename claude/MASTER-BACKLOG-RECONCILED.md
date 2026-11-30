# Hearthwild master backlog, reconciled against src

Base: `origin/main` at `eadaf4c` (src identical to `a096809`). Read-only on code; no tsc, no tests run. Every status below comes from reading or grepping `src/` at that commit, not from a doc's own claim. Anything I could not confirm in src is marked [UNVERIFIED].

## BLUF

- Most of what Boris asked for is in src. Of the 11-16 Lane A to F asks, the open ones are: bridges/ferries in a browser, winter idling (Auto work defaults off), per-building storage buffers, painted fields, exploration parties, and several asks the 11-30 status doc never mentions (see section (a)).
- The completion plan (`COMPLETION-PLAN-fable.md`) is stale on at least seven rows. Tin/bronze, lime/dressed stone, steel, paper, gunpowder, hoplite/pikeman/arquebusier, cog/galleon, six Medieval/Renaissance wonders, 2940 m and 4160 m maps with size-derived nav/fog grids, work cues, tool-wear UI and hull art are all on main. Phase 3 "fuller ages" is therefore about breadth and later eras, not about starting from nothing.
- The addendum is wrong that rulers, dynasties, succession, marriage alliances and unrest are "not built": they are built and wired. Quests are the part that is genuinely absent.
- Real gaps with no package anywhere: autonomous exploring (forage/hunt/fish/camp, trace new continents by water), age gating by adopted practice instead of reserves, ships built in sections and later vehicles, quests, the visual-quality pass, disasters and fire, neighbour requests, victory paths beyond conquest, first-person reports, soil rotation, injuries and funerals.
- Limits: the project docs `requirements-ledger.md`, `completion-plan-and-context.md`, `future-backlog-2026-11-13.md`, `HANDOFF-for-any-model-step-by-step.md` and the 11-14/11-15 `requests-*` files are not in the repo, so I could not read them [UNVERIFIED]. The four chat exports (about 1.3 MB) were not read line by line; I relied on `FULL_GAME_BACKLOG.json` `supplemental_chat_requirements` for them. AUTOPILOT.md's 1,400-odd table lines and the 120-item catalogue are mapped by cluster with row ids, not one line each, and their recorded statuses are stale (last written 11-18 or earlier), so I re-checked each cluster against src instead.

## How to read the table

Sources (short names): R16 `claude/requests-2026-11-16-backlog.md`; S30 `claude/status-2026-11-30-lanes-A-F.md`; MC `claude/MASTER-checklist-2026-11-15.md`; HO `claude/HANDOFF-local-claude-code-2026-11-15.md`; RL `claude/requests-2026-11-15-local.md`; PF `claude/PLAN-future-2026-11-15.md`; PLS `claude/PLAN-longer-seasons-2026-11-15.md`; FAB `claude/COMPLETION-PLAN-fable.md`; ADD `claude/COMPLETION-PLAN-addendum.md`; PERF `claude/PERF-recommendations.md`; FSN `claude/FOOD-SURPLUS-NOTE.md`; RA `docs/REQUEST_AUDIT.md`; FSA `docs/FUTURE_SYSTEMS_AUDIT.md`; FPD `docs/FIRST_PERSON_DESIGN.md`; AI `docs/AI_INCENTIVES.md`; AP `docs/parallel/AUTOPILOT.md`; FGB `docs/parallel/FULL_GAME_BACKLOG.json`; CP `docs/parallel/COMPLETION_PLAN.md`; CLQ `CODEX_LOGIC_QUEUE.md`; CRI `CLAUDE_RULERS_INGAME.md`; CVC `CLAUDE_VILLAGE_CHAINS.md`; CL `CLAUDE_LIVESTOCK.md`; OIP `ORIGINAL_INCENTIVE_FIRST_PLAN.md`; FIH `FULL_IMPLEMENTATION_HANDOFF_2026-11-11.md`; GEM `GEMINI_CHAT_HANDOFF_2026-11-11.md`; QA `docs/QA_BACKLOG_2026-11-03.md` (via FGB/AP).

Status: BUILT (in src and wired), PARTIAL (some of it in src, gap named), NOT BUILT (no src evidence), UNVERIFIED (cannot tell from src alone). "Built" never means play-tested: nothing after the 11-14 release has a Boris play-test on record (FAB), and the browser behaviour of everything here is [UNVERIFIED] until package 0.2 runs.

Package: the package id in `COMPLETION-PLAN-fable.md` (0.1 to 0.6, 1.1 to 1.6, 2.1 to 2.6, 3.1 to 3.6, Phase 4). "landed" means the commit named in S30 is on main. "tour" means no new work, only a stop in the 0.2/1.6 scripted tour. `NONE` means FAB has no package. `NONE (ADD)` means only the addendum names it, with no package id. `parked` means FAB section 6 or the addendum defers it.

## Master table

### Economy

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| ECO-01 | Bread/water/nourishment rebalance, mill speeds, cereal chain with sheaves, grind/bake buttons always clickable | MC, RA, CLQ | BUILT. `cerealProcessing.ts`, `cerealRules.ts`, `millPower.ts`; commits `f63c14b`, `74882c9`, `102bb2a` | tour |
| ECO-02 | Chaff/straw bounded handling, useful outlets | RA, FGB CEREAL-BYPRODUCTS, MC | BUILT (bound) / PARTIAL (outlets: fuel residue in `residueFuel.ts`, bedding `penBedding.ts`; compost and fodder use [UNVERIFIED]). `be4c1a1` | tour |
| ECO-03 | Starvation guard, carriers stuck on "no reachable cache", honest workload meter | MC (P10) | BUILT. `foodGuard.ts`, `11e1718`, `fd8bf3e`, `055e737`. Boris's original starvation never reproduced | tour |
| ECO-04 | Food surplus feels lower (curiosity only, do not change back) | R16 E, FSN | PARTIAL: cause is a read of diffs, nothing measured. Same-seed A/B on `126089b` vs main not run [UNVERIFIED cause] | NONE (low value; fits 0.6) |
| ECO-05 | Storage caps for logs/stone/copper/iron; storage-full chip explained ("20 food but full with 3 stores") | MC, R16 E, S30 E | BUILT. `storageCaps.ts`, `ui/hearth/storageFill.ts`, `109e735` | tour |
| ECO-06 | Per-item volume/weight storage, seeds out of the compact HUD | RA 11-11, FGB RESOURCE-VOLUME | PARTIAL. `inventoryVolume.ts`, packed-volume used by production and storage UI; seeds-off-HUD [UNVERIFIED] | NONE |
| ECO-07 | Storage in every building; stock visible at the workplace | R16 B, S30 open, FAB | PARTIAL. `buildingTraits.ts:73` `localStoreCapacity` is read only by `craftSiteReport.ts`; no per-building stock, no `buildingStores.ts` | 2.1 |
| ECO-08 | Multi-slot workshops fill automatically | R16 B | BUILT. `slotFill.ts`, `engineDispatch.ts` | tour |
| ECO-09 | Larger size of every building, bigger is more efficient | R16 B | BUILT for the tier system: `SIZE_TIERS` small/medium/large, footprint 1/1.35/..., efficiency 1/1.15/... (`buildingTraits.ts:31`). "Every building" coverage [UNVERIFIED] | tour |
| ECO-10 | Craftable work tools (axe, pick, hook, spear, net) | R16 D, S30 | BUILT. `workTools.ts`; item kinds `stoneAxe`..`fishingNet` in `production.ts` | tour |
| ECO-11 | Work-tool wear and repair UI | S30 (tool repair replace-only), FAB | PARTIAL. `ui/WorkToolControls.tsx` + `workToolModel.ts` (`8b21004`): wear bars, stock, craft-replacement order. No repair-in-place found | 1.4 (landed) |
| ECO-12 | Click a stone to mine; slower mining; clink/thock sounds | R16 D, S30 | BUILT (`d0d2a6e`, `28a7970`; engine Mine order). Sound quality [UNVERIFIED] | tour |
| ECO-13 | Why is stone rare; stone search like berries | R16 D | BUILT: stone `searchJob` in `settlement.ts:543`; denser stone claimed in `28a7970`, density [UNVERIFIED] | tour |
| ECO-14 | No clay digging in winter; "clay digging does not work" | R16 D, S30 | PARTIAL. `pottery.ts` `CLAY_FROZEN_REASON` (frozen rule BUILT); the "does not work" report not reproduced [UNVERIFIED] | tour |
| ECO-15 | Hides from animals | R16 D | BUILT. `snares.ts` hides by species (`e9b110b`), hide chain in `production.ts` | tour |
| ECO-16 | Fertility shown while placing a farm; farm placement trims not rejects | R16 F, MC | BUILT. `fertilityPreview.ts`, `fieldClearing.ts`, `2cf9d69` | tour |
| ECO-17 | Free-form, more varied field shapes (painted fields) | R16 F, S30 | NOT BUILT. Only drag rectangles and snap (`plots.ts`, `fieldArea.ts`, `fieldSnap.ts`); no paint/polygon code | 2.2 |
| ECO-18 | Farm labour calibration: area, seed, net yield, person-hours, soil depth | FGB GAP-FARM-LABOR-CALIBRATION, QA-051 | PARTIAL. `farmCalibration.ts`, `docs/FARM_CALIBRATION_RESEARCH_2026-11-11.md`; full calibration [UNVERIFIED] | NONE |
| ECO-19 | Crop rotation, fallow, manure, pests/crop disease, orchards and crop diversity | FGB CAT-43, 49, 50 | PARTIAL. `fallowYear` in `settlement.ts:127`, vineyard/olive plots in `vineyards.ts`. No manure, rotation or pest code found | NONE |
| ECO-20 | Irrigation/drainage, terraces, ordinary hill farming | FGB CAT-46, INC-IRRIGATION | BUILT. `irrigation.ts`, `terraceFarming.ts`, `hillFarming.ts` | tour |
| ECO-21 | Animal-drawn plough and later plough improvements; draft traction | FGB CAT-47 | PARTIAL. `draftTraction.ts`, `draftCart.ts` exist; "heavy plough" (PF Medieval P0) not found | NONE |
| ECO-22 | Clay containers, jars, baskets; individual jar identity (liters, tare, seal, maker) | RL, MC, FGB GAP-CONTAINER-IDENTITY, CLQ #6 | PARTIAL. `containers.ts`, `pottery.ts`, `b0d0668`; per-vessel identity limited to water jars per CLQ | NONE |
| ECO-23 | Coins: mint/melt, coin-aware AI | MC, RL | BUILT. `coinage.ts` (`034890d`) | tour |
| ECO-24 | Olive oil and wine chain, vineyard and press | MC, CVC | BUILT. `vineyards.ts` (`d8e675f`), press in `production.ts` | tour |
| ECO-25 | Food preservation, salt/brine curing, dairy, curds/cheese, kefir | RA, CL, FGB WILD-4 | PARTIAL. `foodPreservation.ts`, `dairy.ts`, `curds.ts`; salt/hay via `wildCraft.ts`; kefir NOT BUILT; curd branch `work/codex-curd` unmerged [UNVERIFIED] | NONE |
| ECO-26 | Dyes, glass, specialty stone, luxury goods | FGB CAT-60 | NOT BUILT. No dye or glass item in `ITEM_KINDS` | NONE |
| ECO-27 | Cash crops; unique pottery/goods per village; trade-history research | FSA D/E, ADD (parked) | NOT BUILT (no `uniqueGoods`/cash-crop code) | parked |
| ECO-28 | Metallurgy chains copper/tin/bronze/iron/steel with real fuel and labour | FGB CAT-55/56, CLQ #4 | BUILT through steel: `copperMetallurgy.ts`, `bronze.ts`, `ironMetallurgy.ts`, `lateAgeRules.ts` | 3.1 to 3.4 (partly done) |
| ECO-29 | Clay to mud-brick building chain | FGB INC-CLAY-MUDBRICK | NOT BUILT as a chain (mud-brick appears only in scene styling, `civGenerator.ts`, `villageDefence.ts`) [UNVERIFIED] | NONE |
| ECO-30 | Lime burning, dressed stone, masonry | PF section 6 | BUILT. `masonry.ts`, `76d2c5c` | 3.2 (partly done) |
| ECO-31 | Clothing: hot/cold/wet, wool, hide-first, no bone | RA, MC, CL | BUILT. `textiles.ts`, `clothingGuide.ts`, `wornGarments.ts`, `sheep.ts` | tour |
| ECO-32 | Food taste/enjoyment separate from calories | FGB CHAT-G7 | PARTIAL. `foodExperience.ts`; tuning/morale link [UNVERIFIED] | NONE |
| ECO-33 | Farm tools and weapons expanded across ages | FGB QA-023 | PARTIAL. `farmTools.ts` by material, `weaponGrades.ts` | 3.1 to 3.4 |

### World, maps and scale

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| WLD-01 | Year length options per new game | MC, PLS, RL | BUILT. `calendarPacing.ts` `YEAR_LENGTH_PRESETS`, `WorldSetup.tsx:14/78/101`, `3abdb7c` | tour |
| WLD-02 | Per-year temperature variation, season colour grade | MC | BUILT. `yearClimate.ts`, `666a591` | tour |
| WLD-03 | Much bigger maps | RL, PF 3 | BUILT to a point: `WORLD_SIZES=[1040,1560,2080,2940,4160]`, `gridScale.ts` `walkCells`, size-derived fog (`sim.ts:312`), IndexedDB overflow (`saveStore.ts`), `53370e0`. Larger than 4160 NOT BUILT | Phase 4 (rest); FAB wrongly lists as unbuilt |
| WLD-04 | Eight map presets, every map has at least one mountain | R16 F, RA | BUILT. `mapgen/presets.ts`, `guaranteedMountain.ts` | tour |
| WLD-05 | Geography families: ranges, canyons, mesas, dunes, waterfalls, deltas, lagoons, karst, volcanic, wadis (36 GEO rows) | FGB GEO-1..36, MAP-CONTRACT | PARTIAL. `mapgen/geology/{fluvial,rocks,structure,surface}.ts` carry mesa/butte/canyon/gorge/badlands/dune/sinkhole/waterfall/delta/estuary/lagoon; per-seed coverage and caves/arches mesh [UNVERIFIED] | NONE |
| WLD-06 | At least eight substantial ecological regions per map | FGB MAP-CONTRACT-2/3, M1-21 | PARTIAL (AP says live-partial); coverage not measured [UNVERIFIED] | NONE |
| WLD-07 | Donut map (thin land ring, resource islands inside) | RL, PF 5 | NOT BUILT. No donut preset; `deepWater.ts` edge-only open-sea rule would misclassify the inner ocean | Phase 4 |
| WLD-08 | A real Earth map | RL, PF 3, FSA A | NOT BUILT | Phase 4 (parked) |
| WLD-09 | Forest succession, spread, clearing | FGB CAT-5, RA | PARTIAL. `forestEcology.ts` (succession niches); fire spread NOT BUILT | NONE |
| WLD-10 | Flood, drought, wildfire, storm events with warning and recovery | FGB CAT-8, INC-WILDFIRE | NOT BUILT except sea storms (`seaStorms.ts`); no wildfire or flood event code | NONE |
| WLD-11 | Rivers, tides, deep water, multiple landmasses | RA, FGB | BUILT. `hydro`, `tides.ts`, `deepWater.ts`, `multipleLandmasses.ts` | tour |
| WLD-12 | Camera climbs over hills (zoom sets angle) | R16 A, S30 | BUILT in source (`387e64c`, `aa247fd`); browser behaviour [UNVERIFIED] | tour |
| WLD-13 | Building placement does not need a perfectly level floor | R16 B | PARTIAL. Graded slope model (`slopeTiers.ts`, `siteSlope.ts`), `bacd8b5`; S30 lane B list does not mention it, so whether every building is relaxed is [UNVERIFIED] | NONE |
| WLD-14 | Horizon beyond the map edge | AP AUD-VIS-HORIZON-1 | BUILT. `scene/horizonRing.ts` | tour |
| WLD-15 | Wonders: many, more impressive, Go to, several at once, per-civ/per-game unique | R16 F, S30, FGB CHAT-WONDERS-UNIQUE | BUILT. 63 defs in `wonderDefs.ts` (ages 1 to 5), `wondersPanel.tsx` with Go to and a "Suggest a wonder" button, `e6d76bd` | tour |
| WLD-16 | Wonder ruins; ancient ruined sites with explorable artifacts and recoverable knowledge | ADD, FGB GAP-RUIN-EXPLORATION, FSA F | PARTIAL. `ruinsWorld.ts` (sites, loot, decay stages), `scene/ruinLayer.ts`, wired in `sim.ts`; recoverable ancient knowledge [UNVERIFIED]. AP "not started" and ADD "open" are both stale | NONE (ADD) |
| WLD-17 | Scattered independent woodland residents | FGB GAP-WOODLAND-RESIDENTS | NOT BUILT | NONE |
| WLD-18 | Old saves keep loading when a fix needs a schema change | FAB D8 | PARTIAL. Optional fields everywhere, but Oct 13-29 saves refused (MC) and legacy generator saves dropped (`731452d`) | 0.6 |

### Animals

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| ANI-01 | Click a wild animal to capture (chance to flee); selection ring | R16 E, S30 | BUILT. `ui/WildAnimalCapture.tsx`, `8ae2c86`, `e1f9915`. Drag-box multi-capture [UNVERIFIED] (no box-capture path found in `engine.ts`) | tour |
| ANI-02 | Pen animals all died with no notification | R16 E | BUILT. `penWelfare.ts`, grouped death notices (`109e735`) | tour |
| ANI-03 | Domestication, pens, breeding, species set (goat, sheep, cattle, donkey, ox, horse), pack animals | RA, CL, MC P9/P11 | BUILT. `husbandry.ts`, `sheep.ts`, `cattle.ts`, `horses.ts`, `packAnimals.ts`, `5594981` | tour |
| ANI-04 | Pen cone/tent glitch, animal jitter at speed multiples | R16/ADD | Jitter BUILT (`0bbc0b4`); pen glitch [UNVERIFIED] | tour (0.2) |
| ANI-05 | Valley and mountain fauna, flee/ambush, herds | MC P9 | BUILT. `biomeFauna.ts`, `f486002`, `54353c8` | tour |
| ANI-06 | Snares with bait; hunting bounded | MC | BUILT. `snares.ts`, `ecc3054` | tour |
| ANI-07 | Livestock and crowding foul water | MC | BUILT. `waterQuality.ts`, `95d7c20` | tour |
| ANI-08 | Riding, horsemen, chariots, guarded caravans | FGB INC-HORSES, CL | PARTIAL. Horses as burden/draft (`horses.ts`, `draftCart.ts`), caravans (`caravans.ts`); riding and chariots NOT BUILT (no chariot code) | NONE |
| ANI-09 | Pastoral starts, seasonal nomadic camps following herds | FGB CAT-28, REQ-24, CL | PARTIAL. `nomadicCamp.ts` + `NomadicCampControl.tsx`; pastoral start mode [UNVERIFIED] | NONE |
| ANI-10 | Dogs, driven hunts, hay/fodder store, carry-whole-carcass | FGB WILD-4 | PARTIAL. `wildCraft.ts` (hay, dog) [UNVERIFIED depth] | NONE |
| ANI-11 | Detailed grass and river fish only on High | R16 A | BUILT (`387e64c`, `fishShoal.ts`) | tour |
| ANI-12 | Selective breeding, pack dogs, working horses | FGB CAT-40 | PARTIAL (AP live-partial) | NONE |

### Buildings

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| BLD-01 | All buildings rotatable, modular code | R16 B | BUILT. `buildingTraits.ts` `rotatable()` with an explicit exemption list | tour |
| BLD-02 | Extensions bug | R16 B | BUILT (`a54d513`) | tour |
| BLD-03 | Crafting at the town hall looks wrong; go inside; realistic per-building animations; open-air work inside | R16 C | BUILT in source. `workPose.ts` table, indoor stations (`00766d8`, `8dde53d`), `workFace.ts`. Browser look [UNVERIFIED] | tour |
| BLD-04 | Smoke and light cues on working buildings | FAB, S30 | BUILT. `scene/workCueLayer.ts` wired at `scene/world.ts:2794` (`333f0bf`); FAB says NOT BUILT, stale | 1.3 (landed) |
| BLD-05 | Building look primitive to wealthy; build time by complexity | RL | BUILT. `wealthTiers.ts`, `buildingComplexity.ts` | tour |
| BLD-06 | Door/eave heights vs people | AP AUD-VIS-BUILDING-HEIGHT, `8dde53d` | BUILT in source; render check [UNVERIFIED] | tour |
| BLD-07 | Construction stages (stakes, frame, walls, roof) | AP AUD-VIS-BUILDING-CONSTRUCTION-STAGES | UNVERIFIED (AP lists open; not found) | NONE |
| BLD-08 | Building fire, repair, recoverable loss | FGB INC-BUILDING-FIRE | NOT BUILT. Maintenance exists (`buildingMaintenance.ts`), fire does not | NONE |
| BLD-09 | Advanced housing, timber-home refusal reason, housing builder fix | RL, QA-008 | BUILT. `housing*.ts`, `7454d9d`, `9c9617c` | tour |
| BLD-10 | Move the town hall (relocate community centre) | FGB CAT-67 | PARTIAL. `nomadicCamp.ts` `campRelocationIssue`; general hall relocation [UNVERIFIED] | NONE |
| BLD-11 | Larger threshing yards, mill houses, bakeries with staffed positions | FGB QA-062 | PARTIAL via size tiers and indoor stations | NONE |
| BLD-12 | 14 civ architectures, village grammar, per-civ look | FGB CHAT-CIV-ARCHITECTURE | BUILT. `civBuildings.ts`, `civStyles.ts`, `villageHall.ts` etc. | tour |
| BLD-13 | Rival city planning: streets, civic cores, districts | FGB GAP-RIVAL-CITY-PLANNING | NOT BUILT | NONE |
| BLD-14 | Wells, cisterns, aqueducts, canals, water works | MC P12 | BUILT. `cisterns.ts`, `waterWorksBuildings.ts` | tour |
| BLD-15 | Towers with paid height; defence horn; tribe flag/symbol | FGB INC-TOWERS/INC-DEFENSE-HORN/INC-TRIBE-FLAG | BUILT. `towerPlatforms.ts`, `armingCall.ts`, `SocietyIdentityEditor.tsx`, `SocietyFlag.tsx` | tour |
| BLD-16 | Mills spin only while working, wheel in water | MC | BUILT (`91b2336`, `61a458e`) | tour |
| BLD-17 | Building look fixed at build time (no era morph) | FGB CHAT-ERA-FIXED | UNVERIFIED; wealth tiers may conflict (see conflicts) | NONE |

### People and animation

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| PPL-01 | People look different each refresh | R16 C | BUILT. Seeded mid/far looks, `peopleLook.ts` (`00766d8`) | tour |
| PPL-02 | Two to three people per tree, help carry | R16 C | PARTIAL. Felled trunks take 3 (`00766d8`); "help carry" [UNVERIFIED] | tour |
| PPL-03 | Winter group standing idle | R16 C, FAB | NOT BUILT as a fix. `sim.ts:514` new villages start Auto work off; idle-why card exists (`idleWhy.ts`) | 1.2 |
| PPL-04 | No harvesting in fall | R16 C | UNVERIFIED. Harvest-row work keyed to phase 2 exists (`fieldWork.ts:39`), but S30 and FAB never mention this ask | NONE (check in 0.2 tour) |
| PPL-05 | Fishing docks unused | R16 C | BUILT with Auto work on (`556d861`); manual-only with it off | 1.2 |
| PPL-06 | Animations not at the speed multiple; 4x does not feel like 4x | R16 A, ADD | UNVERIFIED. 8x speed exists (`engine.ts:1222`) | tour (0.2) |
| PPL-07 | Names, traits, life events, family | RA, FGB CHAT-G6 | BUILT. `cultureNaming.ts`, `people.ts`, `familyScale.ts` | tour |
| PPL-08 | Night sleep, storm shelter, rest | RA, FGB REQ-18 | PARTIAL. `routineRest` in `journeys.ts`, shelter logic in `survivalNeeds.ts` | tour |
| PPL-09 | Illness, injury, care, readable death cause | FGB CAT-15, REQ-29 | PARTIAL. `healthRisk.ts`, death cause `921dae6`; no injury model, no healer/midwife (`productionCatalog.ts` only) | NONE |
| PPL-10 | Individual skills, aptitude, apprenticeship, city specialisation | FSA B, FGB INC-PERSONAL-ABILITIES | PARTIAL. `skills.ts`/`skillRuntime.ts`, `skillsCard.tsx`; decay and city specialisation [UNVERIFIED]. FSA B is partly stale | NONE |
| PPL-11 | Willing migrants, refugees, wild-woodland arrivals | MC, RL | BUILT. `willingMigrants.ts`, `refugees.ts` | tour |
| PPL-12 | Morale from safety, family, food variety, events | FGB CAT-20 | NOT BUILT outside combat (`morale` only in combat files) | NONE |
| PPL-13 | Funerals, graves, elders, festivals, heirlooms, mourning | AP AUD-SOC-FUNERAL/FESTIVAL/HEIRLOOM/ELDERS | NOT BUILT (elder counsel line exists as a card; no burial, festival or heirloom code) | NONE |
| PPL-14 | Village life: dawn/dusk rhythm, weather reactions, footsteps, caravan camps | AP AUD-FEEL-* | NOT BUILT / UNVERIFIED | NONE |
| PPL-15 | Why is this person idle line | AP | BUILT. `ui/idleWhy.ts` | tour |
| PPL-16 | Limbs attached, no cones (BUG-BORIS-LIMBS) | AP | UNVERIFIED current state; people v2 shipped | tour |
| PPL-17 | Household support, request/refusal by need | FGB CAT-23, M4-06 | PARTIAL (`familyScale.ts`, `kinshipBridge.ts`) [UNVERIFIED] | NONE |

### Ships, trade, exploration, diplomacy

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| SHP-01 | Bridges work; people path over them; haulers cross | R16 C, FAB | PARTIAL. Node tests pass on real terrain (`scripts/bridge-real-path.test.mjs`, `crossings.ts`, `bridgeWorkApproach.ts`); never seen in a browser; Boris's report open | 1.1 (running) |
| SHP-02 | Ferries stuck | R16 C, FAB | PARTIAL. Only a "River ferry" boat class (`boatClasses.ts:7`); no ferry crossing flow; FAB D7 proposes dropping | 1.1 |
| SHP-03 | Bigger ships; hull art per design | R16 F, FAB | BUILT. `navalClasses.ts` (7 designs), `tradeFleet.ts` (raft to galleon), `scene/hullFleet.ts` (`a096809`) | 2.4 (landed) |
| SHP-04 | Ships built in sections, scaling from dugouts to later eras | ADD (Boris 11-30) | NOT BUILT. Ships are single paid commissions; no section/stage model | NONE (ADD) |
| SHP-05 | Later vessels: aircraft carriers, underwater bases, space bases and ships | ADD (Boris 11-30) | NOT BUILT (no such code) | NONE (ADD); Phase 4 only covers planets |
| SHP-06 | Harbours, slipway, drydock, boat slots, deep-water ports | MC P12, FGB IFACE-G14 | BUILT for ports (`navalPorts.ts`); deep-water admission for larger hulls [UNVERIFIED] | tour |
| SHP-07 | Explore by water: trace continents, find new ones | R16 F | PARTIAL. `seaExploration.ts`, `boatExploration.ts` exist; the specific ask is not in S30, behaviour [UNVERIFIED] | NONE |
| SHP-08 | Explore by land: forage, hunt, fish, make camp on their own; do not just come home | R16 F, RA | PARTIAL. Provisions, night camps, forage patches exist (`scoutProvisions.ts`, `journeys.ts`); autonomous hunt/fish/camp [UNVERIFIED]; not in S30 | NONE |
| SHP-09 | Exploration parties | FAB, S30 | NOT BUILT on main (only unmerged `8b5d448`) | 2.3 (running) |
| SHP-10 | Trade UI: encounter dialog, map proposals, coins, expedition panel, map destination picker, trading people | RL, MC | BUILT. `ExpeditionPanel.tsx`, `expeditionPicker.ts`, `EncounterDialog.tsx`, `TradeProposal.tsx`, `b0d0668` | tour |
| SHP-11 | Caravans, depots, pack animals scale with equipment; markets consolidate offers | FGB M3-02/M3-03 | PARTIAL: `caravans.ts`, `caravanRoutes.ts`, `waystations.ts`; market consolidation [UNVERIFIED] | NONE |
| SHP-12 | Negotiated finite labour agreements | FGB TRADE-LABOR | NOT BUILT | NONE |
| SHP-13 | Stronger trails give more influence; engineered roads | R16 F, FGB CAT-92 | PARTIAL. `influenceField.ts` has a fixed `trailPaceBonus .12`; trail strength does not scale it; roads card UI exists (`roadsCard.tsx`) [UNVERIFIED engineered roads] | NONE |
| SHP-14 | Offer peace more broadly | R16 F, S30 | BUILT. `peace.ts` `ceasefireEligible` | tour |
| SHP-15 | Alliances, tribute, puppet, marriage ties, blood price | RA, FGB CHAT-CONQUEST-PUPPET | BUILT. `alliances.ts`, `tributeLapse.ts`, `ties.ts`, `bloodPrice.ts` | tour |
| SHP-16 | Neighbour requests/quests with real goods | FGB GAP-VILLAGE-REQUESTS | NOT BUILT | NONE |
| SHP-17 | See rivals approaching before contact; rival succession notice | AP AUDIT-SOC-* | UNVERIFIED | NONE |
| SHP-18 | Rival villages rise, collapse, scatter; breakaway settlements | RA, FGB CAT-118 | PARTIAL. `breakaways.ts`, `societyBreakaway.ts`, `refugees.ts`; dynamic founding of new factions [UNVERIFIED] | NONE |
| SHP-19 | Selective disclosure, boasting, concealment | FGB CAT-83 | UNVERIFIED | NONE |
| SHP-20 | Deep-water storms, trade diversity | FGB CHAT-G15/G16 | PARTIAL. `seaStorms.ts` BUILT; trade diversity [UNVERIFIED] | tour |

### Military and conquest

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| MIL-01 | One-press call to arms, walls, towers, patrols, squads 5/10/25/50/100, commanders, weapon stock, fighting rank, lighting, focus modes | MC, HO L1 | BUILT. `armingCall.ts`, `squads.ts`, `wallWalk.ts`, `commanders.ts`, `focusModes.ts`, `lighting.ts`, `weaponGrades.ts` | tour |
| MIL-02 | Governors, policies, government types by age/population | MC, HO L2a | BUILT. `governance.ts` (11 types, parliamentary republic at Renaissance) | tour |
| MIL-03 | Strong rivals, difficulty, ability spread, rival-on-rival annexation | MC, FAB | BUILT. `rivalCompetence.ts`, `755d4e8`. Rivals reaching Bronze reliably [UNVERIFIED] | 2.6 |
| MIL-04 | Conquest, surrender, annex, puppet, pillage, occupation of a hall | MC, FGB | PARTIAL. `conquest.ts`, `capitulation.ts`; hall occupation "hall hp unchanged" not proven (MC) | tour |
| MIL-05 | Loot other camps | R16 F | BUILT (`e6d76bd`) | tour |
| MIL-06 | Counters, armour, ranges, weapons per age, hoplite, pikeman, arquebusier | FGB REQ-52 | BUILT. `combatCounters.ts`, `constants.ts` units | tour |
| MIL-07 | Siege: ram built; projectile siege with ammo and crew | FGB SIEGE-S2 | PARTIAL. `siegeRam.ts`; projectile engines NOT BUILT | NONE |
| MIL-08 | Hide armour, shields, helmets; armour condition through death/theft | FGB ARMOR-A2..A4, CLQ #7 | PARTIAL. `armor.ts`, `armorRepair.ts`, `wornArmor.ts`; hide armour/shield/helm NOT BUILT | NONE |
| MIL-09 | Victory paths: prosperity, commerce, dominion, knowledge, legacy, with continuation | FGB M4-16..20, BOARD-G1 | NOT BUILT. `sim.ts:5835` `checkVictory` is only hall-fall or last-rival | NONE |
| MIL-10 | Raiders: minimum 3, honest outcomes, finite camps, stolen cargo recovery | MC, FGB | BUILT. `massRaid.ts`, `raiders.ts`, `stolenCargo.ts` | tour |
| MIL-11 | Building fire and city sack consequences | FGB INC-BUILDING-FIRE | NOT BUILT | NONE |

### Rulers, quests, great persons

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| RUL-01 | Rulers, houses, dynasty, succession, marriage alliances, unrest | CRI, ADD | BUILT and wired. `dynasty.ts`, `succession.ts`, `unrest.ts`, `rulersRuntime.ts:54` calls `stepRulersYear`, `marryHouses` in `engineDispatch.ts`; ADD says "not built" (stale) | n/a |
| RUL-02 | Council/dossier, factions strip, diplomacy sheet, kin tree, handover | CRI | BUILT. `ui/council/*`, `ui/hearth/kinTree.tsx`, `RulerEventToast.tsx`; handover card [UNVERIFIED] | tour |
| RUL-03 | Ambition/glory ledger as player goals | ADD, CRI | PARTIAL. `glory.ts` ledger exists as data; no player-facing goals | NONE (ADD) |
| RUL-04 | Quests: goals for the player ruler, quest UI | ADD | NOT BUILT (no quest code in `src`) | NONE (ADD) |
| RUL-05 | Great persons | ADD, FSA | PARTIAL. `greatPersons.ts` (10 archetypes, emergence roll) read by `familyScale.ts`/`rulersState.ts`; player-visible UI [UNVERIFIED] | NONE (ADD) |
| RUL-06 | Revolutions, civil war | ADD | PARTIAL. `unrest.ts` stages up to civil war; player-facing outcome [UNVERIFIED] | NONE |
| RUL-07 | Prestige/score components, no infinite flags | FGB INC-SCORE | BUILT. `prestigeScore.ts`, `civicPrestige.ts` | tour |
| RUL-08 | Administrators with competence and reports | FGB CAT-116, REQ-55 | PARTIAL. Governors exist in `governance.ts`; named administrators with competence [UNVERIFIED] | NONE |
| RUL-09 | Unique pottery/goods, trade incentives per civ | FSA D/E | NOT BUILT | parked |

### Ages and eras

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| AGE-01 | Bronze: tin, bronze alloy, lode societies, tin trade | PF 6, CLQ #4 | BUILT. `bronze.ts`, recipes `smeltTin`/`castBronze`, `138d1b2` | 3.1 (partly done) |
| AGE-02 | Iron: bloom, lime, dressed stone, hoplite | PF 6 | BUILT. `ironMetallurgy.ts`, `masonry.ts`, `800464d` | 3.2 (partly done) |
| AGE-03 | Classical: pikeman, market depth, baths/sewers/infirmary/council hall | PF 6 | PARTIAL. Pikeman and governments built; sanitation and health buildings planned only (`productionCatalog.ts`) | 3.3 |
| AGE-04 | Medieval: steel, cog, wonders, heavy plough, shipyard, guilds | PF 6 | PARTIAL. Steel (`lateAgeRules.ts`), cog, 3 wonders built; plough, guild halls not | 3.4 |
| AGE-05 | Renaissance: paper, books, gunpowder, academy teaching, galleon | PF 6 | PARTIAL. All items built; academy only doubles the book bonus (`bookPracticeBonus`) | 3.4 |
| AGE-06 | New resources each era (Boris 11-30) | ADD | PARTIAL. New goods through Renaissance are item kinds, not `ResKind` (still 5); nothing after Renaissance | 3.1 to 3.4 cover Bronze to Renaissance only |
| AGE-07 | Later ages thin; first few good | ADD | PARTIAL. `AGE_STAT` hp multiplier is still the main reward | 3.1 to 3.4 |
| AGE-08 | Age advances by adopted practices and a sustainable community, not a reserve payment | FGB CAT-77, GOV-ORGANIC-KNOWLEDGE, ADD | NOT BUILT. `constants.ts:29` `AGE_COST` (pop, food, wood, stone, metals) plus buildings, `advancement.ts` | NONE |
| AGE-09 | Discovery by experiment, practice, copying, trade, incentives; no research yield | ADD, RA, FGB | BUILT as a system. `knowledge.ts`, `practiceKnowledge.ts`, `capturedKnowledge.ts`, `tradedTeaching.ts`, `methodRecords*.ts`; no research resource anywhere in `src` | tour |
| AGE-10 | Age benefits differ each game | R16 F | BUILT. `ageBenefits.ts` seeded | tour |
| AGE-11 | Era challenges that matter, no point-spending economy | RA, FGB REQ-38 | PARTIAL. `discovery.ts` still has `points` and `TRADITION_COST` | NONE |
| AGE-12 | Eras past Renaissance (Industrial to Interplanetary) | RL, PF 2 | NOT BUILT. Age 5 hard-coded (`advancement.ts:14`, `persistence.ts`); no `FINAL_AGE` | Phase 4 |
| AGE-13 | Planets and colonies | RL, PF 2 | NOT BUILT | Phase 4 |
| AGE-14 | Empire autopilot with higher abstraction levels | ADD | NOT BUILT; `DESIGN-discovery-and-empire-abstraction.md` is "in progress" and not in the repo [UNVERIFIED] | NONE (ADD); managers parked |
| AGE-15 | Era render mode default fixed vs morph | CP, FGB ERA-DEFAULT-FIXED | UNVERIFIED | NONE |

### UI and HUD

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| UI-01 | Every panel since 11-15 opens, scrolls, closes, no console error | FAB, MC | UNVERIFIED. MC says new panels "not seen rendered" | 1.5 |
| UI-02 | Loading screen | RL, PF 4, FAB | NOT BUILT | 2.5 |
| UI-03 | A more appropriate game name | RL, PF 4 | NOT BUILT. `routes/__root.tsx` "Hearthwild", `README.md` "Dawn of Empire", save key `dawn-of-empire-v17` | 2.5 (D4: keep) |
| UI-04 | Autosave on season change with a Saved cue | R16 A | BUILT. `SavedCue.tsx`, `387e64c` | tour |
| UI-05 | Update-ready reload button | MC | BUILT. `ui/hearth/UpdateReady.tsx` | tour |
| UI-06 | Esc backs out; build-lock reasons; placement undo; stuck-jobs list | AP | BUILT. `escapeStack.ts`, `buildLockReason.ts`, `PlacementUndoChip.tsx`, `stuckJobs.ts` | tour |
| UI-07 | Year-in-review, season report, while-away and last-session recap | AP | BUILT. `YearEndReview.tsx`, `SeasonReport.tsx`, `WhileAwayDigest.tsx`, `sessionRecap.ts` | tour |
| UI-08 | Test lab on the main screen | AP UI-TESTLAB-1 | BUILT. `useTestLabButton.ts` | tour |
| UI-09 | Colour-vision safe status colours | AP | BUILT. `uiTheme.tsx` (`9f0fe3f`) | tour |
| UI-10 | Square minimap view outline | FGB INC-MINIMAP-SQUARE | UNVERIFIED | NONE |
| UI-11 | HUD overlap, selection card, storage bar | MC | BUILT (live per MC) | tour |
| UI-12 | Keyboard-only core | FGB, RA | PARTIAL. `keyboard.ts`; full audit [UNVERIFIED] | 1.5 |
| UI-13 | Seasonal/live production comparison report | FGB GAP-SEASONAL-REPORT-UX | PARTIAL | NONE |
| UI-14 | Phone/390 px layouts | AP, `55815de` | Out of scope (desktop only per `AGENTS.project.md`); work landed anyway | cut (FAB 6) |

### Visuals

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| VIS-01 | More detail (V1) | ADD | PARTIAL (near-tier trees, people, items exist); open per ADD | NONE (ADD) |
| VIS-02 | Less cartoony (V2) | ADD | OPEN; not measurable from src | NONE (ADD) |
| VIS-03 | Unique look per civ (V3) | ADD, FGB CHAT-CIV-ARCHITECTURE | PARTIAL. 14 civ styles built; "reads as different culture at far LOD" [UNVERIFIED] | NONE (ADD) |
| VIS-04 | Natural terrain per biome, warm grade, painterly map | FGB CHAT-NATURAL-TERRAIN | BUILT. `painter*.ts`, `biomeTerrain.ts` | tour |
| VIS-05 | Trees LOD radii, far trees, bare crowns | MC | BUILT (`81a12de`, `662744e`) | tour |
| VIS-06 | Roof snow, white-patch windmill cap | MC P9 | BUILT. `roofSnow.ts`, `ede5372` | tour |
| VIS-07 | Seasonal ground and crop colours at village and map zoom | AP AUDIT-VIS-SEASON-GROUND | UNVERIFIED | NONE |
| VIS-08 | Option H adapter / warm carved-wood look | GEM, AP IFACE-C10 | UNVERIFIED (painterly is default; H adapter not found) | NONE |
| VIS-09 | Visuals reviewed by Boris before live | ADD, CP | Process rule, see conflicts | n/a |

### Audio

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| AUD-01 | Better mining/chopping sounds | R16 D | BUILT in source (`d0d2a6e`); quality [UNVERIFIED] | tour |
| AUD-02 | Calm acoustic seasonal music; season cue | RA, MC P9 | PARTIAL. `music.ts` `peacefulMusic` by age/season; seasonal scores deferred in FAB 6 | parked |
| AUD-03 | Event stings (alliance, war, truce, builds, trade landing) | AP | BUILT (`8fd9963`, `e537910`, `9d517b6`) | tour |
| AUD-04 | Work-animation and footstep sounds | AP AUD-FEEL-* | NOT BUILT / UNVERIFIED | NONE |
| AUD-05 | Ambient nature, procedural audio | RA, AP ASTRA-03/22 | PARTIAL. `proceduralAudio.ts`, `audioMix.ts` | NONE |

### Performance and saves

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| PRF-01 | Choppiness and crashes | R16 A, FAB | UNVERIFIED. Never profiled in a browser | 0.2, 0.4 |
| PRF-02 | Save snapshot hitch | FAB, PERF | BUILT in source (`021be7c` typed columns); frame effect [UNVERIFIED] | 0.3 (landed) |
| PRF-03 | Per-frame array passes, slower tree refresh | PERF | BUILT in source (`245dfd5`) | 0.4 (landed) |
| PRF-04 | "Save is damaged or incompatible" | MC, FAB | UNVERIFIED. Never reproduced; six validator bugs fixed (`f0a0d76`, `b7489e4`, `8fa390a`) | 0.6 |
| PRF-05 | Soak run, save size growth | FAB | NOT DONE | 0.6 |
| PRF-06 | 8x speed | R16 A | BUILT. `engine.ts:1222`, `Hud.tsx:410` | tour |
| PRF-07 | Publish current main to 8086 | FAB, HO | NOT DONE (last recorded release from `28a7970`; later work unpublished per S30) | 0.1 |
| PRF-08 | Test baseline, known-failing list | FAB, KNOWN-FAILING-TESTS | PARTIAL. 33 of 878 files run | 0.5 (partial) |
| PRF-09 | Median frame 33 ms / p95 50 ms at 100 residents on the M1 | FGB M5-06 | UNVERIFIED; no browser measurement | 0.4 |
| PRF-10 | Sim in a Web Worker | CP, FGB IFACE-C2 | PARTIAL. `simulationWorker*.ts` exist, off by default | parked (FAB 6) |
| PRF-11 | Replayable RNG and timestamped commands | FGB M0-09, ASTRA-23, CLQ #9 | NOT BUILT | NONE |
| PRF-12 | Graphics tiers remembered | FGB GFX-TIERS-1 | BUILT. `graphicsSettings.ts` | tour |

### First person

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| FPV-01 | Walk mode (pointer lock, WASD, orders at crosshair) | RL, PF 1 | BUILT. `firstPerson.ts`, `engine.ts:1384`, `FirstPersonOverlay.tsx` (`eb6f0cb`); PF "no first-person code" is stale | tour |
| FPV-02 | Possess a villager, orders ride, hand back | RL | BUILT. `firstPersonActions.ts` (`6d13814`) | tour |
| FPV-03 | Eye-level fixes: terrain facets, near-LOD people, door slabs, shadow sheet, ground cover near-fade, eye under water | ADD, FPD | NOT BUILT (no near-fade code; one walking draw-distance guard only) | 3.5 |
| FPV-04 | Villagers walk up and give reports | FPD, ADD | NOT BUILT | NONE (parked) |
| FPV-05 | Audience hall, scout mode, ride-along | FPD | NOT BUILT | NONE (parked) |
| FPV-06 | Later optional first-person management and combat | FGB GAP-FIRST-PERSON-LATER | PARTIAL. Melee swing in possession | NONE (parked) |

### Tutorial

| id | request | sources | status verified against src | package |
|---|---|---|---|---|
| TUT-01 | Tutorial mode | MC, RL | BUILT. `tutorial.ts` (84 lines), `TutorialCard.tsx`, `startTutorial` in `GameApp.tsx` | tour |
| TUT-02 | First-hour goals, newcomer strip, first harvest moment | AP | BUILT. `firstHourGoals.ts`, `newcomerWelcome.ts`, `firstHarvest.ts` | tour |
| TUT-03 | Tutorial beyond what is on main | FAB 6 | NOT BUILT | parked |

### Old catalogue clusters (120 CAT, 36 GEO, 25 ASTRA, 98 gates) not itemised above

Covered above by cluster: CAT 1 to 10 (habitats, climate, forest, hazards) = WLD-05/09/10; CAT 11 to 36 (people, health, clothing, family, nomadic, refugees) = PPL, ANI-09, ECO-31; CAT 37 to 50 (animals, farming) = ANI, ECO-16 to 21; CAT 51 to 66 (materials, workshops) = ECO-22 to 33, BLD; CAT 67 to 80 (settlement, experiments, knowledge) = BLD-10, AGE-08/09; CAT 81 to 96 (diplomacy, trade, roads, bridges) = SHP; CAT 97 to 120 (military, administration, breakaway) = MIL, RUL-08. The per-row AP statuses ("not started", "open") are stale for every cluster where I found code, so I did not carry them forward. Individual CAT/GEO rows I did not check one by one are [UNVERIFIED]. Gate rows M0 to M5 stay at the frozen 37/98 recorded in `CURRENT_STATUS.md`; I did not re-evaluate them.

## (a) Items with package NONE, ranked by player impact

1. Autonomous exploring (SHP-08, SHP-07): land parties forage, hunt, fish and camp by themselves; water exploration traces continents and finds new ones. Direct Boris ask in R16 F, absent from S30 and FAB.
2. Age gating by adopted practice instead of reserves, and retiring `AGE_STAT` as the main reward (AGE-08, AGE-07). This is Boris's 11-30 direction and changes the core loop.
3. Ships built in sections from dugouts to later eras, then carriers, underwater bases, space bases and ships (SHP-04, SHP-05). Boris 11-30; only in the addendum.
4. Asks from the 11-16 list that S30 never reports and FAB never lists: no harvesting in fall (PPL-04), level-floor placement relaxed for all buildings (WLD-13), drag-box multi-capture (ANI-01), people help carry logs (PPL-02), stronger trails scaling influence (SHP-13).
5. Quests and a player-facing ambition/glory ledger, plus great-person UI (RUL-03, RUL-04, RUL-05). Addendum only.
6. Visual-quality pass: more detail, less cartoony, unique look per civ (VIS-01 to VIS-03). Addendum only, no package id.
7. Disasters and fire: flood, drought, wildfire, building fire with warning and recovery (WLD-10, BLD-08, MIL-11).
8. Victory paths beyond conquest, with continuation (MIL-09).
9. Neighbour requests, woodland residents, finished ruin exploration (SHP-16, WLD-17, WLD-16).
10. Farming depth: rotation, manure, pests, plough, calibration (ECO-18, ECO-19, ECO-21).
11. Health and community life: injuries, healers, morale, funerals, festivals, heirlooms, village-life rhythm (PPL-09, PPL-12 to PPL-14).
12. Riding, chariots, projectile siege, hide armour/shield/helm (ANI-08, MIL-07, MIL-08).
13. Markets, labour agreements, rival city planning, selective disclosure (SHP-11, SHP-12, BLD-13, SHP-19).
14. Replayable RNG, mud-brick chain, dyes and glass, kefir, container identity (PRF-11, ECO-29, ECO-26, ECO-25, ECO-22).
15. Parked by FAB with no package: first-person reports/audience/ride-along (FPV-04 to FPV-06), empire autopilot (AGE-14), cash crops and unique goods (ECO-27), seasonal music (AUD-02).

## (b) Conflicts between sources

1. FAB section 2 vs src. FAB marks as unbuilt or thin: tin/bronze, lime and dressed stone, steel, paper, gunpowder, Classical and Iron units, Medieval ships and wonders, maps above 2080, smoke cues, tool-wear UI, hull art. All are on main (`138d1b2`, `76d2c5c`, `8ff6157`, `84ccfdf`, `800464d`, `53370e0`, `333f0bf`, `8b21004`, `a096809`). PF section 2 and 6 and BLUF 2 and 3 carry the same stale claims; they were written the same day those commits landed.
2. ADD vs src. ADD says rulers, dynasties, succession, marriage alliances and revolutions are not built, and that wonder suggest mode and ruins are open. src has all of them in some form (RUL-01, WLD-15, WLD-16). Only quests are truly absent.
3. Order of work. Boris 11-30: current ages first (new resources each era), then first person, then later ages. FAB puts storage buffers, painted fields, exploration parties, hull art and loading screen (Phase 2) before ages (Phase 3), and puts the age work in the same phase as first-person polish. PF recommended ages first, then loading screen, donut, first person, bigger maps, eras last. FAB's phase order contradicts Boris's.
4. How ages unlock. Boris and the addendum: unlocks come from experiment, practice, copying and incentives; no research yield. src: the knowledge/practice network matches, but `AGE_COST` still gates by reserves, population and buildings, `AGE_STAT` is still the main reward, and `discovery.ts` still has `points` and `TRADITION_COST` (RA says spending was removed). PF section 2 explicitly keeps the reserve rule; FGB CAT-77 and GOV-ORGANIC-KNOWLEDGE say replace it.
5. First-person avatar. FPD and PF recommend a bodiless witness first; src built possession with orders at the crosshair. FAB D5 asks Boris to accept it. Decision still open.
6. Ferries. FAB D7 recommends dropping ferries; R16 C lists "ferries stuck" as a bug Boris expects fixed. Needs his yes.
7. Auto work. FAB D2 wants it on by default; `sim.ts:514` has it off for new villages, which is the winter-idle complaint.
8. Visual approval. AP says visual work is pre-approved and ships without review; ADD says visual items stay live until Boris confirms; CP says Boris reviews renders before pushing; HELD_VISUAL_WORK keeps an art-overhaul pause.
9. Save compatibility. FAB D8: keep old saves loading. MC, `731452d` and AP "save-compat relaxed" refuse or drop older saves.
10. Mobile. AP rows and `55815de` invest in 390 px layouts; `AGENTS.project.md` and FAB 6 say desktop only.
11. Definition of done. AP and FGB count credit by frozen gates (37/98) from tests and built checks; FAB requires a browser play-test on the published build.
12. Sim Worker. CP Phase 1 requires it; FAB cuts it; code exists and is off.
13. Era look. FGB CHAT-ERA-FIXED says buildings do not morph by era; `wealthTiers.ts` and the primitive-to-wealthy ask (RL) may change look by wealth [UNVERIFIED which wins].
14. Map ceiling. PF proposes 10,400 m standard and 20,800 m ceiling; FAB defers everything above 2080; src already ships 4160.
15. Who owns what. `WHOLE_GAME_WORKSPLIT.md`/`TASK_LANES.json` (Claude/Codex/Grok lanes) vs HO (local session takes all lanes). HO says ignore the older lanes.

## (c) Stale or superseded plans, safe to ignore

- `docs/parallel/CLAUDE_LIVESTOCK.md`, `GEMINI_EXPERIENCE.md`, `GEMINI_CHAT_HANDOFF_2026-11-11.md`, `GROK_PRESTIGE.md`, `GROK_SIMPLE_TASKS.md`: each carries a superseded header. Keep only as request context.
- `docs/parallel/TASK_LANES.json`, `WHOLE_GAME_WORKSPLIT.md`, `COORDINATION.md`, `CLAUDE_WORKPLAN.md` cadence, `EXECUTION_CONTRACT.md` roles: replaced by HO.
- `docs/parallel/COMPLETION_PLAN.md` (speed-first, Worker, six-lane phases) and `COMPLETION_LOG.md`: replaced by FAB.
- `docs/parallel/CODEX_LOGIC_QUEUE.md`, `CANDIDATE_*.md`, `HELD_VISUAL_WORK.md`, `PENDING_SOURCE_CHECKPOINT.md`, `GROK_CLAUDE_MERGE_HANDOFF_2026-11-11.md`, `DAILY_SUMMARY.md`: branch-specific snapshots from 11-11 to 11-14.
- `docs/parallel/CURRENT_STATUS.md`, `AUTOPILOT.md` operating system, throughput and status columns, `FULL_GAME_BACKLOG.json` statuses: written 11-11 to 11-18. Use only as a request inventory; do not trust any "not started".
- `docs/parallel/ORIGINAL_INCENTIVE_FIRST_PLAN.md`, `docs/AI_INCENTIVES.md` audit snapshot, `docs/REQUEST_AUDIT.md` status columns: historical.
- `claude/MASTER-checklist-2026-11-15.md` Live and On-main lists: superseded by S30 for lanes A to F; still the only record for the 11-14 and 11-15 asks.
- `claude/PLAN-longer-seasons-2026-11-15.md`: its decisions were implemented (`3abdb7c`, `b6e91aa`).
- `claude/PLAN-future-2026-11-15.md` section 1 ("no first-person code"), section 2 and 6 (no tin, no steel), section 3 (fixed nav grid, sizes), and its order of work: stale for those facts. Sections 4, 5 and the Earth/donut designs remain valid.
- `claude/COMPLETION-PLAN-fable.md` section 2 rows listed in conflict 1, and "Stray unmerged work" (`wt-P18`, `wt-P19` superseded).
- `docs/FIRST_PERSON_DESIGN.md` phases 0 to 2 are built; its eye-level findings and reports/audience/ride-along sections remain live.
- `docs/FUTURE_SYSTEMS_AUDIT.md` section B (skills) is partly built (`skills.ts`); sections A, D, E remain proposals.
- `claude/KNOWN-FAILING-TESTS.md` and the failing list in HO: partial (33 of 878); rerun before trusting.
