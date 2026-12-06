# Hearthwild MASTER LEDGER, 2026-12-05

STALE-NOTE (orchestrator, 3:00 PM ET): rows were checked at repo HEAD 3d14513. Since then main moved to 8380a88, which makes Full Hearthwild the core game for New game (CORE-1 now BUILT; every OPT-IN (Full) row below is CORE for new worlds), and 9489c3b added the achievement observer (ACH-1: observer BUILT, panel still NOT BUILT). Live release 2026-12-05T19-49-41-098Z is built from 8380a88. Nov 14 Project ledger rows (B1-B35, N, U, G, V) are not merged yet.

BLUF: One list of everything Boris has asked for that I can read from the repo, deduped, each row checked against `src` at repo HEAD `3d14513` (not trusting docs). Biggest finding: nearly every system built since Nov 30 (methods, realm autopilot, forces and fire, languages, civs, settlements, quests, victory, farm depth, neighbours, injuries, siege, sectional ships, ladders C to F) exists in `src` but is OFF in a default new game; it only switches on with the "Full Hearthwild" checkbox (`DEFAULT_START_OPTIONS` has no `fullHearthwild`; `FULL_HEARTHWILD_FLAGS` holds all of them; `Engine.configureNewWorld` adds only geology, forest ecology, mountain). Boris's "make every system core" ask is therefore NOT BUILT (queue item 2, in flight by a helper). Today's 9 live bugs (B1-B9) and 7 new design asks (achievements panel, generated music, render distance, tutorial minimise, HUD cohesion, prestige pigments, priority order) are mostly NOT IN QUEUE. B1 root cause found: the Legacy panel's Close button calls only `dismissVictory`, never the dock's `shut`, so it cannot close the panel unless a victory is pending.

## Legend

- Status: BUILT (in src and wired), PARTIAL (gap named), NOT BUILT (no src evidence), UNVERIFIED (cannot tell from src; source named). "Built" never means play-tested; it means code is present. I did not run tsc, tests or a browser.
- Check basis: rows marked `[V]` I re-grepped or read in src today. Rows marked `[MB]` are carried from `claude/MASTER-BACKLOG-RECONCILED.md` (verified against src at `eadaf4c`, older than HEAD) and not re-checked by me; treat as stale-possible.
- Core?: CORE (on in a default new game), OPT-IN (Full) (only via Full Hearthwild box or its own checkbox, all inside `FULL_HEARTHWILD_FLAGS`), n/a.
- Societies: P player, R rival tribes, C civs (arrivals), S settlements/colonies, X raiders. Y = all that make sense. Anything not confirmed is marked UNVERIFIED.
- Q# = item in `claude/PLAN-fable-2026-12-05.md` queue (Project-only; numbers as you gave them): 1 publish proof, 2 everything on by default, 3 discovery by practice visible, 4 new resource every current age, 5 sectional ships, 6 expansion incentives, 7 settlement strain/breakaway, 8 civs rise/fall, 9 languages, 10 empire autopilot, 11 rivals that threaten, 12 Nov 30 asks checked live, 13 parity sweep, 14 first-person polish, 15 later ages, 16 Steam/friend beta. "n/a built" = built, no queue work needed beyond the live check.
- Source short names: D5b = `/tmp/requests-2026-12-05-b.md`; D5a = Boris's earlier 12-05 asks (as relayed to me, treated authoritative); N30d = `requests-2026-11-30-direction.md`; N30e = `requests-2026-11-30-evening.md`; R16 = `requests-2026-11-16-backlog.md`; L15 = `requests-2026-11-15-local.md`; MC = `MASTER-checklist-2026-11-15.md`; ADD = `COMPLETION-PLAN-addendum.md`; FAB = `COMPLETION-PLAN-fable.md`; MB = `MASTER-BACKLOG-RECONCILED.md`; RA = `docs/REQUEST_AUDIT.md`; FGB = `docs/parallel/FULL_GAME_BACKLOG.json`; LAG = `LATE-AGES-GAP-REPORT.md`; DD/DL/DF = the three DESIGN docs.

## 1. Core-on and process asks (Dec 5 and standing)

