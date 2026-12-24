# Late ages gap report (LATE1)

Base: `origin/main` at `6084ac0`, plus the LATE1 commit that ships ladder E (Industrial Age). Sources read: `claude/MASTER-BACKLOG-RECONCILED.md` (AGE-06/07/12/13, SHP-04/05, MIL-07/09), `claude/DESIGN-discovery-and-empire-abstraction.md` (1.2, 1.3, 2.9, 2.10, 3.6, D1 to D7), `claude/COMPLETION-PLAN-fable.md` (Phase 3 and 4), `claude/requests-2026-11-30-direction.md`, `claude/PLAN-future-2026-11-15.md` section 2 (era table, indices 6 to 10), and the code: `constants.ts` (`AGES`, `AGE_COST`, `AGE_STAT`, `AGE_CHOICES`), `advancement.ts`, `rivalAges.ts`, `ladder/*` (ladders A to D), `methods/defs*.ts`, `tradeFleet.ts`, `wonderDefs.ts`, `victory.ts`.

## BLUF

- Before LATE1 the code had **no age after the Renaissance at all**. `AGES` stops at index 5, `ageUpIssue` returned "final age" at 5, and persistence rejected any age above 5. Ladders A to D (tin, salt, silver-lead, pitch, hemp, sulphur, saltpetre, woad, murex, marble, alum, glass sand, oak galls) cover Bronze to Renaissance only.
- The backlog (AGE-12, PLAN-future section 2) wants five more ages: Industrial (6), Electric (7), Information (8), Orbital (9), Interplanetary (10), plus later vessels (SHP-05) and planets (AGE-13).
- **LATE1 implements Industrial (age 6) as opt-in ladder E** (`ladderEVersion`, in the Full preset): coal seams, coke, pig iron, an Ironworks building, steam engines, rifled muskets, the Rifleman, a steam packet trade hull, seven method rows, trade goods, rival parity, a knowledge topic and prestige rows. Default games are bit-identical (seeded digests match `6084ac0`), `SAVE_VERSION` stays 17.
- Industrial is still thin next to the PLAN-future row: no railways, factories, brickworks, telegraph, field guns, colliery building or sanitation. Ages 7 to 10 have nothing.
- The next blocker for ages 7 and up is structural, not content. Every age past 6 needs a per-world age ceiling that is more general than `finalAge()` (today 5 or 6). It also needs a power-flow model for Electric, a planet/ledger tier for Orbital and Interplanetary (`docs/WORLD_SCALE_DESIGN.md` section 4, not built), and the sectional ship model for carriers and space hulls.

## How to read the tables

"Exists" means it is in `src` on main after LATE1. "Backlog wants" quotes PLAN-future section 2, DESIGN 1.3 and the master backlog. Status: BUILT, PARTIAL, NOT BUILT.

## Age 6: Industrial (ladder E, LATE1)

| Area | Exists after LATE1 | Backlog wants | Status |
|---|---|---|---|
| Age itself | Index 6, "Industrial", only when `state.ladderE===1`. `finalAge(g)` is 6, else 5. `ageCostFor(g,6)` is the readiness row (pop 175, food 960, wood 400, stone 300, copper 80, iron 64). `AGE_STAT[6]`=1.68, frozen per D3 (b). Own age-choice pair (Steam pumps / Drilled lines), because `AGE_CHOICES` length seeds every game. Persistence allows age 6 only in ladder E saves | An Industrial age with its own choice pair, civic buildings and variety count | BUILT |
| Advance rule | Same for player and rivals. Needs the existing institutions plus University and Ironworks, 10 building types, the reserve rows, and an adopted practice: 12 coke and 8 pig iron held (kept, not spent). In a methods game it also needs 2 of the era-6 methods working (D1 b) | Advance by adopted practice, not a reserve payment (AGE-08) | BUILT for this age |
| Resources | Coal seam lodes (`kind:'coal'`), seeded, upland, away from the start, workable from the Renaissance. Items: coal, coke, pig iron, steam engine, rifle | coal, coke, steel, bricks, rope-and-rail, early chemicals | PARTIAL (no bricks, rail, chemicals) |
| Recipes | `cokeCoal` (kiln, age 5), `smeltPigIron` (ironworks, age 5), `castSteamEngine` (ironworks, age 6), `boreRifles` (ironworks, age 6). All paid batches; nothing minted | coking, steam pumping, rail traction, standard parts | PARTIAL |
| Buildings | Ironworks (age 5 type, ladder E worlds only, 2 production slots, mesh with furnace stack and chimney). Classic renderer (no carved-style family yet) | colliery, steelworks, brickworks, factory, railway station and line, telegraph office, sanitation works | PARTIAL (1 of 7) |
| Units | Rifleman (age 6, barracks; costs food, timber, iron, 1 rifle, 2 powder). Rivals kit adults as riflemen from the same goods | rifleman, field gun, steamship crew | PARTIAL (no field gun) |
| Ships | Steam packet trade hull (`steamer`, age 6, harbour tier 3). Needs a held steam engine, burns 6 coal per voyage, same pace in any wind. Steps down to the galleon when short. Foreign industrial traders sail it. Trade-party hull art added | steam hulls; sectional ships to later eras (SHP-04) | PARTIAL (trade hull only; no warship, no sectional steam section) |
| Methods | `kiln.coking`, `build.ironworks`, `metal.blastFurnace` (era 5), `power.steamEngine`, `arms.rifling`, `arms.riflemanDrill`, `hull.steamPacket` (era 6). They gate the real recipe, building, unit and hull keys. Adjacent, offered, counted and learned by rivals only in ladder E worlds (`methodInWorld`) | discovery by practice, copying, trade; no research yield | BUILT |
| Trade | coal, coke and pig iron are trade goods in ladder E worlds. Non-holder rivals keep a coke and pig-iron reserve, so they ask for both | coal trade, coal gate for rivals | BUILT |
| Rivals | Seeded coal-seam holders cut and coke coal. Any rival with coke and iron smelts pig iron. Industrial rivals cast engines and bore rifles. Rival advance uses the same `ageUpIssue`, and the Ironworks comes in through `missingAgeBuildings` | rivals gain a coal gate; AI builds rail corridors | PARTIAL (no rail AI) |
| Victory and legacy | Prestige rows: Ironworks in blast (+20) and steam engines held (+6 each, cap 5). These feed `civicPrestige`. Knowledge and prosperity victory paths read `age >= N` and count age 6 naturally | an industrial victory or legacy hook | PARTIAL (no Industrial wonder, no dedicated path) |
| UI | World option checkbox; Full preset; HUD and Ages screen list the ages from the snapshot (7 in ladder E worlds); readiness card uses the snapshot cost; knowledge topic "Coal, coke and iron" | in-game visibility | BUILT, not seen in a browser |
| Pressure | Coal seams run dry unless the Steam pumps pick is taken. Engines and steamers burn coal | fuel and smoke pressure | PARTIAL (no smoke or pollution) |