| ID | Ask (Boris's intent) | Said in | Status | Core? | Societies | Boris would SEE | Q# |
|---|---|---|---|---|---|---|---|
| CORE-1 | Every system core, not optional; remove the setup checkboxes | D5a | NOT BUILT [V]. `WorldSetup.tsx:16-69` still shows 15 checkboxes; `startOptions.ts` default has no `fullHearthwild`. Helper in flight, not landed in this tree | OPT-IN (Full) | n/a | New game with no ticks has quests, languages, civs, fire, ladders | 2 |
| CORE-2 | Electric needs Industrial | D5a | BUILT [V]. `newWorldArgs` and checkbox: ladderF implies ladderE | OPT-IN (Full) | P,R UNVERIFIED for F | Electric box ticks Industrial and locks it | 15 |
| CORE-3 | One master list (stop seeing many lists) | D5b | THIS FILE; project docs still plural | n/a | n/a | One file | n/a |
| CORE-4 | Order of work: current ages with new resources first, then first-person polish, then later ages | N30d, D5a | n/a (process). Queue order 4 then 14 then 15 respects it; MB conflict 3 (FAB phase order) is stale if the queue replaces FAB | n/a | n/a | n/a | 4,14,15 |
| CORE-5 | Autonomy: keep going without check-ins, 5% usage reserve, message only for important updates; no more planning sessions, execute reconciled backlog | N30d, N30e (16, 21:57) | n/a (standing order) | n/a | n/a | n/a | n/a |
| CORE-6 | "Live" only after `/__hearthwild_health` shows the release; visual items stay live until Boris confirms | ADD, FAB | n/a (process). Repo has `claude/bugs/*-REPORT.md` browser re-verification reports (latest BT12, release 2026-12-03T08-30-45) | n/a | n/a | Health endpoint shows release id | 1 |
| CORE-7 | Publish current main to the live port | FAB 0.1, MB PRF-07 | UNVERIFIED (no way to read the live port). Last release named in repo is 2026-12-03T08-30-45-191Z (BT12); today's bugs came from build 2026-12-05T01-19-32-575Z | n/a | n/a | Refresh shows new commit id | 1 |
| CORE-8 | Default Auto work OFF at game start (reverts package 1.2) | N30e 3 | BUILT [V]. `sim.ts:580` new worlds start `autoWorkEnabled=false`. Conflicts with FAB D2 (wants on) and with "winter group idle" PPL-3 | CORE | P only (rivals always run own AI) | New game: people on hold until Auto work is pressed | 12 |

## 2. Dec 5 live-build bugs (D5b) and Dec 5 design asks (D5a)

| ID | Ask | Said in | Status | Core? | Societies | Boris would SEE | Q# |
|---|---|---|---|---|---|---|---|
| BUG-1 | Legacy panel Close button does nothing | D5b B1 | NOT BUILT (bug present) [V]. `ui/victory/VictoryCard.tsx:23` button calls local `close` (`dismissVictory`, victory.ts:99) not the DockSlot `shut` (HandleDock.tsx:73), so a non-pending panel never closes; Esc and the dock handle still work | OPT-IN (Full) (victory) | P | Close shuts the Legacy panel | NOT IN QUEUE |
| BUG-2 | Test lab nearly crashed the game on open | D5b B2 | UNVERIFIED [Source: D5b]. `TestPanel.tsx` computes terrain metrics, command and job diagnostics and mounts `WorldSetup` on every render (`useMemo` only on terrain); no crash repro in repo | n/a | n/a | Test lab opens instantly | NOT IN QUEUE |
| BUG-3 | Walking looks like hopping; at fast speed looks like humping | D5b B3 | UNVERIFIED [Source: D5b]. Anim code in `scene/characterAnim.ts`, `characterRig.ts`; not inspected for stride/bob cause. Related older ask R16 "animations at speed multiples" (SPD-1) | CORE | Y (all people) | Normal gait at 1x, 4x, 8x | NOT IN QUEUE |
| BUG-4 | Auto camera adjustment for elevation does not work | D5b B4; R16 A (camera over hills) | PARTIAL [V]. `cameraClearance.ts` rules exist (maximumRaiseMetres 192, settleRate 6); earlier S30 said "pitch no longer moved by terrain"; Boris says auto elevation still broken | CORE | n/a | Camera lifts over a ridge and settles | NOT IN QUEUE |
| BUG-5 | Tree sway far too strong | D5b B5 | NOT BUILT (tuning) [V]. `painterVegetationMaterial.ts:8` `PAINTER_WIND_RULES={treeSway:.0068,grassSway:.34,flutter:.012}` | CORE | n/a | Trees barely move in normal wind | NOT IN QUEUE |
| BUG-6 | Civ/political regions not drawn on map with that filter on | D5b B6 | UNVERIFIED [Source: D5b]. No border/political overlay found in `ui/WorldMinimap.tsx` or `scene/`; realm "regions" (`realm/regions.ts`) are halls clusters, not a map layer. Likely NOT BUILT | OPT-IN (Full) (civs, realm) | C,R,S | Coloured territory under the filter | NOT IN QUEUE |
| BUG-7 | Early buildings show stone/paving foundation; should be dirt/earth. Doorway far too big | D5b B7 | PARTIAL [V]. Foundations are graded boxes sunk to terrain (`game/siteFoundation.ts`, `scene/foundations.ts`, `forces/foundations.ts`); I found no material-by-era or stone-need rule for the foundation look. Door scale: MB BLD-06 `8dde53d` fixed clearance vs people, not ratio to building [MB] | CORE (look), OPT-IN (Full) (forces foundations) | Y | Hut sits on earth pad; door about person height | NOT IN QUEUE |
| BUG-8 | Test lab set to Renaissance showed no windmills/watermills/later content | D5b B8 | NOT BUILT (cause found) [V]. `TestPanel.tsx` Age select only sets `tribe(0).age` and rebuilds the view; grants no methods, buildings, knowledge or goods, and later content is method/knowledge-gated. Not an old build necessarily | n/a | P | Age set to Renaissance also unlocks its content | NOT IN QUEUE |
| BUG-9 | Every new game starts near a mountain | D5b B9 | UNVERIFIED [Source: D5b]. `ensureMountain` (`mapgen/guaranteedMountain.ts`) only raises a massif when none exists, sited in the most inland 8%, applied to every fresh world (`engine.ts:512`). Start-site/mountain adjacency not measured; plausible given inland siting | CORE | P | Starts vary: coast, plain, upland | NOT IN QUEUE |
| REN-1 | Render distance clunky: terrain fragments float in the sky, pop-in; cull only at very far zoom | D5a | UNVERIFIED [Source: D5a]. Terrain is bank-tile layered (`scene/bankTerrainLayer.ts`, `terrainSurface.ts`); no distance cull constant located for terrain tiles; `horizonRing.ts` exists | CORE | n/a | No floating chunks; no pop-in when panning | NOT IN QUEUE |
| ACH-1 | Achievements panel (observer exists, no panel) | D5a | NOT BUILT [V]. No `achievement` in `src` (only `warPrestige.ts` text); no panel. "Observer exists" UNVERIFIED [Source: D5a] (not found by name) | n/a | P | A panel listing earned achievements | NOT IN QUEUE |
| AUD-1 | Generated music per game from campfires and communal gatherings; changes over time; new music unlocked by cultural institutions; start basic | D5a | NOT BUILT [V]. `game/music.ts` streams 6 recorded mp3 tracks chosen by age/season (`peacefulMusic`); `proceduralAudio.ts` is ambience only. No generation, no campfire/institution hooks | n/a | P (R,C UNVERIFIED) | A different score per world that grows with culture | NOT IN QUEUE |
| UI-1 | Tutorial minimisable | D5a | BUILT [V]. `TutorialCard.tsx` has "Hide hints" and a resume chip ("Tutorial paused - step N") | CORE | P | Tutorial collapses to a chip | n/a built |
| UI-2 | HUD buttons cohesive; UI never clashes; one visual language for every button/panel | D5a, D5b | PARTIAL [V]. `ui/hearth/*` is the kit (`kit.tsx`, `hearth.css`, `palette.css`); older panels (`Hud.tsx`, `TestPanel.tsx`, many `ui/*Controls.tsx`) are separate; BT1 reports overlap/clutter (BROWSER-REPORT). No audit of consistency | CORE | n/a | All buttons share one style/size set | NOT IN QUEUE |
| VIS-1 | Colours and shapes follow era and resources; no early blue, bright green or round domes; pigments as prestige | D5a, D5b | PARTIAL [V]. Blue/purple cloth is ladder C only (woad Iron, murex Classical; `ladder/tinLode.ts`, `adorn.ts`); round domes exist in `scene/villageCivic.ts`, `wonderRecipes.ts`; no era palette gate on buildings found; "bright green" unmeasured | OPT-IN (Full) (ladder C) | Y | Early villages earth-toned; blue and dyed colour only from dye goods | NOT IN QUEUE |
| VIS-2 | More detail (V1), less cartoony (V2), unique look per civ (V3) | ADD, MB | PARTIAL [MB]. 14 civ styles built (`civStyles.ts`); V1/V2 open and not measurable from src | CORE | Y | Real-render review by Boris | NOT IN QUEUE |

## 3. AI, behaviour and quests (D5b)

| ID | Ask | Said in | Status | Core? | Societies | Boris would SEE | Q# |
|---|---|---|---|---|---|---|---|
| AI-1 | Auto work: palisades must surround the town (goal understood) | D5b | PARTIAL [V]. `autoDefence.ts:82-147` builds palisade sections as method-practice evidence for `build.lookout`, "extra sections wanted as building practice", not a ring plan; the cause of Boris's complaint | CORE (Auto), practice part OPT-IN (Full) | P (R have own `rivalConstruction.ts`, UNVERIFIED) | A closed ring round the settlement | NOT IN QUEUE |
| AI-2 | Auto work: full-size farms, not random farmland patches | D5b | PARTIAL [V]. `autoGrowth.ts` sizes by `peoplePerSecuredField:6` and diversifies crops; farm size/shape rule not confirmed; painted fields (ECO-9) not built | CORE (Auto) | P; R `rivalFarming.ts` UNVERIFIED | Few large fields sized to population | NOT IN QUEUE |
| AI-3 | Make other tribes and own people actually smarter, not more if-statements | D5b | NOT BUILT as a design [V]. Current AI is rule-driven (`autoGrowth.ts`, `autoDefence.ts`, `rivalCompetence.ts`); `DD` methods network is the closest thing (practice-learned capability). Boris asked "how", answer owed | CORE / OPT-IN (Full) (methods) | P,R | People/tribes visibly learn from practice, not scripts | 3 (partly) |
| AI-4 | Fires visibly burn buildings progressively | D5b | PARTIAL [V]. `scene/fireLayer.ts` draws flame and smoke scaled by `progress`; no char, blackening, roof collapse or ruin; fire sim `forces/fire*.ts` | OPT-IN (Full) (fire) | P (R,S UNVERIFIED) | Building chars then collapses to rubble | NOT IN QUEUE |
| QST-1 | Quests: Fallout random-towns / Skyrim style: strange forest places, hidden people, different villages; creative, fantasy, NO monsters (max a raging animal) | D5b; ADD; N30e 15 | PARTIAL [V]. `quests/` kinds are only `putDownCamp, putDownCult, foundHall, foundNearRival`; `neighbours/woodland.ts` (hermits, foragers), `ruinExplore.ts` exist; no hidden-village, no raging-animal, no varied story quests | OPT-IN (Full) (quests, neighbours) | P (cults on R/X) | Varied discoverable places with small stories | NOT IN QUEUE |
| QST-2 | Violent cults of raiders/tribes to put down; nothing more on religion | N30e 15 (20:12) | BUILT [V]. `putDownCult` quest kind with cult name | OPT-IN (Full) | P vs R,X | A quest to end a cult | n/a built (goes with 2) |
| QST-3 | Player-facing ambition/glory ledger, great persons UI | ADD, MB RUL-3/5 | BUILT/PARTIAL [V]. `quests/` ledger via `glory.ts`, `ui/quests/QuestCard.tsx`; great-person UI UNVERIFIED | OPT-IN (Full) | P | Ledger card | 2 |
| QST-4 | Site quests in the Fallout/Skyrim spirit, no monsters: hermit with a craft, bear-den ruin, lost traveller, hamlets at odds, failed harvest, herders missing, cult hollow; found by exploring, answered by sending people | ADD | BUILT, UNSEEN. `src/game/quests/sites*.ts`, Journal tab inside Journeys (`src/ui/hearth/journalPanel.tsx`), tests `scripts/site-quests.test.mjs` | CORE (questsVersion 1) | P | Journeys > Journal | 2 |

## 4. Nov 30 direction (N30d) and discovery, ages, ships, empire

| ID | Ask | Said in | Status | Core? | Societies | Boris would SEE | Q# |
|---|---|---|---|---|---|---|---|
| DISC-1 | Unlocks come from experimenting, practice, copying, incentives, not research yield; for ALL technologies | N30d, ADD, RA | PARTIAL [V]. `methods/` (defs, trial, insight, incentives, rivals.ts, transferRegistry); no research resource anywhere. But `discovery.ts` still has `points` and `TRADITION_COST` | OPT-IN (Full) (methods) | P,R (methods/rivals.ts); C,X UNVERIFIED | A "learning" line: what people practised and what it unlocked | 3 |
| DISC-2 | Age advance by adopted practice, not a reserve payment; retire flat `AGE_STAT` reward | N30d, FGB CAT-77 | PARTIAL [V]. `sim.ts:4148 ageUpIssue` adds `ageMethodsIssue` (methods games only) and industrial/electric practice checks, but reserve cost `canAfford(AGE_COST)` remains for all ages | OPT-IN (Full) | P,R (same `ageUpIssue`) | Age advance names the practices required, no resource bill | 3 |
| AGE-1 | New resource in every current age (Stone to Renaissance) | N30d, ADD | PARTIAL [V]. Ladders A-D (tin, salt, silver-lead, pitch, hemp, sulphur, saltpetre, woad, murex, marble, alum, glass sand, oak galls) in `game/ladder/`; all opt-in; new goods are item kinds, `ResKind` still 5 | OPT-IN (Full) (ladders C,D; A,B UNVERIFIED flag) | P,R (rival parity for E; A-D UNVERIFIED) | Each age shows a new node/lode and chain | 4 |
| AGE-2 | Later ages thin; first few good | N30d, ADD | PARTIAL [MB]. After ladders, Bronze-Renaissance deeper; see AGE-1 | OPT-IN (Full) | Y | n/a | 4 |
| AGE-3 | Industrial age | MB AGE-12, LAG | PARTIAL [V]. Ladder E: coal, coke, pig iron, ironworks, steam engine, rifleman, steam packet. No rail, factory, field gun (LAG); `ladder/rail.ts` exists, not assessed | OPT-IN (Full) | P,R (`age6Rivals.ts`) | Age 6 reachable | 15 |
| AGE-4 | Electric age (age 7) | D5a, LAG | PARTIAL [V]. Ladder F: dynamo, power station, wire, telegraph, arc lamps, brownout rule (`ladder/electric.ts`, `power.ts`) | OPT-IN (Full) | P; R UNVERIFIED | Age 7 reachable | 15 |
| AGE-5 | Ages beyond Electric (Information, Orbital, Interplanetary), planets, colonies | L15 3, MB AGE-12/13 | NOT BUILT [V]. `AGE_NAMES` stops at Electric (`ladder/industry.ts:57`) | n/a | n/a | n/a | 15 |
| AGE-6 | Age benefits differ each game | R16 F | BUILT [MB]. `ageBenefits.ts` seeded | CORE | P | n/a | n/a built |
| SHP-1 | Ships built in sections scaling from dugouts to later eras | N30d, ADD | PARTIAL [V]. `game/ships/` (sections, yard, profile), `ui/ships/ShipSections.tsx`; plans defined from keel/plank/deck up, steam hull as trade hull only | OPT-IN (Full) (ships) | P; R UNVERIFIED | Slipway: lay keel, add shell/deck/rig | 5 |
| SHP-2 | Later vessels: aircraft carriers, underwater bases, space bases and ships | N30d, ADD | NOT BUILT [V]. No such code | n/a | n/a | n/a | 15 |
| EMP-1 | Empire runs on autopilot via higher abstraction levels | N30d, ADD | PARTIAL [V]. `game/realm/` (autopilot, orders, policy, regions, reports, steward), `ui/realm/RealmCard.tsx`; provisioned only with Auto work on; "ledger villages" CPU stage UNVERIFIED | OPT-IN (Full) (realm) | P only | A region/realm card running while idle | 10 |
| SET-1 | Reasons to found settlements; incentives for expansion tied to frontier/border systems (hall near contested frontier matters; claim land before a rival) | N30e 20, 21:57 | PARTIAL [V]. `settlements/incentives.ts, frontierClaim.ts, foundingCard.ts, volunteers.ts, siteReach.ts`; UI `ui/settlements/FoundingCard.tsx` | OPT-IN (Full) (settlements) | P; R `settlements/rivals.ts` | Founding card shows motive and reward | 6 |
| SET-2 | Settlement strain: more settlements drift and secede into own civs, depending on setup | N30e 20 | PARTIAL [V]. `settlements/{charters,terms,secession,levy,crowdingHook}.ts`, `SettlementsHud.tsx`; Allegiance ledger | OPT-IN (Full) | P,S; R UNVERIFIED | Allegiance gauge, secession warning | 7 |
| CIV-1 | Civs rise and fall; new civs from beyond the map with different languages | N30e 19 | PARTIAL [V]. `game/civs/` (arrivals, phase, successors, vigour, rumours) | OPT-IN (Full) (civs) | C,R | A foreign landing; a civ collapsing | 8 |
| LNG-1 | Languages: farther = more different, auto-generated, modular; early contact hard for distant civs only | N30e 17, 19, 21 | PARTIAL [V]. `game/languages/` (genome, drift, distance, understanding, interpreters), `ui/languages/*` | OPT-IN (Full) (languages) | P,R,C | Speech line shows partial understanding, gestures | 9 |
| RIV-1 | Rivals that actually threaten / strong rivals, difficulty spread | MC, FAB 2.6, MB MIL-3 | PARTIAL [MB]. `rivalCompetence.ts`, `rivalInvasion.ts`, `rivalConquest.ts`, `rivalSiege.ts`; "reaching Bronze reliably" UNVERIFIED | CORE | R | A rival raids or expands against you | 11 |
| FRC-1 | Forces layer: realistic but fun physics for sailing, building, movement, fire | N30e 13 | PARTIAL [V]. `game/forces/` (wind, weather, slope, ground, fire, bridges, foundations, pace, structure), `ui/forces/ForcesCard.tsx` | OPT-IN (Full) (forces, fire) | P (rivals UNVERIFIED) | Placement shows load/slope; storms matter | 2 |
| BRG-1 | Bridges: longer spans by technique (span ladder) | N30e 13 | PARTIAL [V]. `forces/bridges.ts`, `methods/defs-bridges.ts` | OPT-IN (Full) | P | Longer bridge options after a method | 2 |
| WIND-1 | Winds change with season and speed; simple navigation | N30e 11 | BUILT [V]. `game/wind.ts` seasonal swing, `WindReadout.tsx`, `sailingRules.ts` | CORE (wind), OPT-IN (Full) (forces wind) | P,R boats | Wind readout changes by season | 12 |

## 5. Nov 30 evening asks (N30e, items 1-13)

| ID | Ask | Said in | Status | Core? | Societies | Boris would SEE | Q# |
|---|---|---|---|---|---|---|---|
| UI-3 | Box select: plain drag, no modifier (Mac has no Alt) | N30e 1 | BUILT [V]. `engine.ts:776`, `boxCapture.ts:31` `boxDragIntent` select by default; capture when box holds only wild animals and no own people, or a pen/herd selected | CORE | P | Drag box selects people | 12 |
| UI-4 | Trail influence: no issue, leave | N30e 2 | n/a (no action). Note `influenceField.ts:82` trail wear scales path pace up to +12% | CORE | Y | n/a | n/a |
| UI-5 | Tutorial mode | N30e 4; L15; MB TUT-1 | BUILT [V]. `tutorial.ts`, `TutorialCard.tsx` | CORE | P | Start screen Tutorial | 12 |
| UI-6 | Start/loading screen with selectable options | N30e 5; L15 | BUILT [V]. `StartScreen.tsx`, `LoadingScreen.tsx`, `startOptions.ts` | CORE | P | Start screen with size, difficulty, year length, map | 12 |
| UI-7 | Civ 7 style leader screens: animated leader, dialogue options | N30e 6 | PARTIAL [V]. `LeaderScreen.tsx`, `LeaderConversation.tsx`, `leaderScreen.css`, `ContactPortrait.tsx` ("animated leader" art quality UNVERIFIED) | CORE | P with R,C | Talk screen with portrait and 2-5 options | 12 |
| EXP-1 | Exploration: offer Recall when supplies low, never automatic | N30e 7 | BUILT [V]. `explorationParties.ts:20` "persistent Recall-advised alert; the player decides"; `recallExploration` | CORE | P | Alert "Recall advised" | 12 |
| EXP-2 | Fix old single-unit Explore order: stays out while carrying goods | N30e 9 | PARTIAL [V]. `explorationOrders.ts` has `explorationLoad` (carry check) and retry logic; whether a carrying unit still "stays out" UNVERIFIED | CORE | P | Unit drops load then explores | 12 |
| BOAT-1 | Fish from the boat | N30e 8 | BUILT [V]. `game/boatFishing.ts`, `shallowFishSites.ts` | CORE | P (R UNVERIFIED) | Boat crew casts nets | 12 |
| BOAT-2 | Rowing and sailing animation | N30e 10 | BUILT [V]. `scene/boatOars.ts` (oars, rowers, heel/pitch from wind), `boatMotion.ts` | CORE | Y | Oars move; sail heels | 12 |
| NAME-1 | Game name: Hearthwild rejected, First Fire "somewhat better", wants more ideas | N30e 12 | NOT BUILT [V]. `routes/__root.tsx:6` `APP_NAME="Hearthwild"`; README says "Dawn of Empire"; save key `dawn-of-empire-v17`. Ideas list lives in `PLAN-future` | n/a | n/a | New title | NOT IN QUEUE |
| N30e-14/15 | Modular churches; religion work | N30e | SUPERSEDED by Boris 20:12 (dropped) except cults (QST-2) | n/a | n/a | n/a | n/a |
| N30e-16 | "Don't stop until the game is finished" | N30e | n/a (standing, CORE-5) | n/a | n/a | n/a | n/a |

## 6. Nov 16 lanes A-F (R16, sent Nov 30), status re-checked where I could

| ID | Ask | Status | Core? | Societies | Boris sees | Q# |
|---|---|---|---|---|---|---|
| CAM-1 | Camera over hills (zoom sets angle) | PARTIAL [V] (see BUG-4) | CORE | n/a | n/a | NOT IN QUEUE |
| PRF-1 | Choppiness and crashes | UNVERIFIED [Source: MB, never profiled in browser; BT reports measured in hidden pane] | CORE | n/a | steady fps | NOT IN QUEUE |
| ANI-1 | Detailed grass and river fish only on High | BUILT [MB] (`fishShoal.ts`) | CORE | n/a | n/a | n/a built |
| SPD-1 | 8x speed; 4x feels like 4x; animations at speed multiple | PARTIAL [MB]. 8x built (`engine.ts:1222`); "feel" UNVERIFIED (ties BUG-3) | CORE | Y | n/a | NOT IN QUEUE |
| SAV-1 | Autosave (season change, Saved cue) | BUILT [MB] (`SavedCue.tsx`) | CORE | P | "Saved" cue | n/a built |
| BLD-1 | Placement without perfectly level floor | PARTIAL [MB]. `slopeTiers.ts`, `siteSlope.ts` | CORE | P | n/a | NOT IN QUEUE |
| BLD-2 | All buildings rotatable, modular | BUILT [MB] (`buildingTraits.ts`) | CORE | P | n/a | n/a built |
| BLD-3 | Extensions bug | BUILT [MB] | CORE | P | n/a | n/a built |
| BLD-4 | Larger sizes of every building, bigger = more efficient | PARTIAL [MB]. `SIZE_TIERS` exists, "every building" UNVERIFIED | CORE | P | Size buttons | NOT IN QUEUE |
| BLD-5 | Multi-slot workshops fill automatically | BUILT [MB] (`slotFill.ts`) | CORE | P | n/a | n/a built |
| BLD-6 | Storage in every building | PARTIAL [MB]. `localStoreCapacity` read-only report; no per-building stock | CORE | P | Stock on building card | NOT IN QUEUE |
| PPL-1 | People look different each refresh | BUILT [MB] | CORE | Y | n/a | n/a built |
| BLD-7 | Crafting at town hall: go inside, per-building animations | BUILT [MB] source; browser look UNVERIFIED | CORE | P | n/a | 12 |
| SHP-3 | Bridges work, path over bridges; ferries stuck | PARTIAL [MB]. Node tests only; TOUR-REPORT 2026-12-01 stop 6 "bridge placement click did not place" (fixed? UNVERIFIED) | CORE | P | Hauler crosses bridge | NOT IN QUEUE |
| PPL-2 | 2-3 people per tree, help carry | PARTIAL [MB] | CORE | P | n/a | NOT IN QUEUE |
| ECO-1 | Fishing docks unused | BUILT [MB] with Auto on | CORE | P | n/a | n/a built |
| PPL-3 | Winter group standing idle | PARTIAL [MB]. Auto off by default (CORE-8) so idle is by design; idle-why card exists | CORE | P | Reason line | NOT IN QUEUE |
| PPL-4 | No harvesting in fall | UNVERIFIED [Source: MB]; `fieldWork.ts:42` has a harvest-row walk at phase 2 | CORE | P | n/a | NOT IN QUEUE |
| ECO-2 | Click stone to mine; slower mining; better sounds | BUILT [MB] (sound quality UNVERIFIED) | CORE | P | n/a | n/a built |
| ECO-3 | No clay in winter; clay digging "does not work" | PARTIAL [MB] (frozen rule built; "does not work" not reproduced) | CORE | P | n/a | NOT IN QUEUE |
| ECO-4 | Why stone rare; stone search | BUILT [MB] | CORE | P | n/a | n/a built |
| ECO-5 | Tools: spears, hooks, axes, picks, nets; hides from animals | BUILT [MB] (`workTools.ts`, `snares.ts`) | CORE | P | Tool wear bars | n/a built |
| ANI-2 | Click wild goat to capture (may flee) | BUILT [MB]; drag-box multi-capture now exists (`boxCapture.ts`) | CORE | P | n/a | n/a built |
| ANI-3 | Pen animals died with no notification | BUILT [MB] | CORE | P | Death notice | n/a built |
| ECO-6 | 20 food but storage full with 3 stores (explained) | BUILT [MB] | CORE | P | Storage chip | n/a built |
| ECO-7 | Food surplus lower (curiosity only, do not change back) | PARTIAL [MB]. Cause unmeasured | CORE | n/a | n/a | NOT IN QUEUE |
| EXP-3 | Explore: forage, hunt, fish, make camp on its own | PARTIAL [V]. `explorationParties.ts` mentions forage/hunt/fish/camp (47 hits); single-unit order path unclear | CORE | P | Party camps and feeds itself | 12 |
| EXP-4 | Explore water: trace continents, find new ones | PARTIAL [V]. `seaExploration.ts`, `explorationParties.ts` sea mode, `landmasses` list | CORE | P | Sailing party reveals new landmass | 12 |
| MIL-1 | Cannot loot other camps | BUILT [MB] | CORE | P vs X,R | Loot prompt | n/a built |
| ECO-8 | Stronger trails = more influence | PARTIAL [V]. `influenceField.ts:82` pace bonus scales with wear, max 12% | CORE | Y | Trail worn paths faster | NOT IN QUEUE |
| SHP-4 | Bigger ships | BUILT [MB] (`navalClasses.ts`, `hullFleet.ts`) | CORE | P,R | n/a | n/a built |
| WLD-1 | Every map at least one mountain | BUILT [V] (`guaranteedMountain.ts`); side effect BUG-9 | CORE | n/a | Mountain on map | n/a built |
| WND-2 | Wonders more impressive, go-to, several at once | BUILT [MB] (63 defs, `wondersPanel.tsx`) | CORE | P,R | Wonders panel | n/a built |
| DIP-1 | Offer peace more broadly | BUILT [MB] (`peace.ts`) | CORE | P,R | Peace button | n/a built |
| ECO-9 | Farm fertility shown while placing; more varied field shapes | PARTIAL [MB]. Fertility built; free-form painted fields NOT BUILT (`plots.ts` rectangles) | CORE | P | Paint an L-shaped field | NOT IN QUEUE |

## 7. Nov 15 local asks (L15) and Nov 15 items

| ID | Ask | Status | Core? | Societies | Boris sees | Q# |
|---|---|---|---|---|---|---|
| L15-1 | Local session takes military, governance, rivals, building behaviour, trade/expedition UI, save round-trip, storage caps, tree LOD, longer seasons | BUILT [MB] (`armingCall.ts`, `governance.ts`, `ExpeditionPanel.tsx`, `calendarPacing.ts`) | CORE | P,R | n/a | n/a built |
| L15-2 | Parallel helpers, publish to 8086 after batches | n/a (process) | n/a | n/a | n/a | n/a |
| L15-3a | First-person mode | PARTIAL [V]. Walk and possess built (`firstPerson.ts`, `FirstPersonOverlay.tsx`); eye-level fixes f1-f7 NOT BUILT; reports/audience/scout/ride-along NOT BUILT | CORE | P | Walk at eye level without clipping | 14 |
| L15-3b | Future eras to colonising planets | NOT BUILT [V] (see AGE-5) | n/a | n/a | n/a | 15 |
| L15-3c | Much bigger maps | PARTIAL [MB]. Sizes to 4160 m built; larger NOT BUILT | CORE | n/a | Immense map | NOT IN QUEUE |
| L15-3d | Real Earth map | NOT BUILT [MB] | n/a | n/a | n/a | NOT IN QUEUE |
| L15-3e | Donut map (ring land, island resources inside) | NOT BUILT [MB] | n/a | n/a | n/a | NOT IN QUEUE |
| L15-3f | Flesh out Bronze-to-end ages | PARTIAL (see AGE-1 to AGE-4) | OPT-IN (Full) | Y | n/a | 4 |
| L15-3g | Loading screen; appropriate game name | BUILT / NOT BUILT (UI-6, NAME-1) | n/a | n/a | n/a | n/a |
| L15-4 | Low usage: leave very detailed handoff | n/a (process); handoff files exist | n/a | n/a | n/a | n/a |
| MC-1 | Save error "Save is damaged or incompatible" | UNVERIFIED [Source: MB; never reproduced, six validators relaxed] | CORE | P | Saves load | NOT IN QUEUE |
| MC-2 | Longer seasons | BUILT [MB] (`YEAR_LENGTH_PRESETS`) | CORE | n/a | Year length option | n/a built |
| MC-3 | Old (Oct) saves refused | PARTIAL [MB]. Refused with reason | CORE | n/a | Old-save note | NOT IN QUEUE |

## 8. Steam and release

| ID | Ask | Said in | Status | Core? | Societies | Boris sees | Q# |
|---|---|---|---|---|---|---|---|
| STM-1 | Steam desktop wrapper and publish plan; friend beta | STEAM-*.md | PARTIAL [V]. `desktop/` (electron-builder config, steam folder, product.json); docs `STEAM-PUBLISH-PLAN.md`, `STEAM-RELEASE-CHECKLIST.md`; never verified by build | n/a | n/a | Installable build | 16 |
| STM-2 | YouTube Short on five Claude Code game-dev plugins (Game Studios 49-agent pack, Unreal plugin, Blender MCP, Audio2Face, ACE-Step) | D5b | UNVERIFIED [Source: Boris's pasted transcript]; plugin existence and features not verified by me. Orchestrator dismissed it too fast; reassess | n/a | n/a | A short | NOT IN QUEUE |

## 9. Carried from MB (older Boris asks not re-checked today; status per MB at `eadaf4c`, stale-possible)

Per-row source detail is in `MB`. Rows kept short; Core?: CORE unless noted. Societies: P unless noted.

| ID | Ask | Said in | Status [MB] | Q# |
|---|---|---|---|---|
| ECO-10 | Bread/water/cereal chain, mill speeds, grind/bake buttons | MC, RA | BUILT | n/a built |
| ECO-11 | Chaff/straw outlets | RA, MC | PARTIAL | NOT IN QUEUE |
| ECO-12 | Starvation guard, honest workload meter | MC | BUILT (original starvation never reproduced; BT6 reported stuck pop 20 in Auto, later BT12 reached Y5 pop 35) | n/a built |
| ECO-13 | Per-item volume/weight storage; seeds off HUD | RA, FGB | PARTIAL | NOT IN QUEUE |
| ECO-14 | Work-tool wear and repair UI | S30, FAB | PARTIAL (wear UI built, repair-in-place absent) | NOT IN QUEUE |
| ECO-15 | Farm labour calibration; rotation, manure, pests, plough | FGB | PARTIAL; `farmDepth.ts` built, OPT-IN (Full) (farmDepth) [V flag] | 2 |
| ECO-16 | Draft traction, heavy plough | FGB | PARTIAL | NOT IN QUEUE |
| ECO-17 | Containers/jars with identity | L15, FGB | PARTIAL | NOT IN QUEUE |
| ECO-18 | Coins, olive oil and wine, vineyard, press | MC | BUILT | n/a built |
| ECO-19 | Food preservation, dairy, kefir | RA, FGB | PARTIAL (kefir NOT BUILT) | NOT IN QUEUE |
| ECO-20 | Dyes, glass | FGB | PARTIAL now: ladder C dyes and ladder D glass exist [V], OPT-IN (Full) | 4 |
| ECO-21 | Cash crops, unique goods per village | ADD parked | NOT BUILT | NOT IN QUEUE |
| ECO-22 | Metallurgy copper/tin/bronze/iron/steel | FGB, CLQ | BUILT | n/a built |
| ECO-23 | Mud-brick chain | FGB | NOT BUILT | NOT IN QUEUE |
| ECO-24 | Clothing, wool, hides | RA, MC | BUILT | n/a built |
| WLD-2 | Eight map presets; geography families (36 GEO) | RA, FGB | PARTIAL | NOT IN QUEUE |
| WLD-3 | Eight ecological regions per map | FGB | PARTIAL | NOT IN QUEUE |
| WLD-4 | Forest succession and fire spread | FGB | PARTIAL; fire spread now in `forces/fire*.ts` [V], OPT-IN (Full) | 2 |
| WLD-5 | Floods, drought, wildfire, storms with warning | FGB | PARTIAL; sea storms built, wildfire in forces [V] | NOT IN QUEUE |
| WLD-6 | Wonder ruins; ruin exploration | ADD, FGB | PARTIAL; `neighbours/ruinExplore.ts` [V], OPT-IN (Full) | 2 |
| WLD-7 | Independent woodland residents | FGB | BUILT now `neighbours/woodland.ts` [V], OPT-IN (Full) | 2 |
| WLD-8 | Horizon beyond map edge | AP | BUILT (`horizonRing.ts`) | n/a built |
| ANI-4 | Domestication, pens, species, pack animals | RA | BUILT | n/a built |
| ANI-5 | Riding, chariots | FGB | PARTIAL; `siege/riding.ts` [V] OPT-IN (Full); chariots absent | 2 |
| ANI-6 | Nomadic camps / pastoral start | FGB | PARTIAL | NOT IN QUEUE |
| BLD-8 | Building fire, repair | FGB | PARTIAL now (see AI-4) | NOT IN QUEUE |
| BLD-9 | Construction stages | AP | UNVERIFIED [Source: MB] | NOT IN QUEUE |
| BLD-10 | Move town hall | FGB | PARTIAL | NOT IN QUEUE |
| BLD-11 | Rival city planning | FGB | NOT BUILT | NOT IN QUEUE |
| BLD-12 | Era look fixed at build time vs wealth tiers | FGB | UNVERIFIED [Source: MB] | NOT IN QUEUE |
| PPL-5 | Injury, healers | FGB | BUILT now `injuries` flag [V], OPT-IN (Full) | 2 |
| PPL-6 | Morale; funerals, festivals, heirlooms | FGB, AP | NOT BUILT | NOT IN QUEUE |
| PPL-7 | Skills, apprenticeship | FSA | PARTIAL; `skillsVersion` on by default [V] CORE | n/a built |
| PPL-8 | Refugees, willing migrants | MC | BUILT | n/a built |
| PPL-9 | Village rhythm, footsteps, weather reactions | AP | NOT BUILT / UNVERIFIED | NOT IN QUEUE |
| SHP-5 | Trade UI: coins, expedition panel, encounter dialog | L15, MC | BUILT | n/a built |
| SHP-6 | Caravans, market consolidation, labour agreements | FGB | PARTIAL / NOT BUILT | NOT IN QUEUE |
| SHP-7 | Neighbour requests with real goods | FGB | BUILT now `neighbours/requests.ts` [V], OPT-IN (Full) | 2 |
| SHP-8 | Alliances, tribute, puppets, marriage | RA | BUILT | n/a built |
| SHP-9 | See rivals approach; rival succession notice | AP | UNVERIFIED [Source: MB] | NOT IN QUEUE |
| MIL-2 | Call to arms, squads, walls, commanders, focus modes | MC | BUILT | n/a built |
| MIL-3 | Governors, 11 government types | MC | BUILT | n/a built |
| MIL-4 | Conquest, surrender, puppet; hall occupation | MC | PARTIAL (hall hp unchanged unproven) | 11 |
| MIL-5 | Raider minimum 3, finite camps | MC | BUILT | n/a built |
| MIL-6 | Siege engines with ammo/crew; hide armour | FGB | PARTIAL; `siege/devices.ts` [V] OPT-IN (Full) | 2 |
| MIL-7 | Victory paths with continuation | FGB | BUILT now `victory.ts` [V] OPT-IN (Full); see BUG-1 | 2 |
| RUL-1 | Rulers, dynasties, succession, marriage, unrest | CRI | BUILT; `rulersVersion` default 2 [V] CORE | n/a built |
| RUL-2 | Council/dossier/kin tree | CRI | BUILT | n/a built |
| UI-8 | Every panel since 11-15 opens, scrolls, closes, no error | FAB 1.5 | UNVERIFIED [Source: BT1-BT12 partly; BUG-1 shows one still broken] | 13 |
| UI-9 | Update-ready button; Esc backs out; undo; stuck jobs | MC, AP | BUILT | n/a built |
| PRF-2 | Save hitch; per-frame passes | FAB, PERF | BUILT source; frame effect UNVERIFIED | NOT IN QUEUE |
| PRF-3 | Test baseline | FAB 0.5 | PARTIAL (33/878 files run, per MB) | NOT IN QUEUE |
| PRF-4 | Sim in Web Worker | CP | PARTIAL, off by default; FAB parked | NOT IN QUEUE |
| TUT-1 | Tutorial beyond current | FAB | NOT BUILT (parked) | NOT IN QUEUE |
| AUD-2 | Event stings; ambient; footsteps/work sounds | AP | PARTIAL / NOT BUILT | NOT IN QUEUE |
| VIS-3 | Seasonal ground/crop colour; natural terrain per biome | AP, FGB | UNVERIFIED / BUILT | NOT IN QUEUE |

Parity note (Q13): rows marked "P only" or "UNVERIFIED" under Societies need the parity sweep: forces, fire, injuries, siege, sectional ships and ladder F do not show proof of rival, civ, settlement or raider use in the files I read.

## 10. Rows to merge from Project requirements-ledger.md (orchestrator will merge)

PLACEHOLDER. Could not read (Project-only): `requirements-ledger.md` (Nov 14: bugs B1-B35, new N1-N6, UI U1-U15, gameplay G1-G22, visuals V1-V4), `requests-2026-11-14-*`, `requests-2026-11-15-early/morning`, and the queue `claude/PLAN-fable-2026-12-05.md` itself (queue numbers come from the caller's list). Note ID clash: those files use B1-B35, N1-N6, U1-U15, G1-G22, V1-V4; this ledger uses area prefixes, so BUG-1..9 (today's D5b B1-B9) must not be confused with ledger B1-B35. Expect many duplicates with section 9 (MB carried most of the Nov 14 asks from the checklist).

## 11. Counts by status

Counted from the status column of sections 1 to 9 (counting the first status word of each row; rows with two statuses count as the first).

| Status | Rows |
|---|---|
| BUILT | 56 |
| PARTIAL | 69 |
| NOT BUILT | 19 |
| UNVERIFIED | 15 |
| Process / n/a / superseded | 9 |
| Total rows | 168 |

Rows marked NOT IN QUEUE: 68. Rows whose status I checked in src today [V]: about 60; the rest are [MB] carry-overs. Section 10 rows (Project ledger) not counted.

## 12. NOT IN QUEUE, ranked by player impact

1. BUG-1, BUG-2, BUG-3: Legacy Close dead, Test lab near-crash, hopping walk. Seen immediately, cheap; BUG-1 root cause is a one-line fix in `VictoryCard.tsx`.
2. REN-1 render distance (floating terrain, pop-in) and BUG-4 camera elevation: every second of play.
3. BUG-7 earth foundation and oversized doorway, BUG-5 tree sway, VIS-1 era palette and pigments-as-prestige: every first minute looks wrong.
4. AI-1 and AI-2 palisade ring and full-size farms: Auto work visibly dumb; AI-3 "real intelligence" answer owed.
5. AI-4 buildings visibly burn progressively (only flame and smoke today).
6. QST-1 varied non-monster quests (only four quest kinds today), plus AUD-1 generated music and ACH-1 achievements panel.
7. BUG-6 political regions not drawn; BUG-8 Test lab age grants no content; BUG-9 mountain start bias.
8. UI-2 HUD cohesion audit.
9. PPL-2/3/4, SHP-3 bridges and ferries in a live browser, ECO-9 painted fields, BLD-6 per-building storage, BLD-4 size tiers, CAM-1 and PRF-1 smoothness.
10. NAME-1 game name, STM-2 YouTube Short reassessment, L15-3c/d/e bigger/Earth/donut maps, MC-1 save-error repro, MC-3 old saves.
11. Lower: everything marked NOT IN QUEUE in section 9 (farm depth outputs, disasters, mud-brick, morale/funerals, rival city planning, caravans/labour, chariots, kefir, cash crops, Web Worker, tutorial beyond, audio footsteps).