## Age 7: Electric (Modern)

| Area | Exists | Backlog wants | Status |
|---|---|---|---|
| Age | nothing (`finalAge` tops out at 6) | index 7 | NOT BUILT |
| Resources | none | oil and rubber as located nodes; refined fuel; electric power as a measured flow (like watermill river flow); concrete, aluminium | NOT BUILT |
| Buildings | none | power plant, substation, refinery, concrete works, airfield, hospital, broadcasting tower | NOT BUILT |
| Units | none | tank, aircraft, motor truck | NOT BUILT |
| Ships | none | motor and oil-fired hulls; aircraft carriers (SHP-05) | NOT BUILT |
| Methods | none | method rows per recipe/building/unit in the same pattern | NOT BUILT |
| Victory and legacy | none | none named | NOT BUILT |
| Prerequisite | a flow model for power (none in `src`); a vehicle model for land and air units (none) | | missing systems |

## Age 8: Information

| Area | Exists | Backlog wants | Status |
|---|---|---|---|
| Resources | none | silicon, rare earths, data as a service | NOT BUILT |
| Buildings | none | data centre, solar and nuclear plants, research lab (the lab must stay a practice site, not a research yield) | NOT BUILT |
| Units | none | drone, robot hauler | NOT BUILT |
| Ships | none | underwater bases (SHP-05) | NOT BUILT |
| Rivals | none | tech parity pressure | NOT BUILT |

## Age 9: Orbital

| Area | Exists | Backlog wants | Status |
|---|---|---|---|
| Resources | none | rocket fuel, structural alloys, vacuum goods | NOT BUILT |
| Buildings | none | launch pad, mission control, orbital yard | NOT BUILT |
| Units and craft | none | rocket, orbiter; space bases and ships (SHP-05) | NOT BUILT |
| Victory | none | space race as the end-game rivalry | NOT BUILT |
| Prerequisite | regional/ledger tier (WORLD_SCALE_DESIGN section 4) not built | | missing system |

## Age 10: Interplanetary

| Area | Exists | Backlog wants | Status |
|---|---|---|---|
| Resources | none | regolith goods, ice water, local energy | NOT BUILT |
| Buildings | none | landing site, habitat dome, regolith mine, ice extractor, mass driver, colony hall | NOT BUILT |
| Planets | none | planet records plus seeds, colonies as ledger rows, transfer windows (AGE-13) | NOT BUILT |

## Cross-cutting gaps for every later age

1. Age ceiling. `finalAge()` is a two-way switch (5 or 6). Ages 7 and up need a per-world ceiling (for example `state.ageCeiling`) and the same switch in persistence, rival pace (`RIVAL_AGE_PACE` steps already scale), `ageCostFor`, `AGE_NAMES` and the HUD snapshot. The current seams (`ageCostFor`, `ageName`, `finalAge`, `hud.ages`) were added so this is a single-place change.
2. `AGE_CHOICES` must not grow: its length seeds the benefit shuffle for every game. Later ages need their own fixed pairs, as Industrial has.
3. Music and audio ladders stop at age 4 (`music.ts`, `scene/audioState.ts`). The Industrial Age plays Renaissance-era music. Not a crash; noted.
4. Wonders: `wonderDefs.ts` covers ages 1 to 5. There is no Industrial or later wonder.
5. Sectional ships (SHP-04): later hulls (steam, carriers, submarines, spacecraft) should be sections in the SHP1 model, not more trade-fleet rows.
6. Victory paths beyond conquest exist (`victory.ts`), but none is tied to a later-age achievement.

## Recommended next tier

1. Finish Industrial depth before age 7: brickworks (clay to brick, a building material), a colliery building (coal mined in place with a pump that burns coal), rail track as a road surface that speeds haulage (`roadsCard`/route surfaces exist), a field gun, and an Industrial wonder.
2. Then generalise the age ceiling (cross-cutting item 1) and build Electric around one new system: power as a flow.
