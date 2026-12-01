# DESIGN: languages, civs that rise and fall, settlement strain, and reasons to found settlements

Author: Claude design pass, 2026-11-30. Read-only on code, against `origin/main` at `819c976`. No code changed, no tests or typecheck run. Answers requests 17, 19, 20, 21 in `claude/requests-2026-11-30-evening.md` plus Boris's 20:25 addition (expansion must follow historical reasons).

Marking: a claim about the code names a file. Anything I could not check is marked [UNVERIFIED]. Every number is a starting value to tune and is [UNVERIFIED tuning] unless it is quoted from a file. History claims carry a source id from section 15, or [UNVERIFIED] where I rely on general knowledge.

## BLUF

1. **One backbone, three systems.** Section 2 is a table of nine historical motives for founding settlements (metals, ports of call, land hunger, exile, famine, defence, prestige, sacred sites, labour). The same table drives why the player founds a hall, why a rival or a newcomer does, and why a daughter hall leaves. Nothing gets an arbitrary bonus; every benefit is a motive that is true on the map at that moment.
2. **Languages are a dialect continuum, built from parts.** A language is a small genome (sound stock plus 16 switchable rules) sampled from seeded fields over the map, so neighbours share most rules and far peoples share few. Peoples from beyond the map use a stock that does not exist on the map. Words are generated on demand, cognates look related, and there is no per-tick cost at all.
3. **Contact is hard only where it should be.** The nearest neighbours start at trade-talk or better by rule. Distant and outland peoples start at gestures: gifts and point-barter only, no treaties. Understanding grows from physical events (meetings, trades, guests, foreign-born residents) and from an interpreter standing in the meeting.
4. **Leader screens speak in the language**, with a subtitle whose words fill in as the player learns. Every locked choice states its cause ("You lack the words for a pact: need Conversant").
5. **Civs get a visible life cycle.** A society's vigour is computed from things the sim already measures. Decline shows its causes and plays out through systems that exist (breakaways, refugees, willing migrants, ruins). A fallen society's slot is taken by a **new** people from beyond the edge, announced by rumour first, with its own language, instead of the same tribe re-landing as it does today (`sim.ts` `tickSea`).
6. **Settlement strain is one number per hall, Allegiance, with a ledger of named terms.** It reuses the warned stages in `breakaways.ts` (loyal, restive, autonomous, breakaway). Today that system runs for rivals only: `reviewSociety` returns for team 0 and `foundSocietyFromBreakaway` refuses team 0. The player has a hard five-hall cap instead (`sim.ts:1250`). This design replaces the hard cap with strain in new games.
7. **How a hall is set up is a charter chosen at founding**: Colony, Chartered town, Outpost or Daughter city. Each trades control against strain. A daughter that leaves on good terms is a friendly trading society that shares your language, so release is a real strategy and not only a loss.
8. **Founding becomes a choice the player can read.** A founding card at placement lists the motives that apply at that spot with numbers, and the projected Allegiance with its three biggest terms.
9. **Save rules hold.** Three optional state fields (`languages?`, `civs?`, `settlements?`), three new-game world options, sanitizers through `extensions.ts`. `SAVE_VERSION` stays 17. Absent field means the feature is off and today's behaviour is byte-for-byte.
10. **Ten work packages**, a small seams package first. No two packages own the same file. Six decisions for Boris in section 12, each with a default so work can start.

---

## 1. What exists today (verified in src)

| Area | What is there | File |
|---|---|---|
| Naming | Seven sound inventories (river, upland, coast, steppe, forest, desert, island); one per society; names are a pure function of seed, team, person id | `cultureNaming.ts` |
| Speech | English lines keyed by society kind and culture style; one stable variant per speaker; ruler manner from traits | `vocab.ts`, `diplomaticVoice.ts` |
| Leader talk | `leaderDialogue` is an ephemeral view with topics welcome, needs, trade, relations, treaties; opening it never changes the world | `leaderDialogue.ts`, `ui/LeaderConversation.tsx`, `ui/hearth/FirstContact.tsx` |
| Dated knowledge | The player sees dated reports of a neighbour's stance, never its live mood | `diplomaticKnowledge.ts` |
| Civ generation | `generateCiv` with preset, remix, free and generated modes: ecology, materials, polity, ruler, faith | `civGenerator.ts` |
| Rival strength | Five seeded abilities per rival as multipliers on existing rules | `rivalCompetence.ts` |
| Society count | 2 to 4 rivals by habitable area; team 3 is raiders; breakaways may raise the total to 8 | `factions.ts`, `societyBreakaway.ts` (`maxSocieties:8`) |
| Fall | A rival with no living people is marked `alive=false`, `fallenT` set | `sim.ts` `rivalTick` |
| Return | After 1800 s the **same** tribe slot is re-landed by sea with its old name; annexed slots are never re-landed. Uses `Math.random` | `sim.ts` `tickSea`, `landSeaTribe` |
| Breakaways | Pressure from distance, unrest, self-sufficiency, grievance, age, held by legitimacy; one warned stage per review; choices concede, tribute, coerce, recognise, wait | `breakaways.ts` |
| Breakaway runtime | Runs inside `reviewSociety`, which returns for team 0 and team 3. A recognised daughter becomes a society; refused when `rec.team===0`, when the parent has one hall, or when any paid work or custody would be split | `societyRuntime.ts`, `societyBreakaway.ts` |
| Expansion drivers | Push, pull, enable, brake with stated reasons (crowding, hunger, climate, cadets, open land, rich or weak neighbour, trade) for rivals | `expansionDrivers.ts` |
| Player halls | First hall free; later halls 40, 60, 80, 100 logs; 75 m spacing; **hard cap of five** ("Five settlements need regional administration before further expansion"); cornerstone outposts 64 m apart | `constants.ts`, `sim.ts:1244-1262`, `townCapacity.ts` |
| Population cap | One number per society: the sum of `pop` over finished buildings. A hall adds 8. No per-hall cap | `sim.ts` `popCap` |
| Stores | Resources are totals on the society (`Tribe.food`, `wood`, ...), not per hall | `types.ts` `Tribe` |
| Territory | Hall core radius 34 m, scaled 1.45, plus 36 m fade; influence by walking cost; fixed trail pace bonus .12 | `territory.ts`, `influenceField.ts` |
| Governors | 0 to 6 by government; quality from `leading` mastery; small work, legitimacy and tax terms | `governance.ts` |
| Unrest | Six warned stages with a named counter for each | `unrest.ts` |
| Dynasty | Houses, heirs, succession, marriage | `dynasty.ts`, `succession.ts` |
| Alliances | Rival-to-rival pacts from mutual trust and a shared enemy | `alliances.ts` |
| People moving | Hunger refugees and willing migrants: real people who change society, nothing spawned | `refugees.ts`, `willingMigrants.ts` |
| P0 seams | Tick, knowledge-topic, knowledge-action, production-practice and sanitizer hooks; `runExtensionTicks` called from `sim.ts:6122`; `runStateSanitizers` from `persistence.ts:884` | `extensions.ts` |
| Realm seam | `state.realm` with regions, steward policies, standing orders, reports with options, ledger villages, routes; schema and sanitizer only so far | `realm/schema.ts`, `realm/index.ts` |

What the game gives the player for a second hall today: 8 people of housing, a store point nearer to distant work (halls, warehouses and barracks are stores, `sim.ts:1547`), and a wider claim. That is the whole list I could find. Boris's read that the game does not reward new settlements is correct.

Not on main yet: located lodes for tin, salt, silver-lead, pitch, sulphur (`DESIGN-discovery-and-empire-abstraction.md` section 1.2, packages P3 and P4; there is no `src/game/ladder` folder).

---

## 2. Historical backbone: why peoples founded settlements

### 2.1 What the record says

Sources are Encyclopaedia Britannica, museum and university-hosted publications and one peer-reviewed article (section 15). No Wikipedia. Where I could not confirm a commonly repeated point from such a source, it is marked [UNVERIFIED] and treated as inspiration only.

| People | Main recorded motives | Source |
|---|---|---|
| Phoenicians | A narrow coastal strip with little farmland made sea trade the natural course; trading posts round the whole Mediterranean by the late eighth century BCE; voyages past Gibraltar in search of tin | [S1] |
| Phoenicians, further detail | Silver from Spain, copper and timber from Cyprus, goods for Assyrian tribute; day sailing in sight of the coast, hence regular way-stations; sites picked for safe shallow harbours and fresh water | [W], a non-academic encyclopedia: [UNVERIFIED] against a scholarly source |
| "A day's sail apart" as a stated spacing | Not found in any source opened | [UNVERIFIED] |
| Carthage | Became leader of the western Phoenicians when Tyre withdrew; in the fifth century BCE built its own empire of older Phoenician settlements plus new ones it founded itself | [S2]; its specific motives [UNVERIFIED] |
| Greeks: Cyrene | Severe overpopulation on the small island of Thera led to the founding of Cyrene about 630 BCE, on a well-watered site within easy reach of the sea, under a named founder, Battus | [S3] |
| Greeks: other motives | Drought on Thera and the oracle's instruction (Herodotus 4.150 to 158); a defeated or excluded group sent out to end strife (the founders of Taras); trade posts; colonies normally independent of the mother city; Delphi as sanction | [UNVERIFIED]: standard account, not confirmed from a source I could open |
| Romans | Colonies kept a conquered people in check and repelled raids, as garrisons in conquered towns; they increased Rome's strength by growing its population; they sometimes removed turbulent or discontented people; the Gracchan colonies were to provide for poorer citizens; later colonies settled veteran soldiers. Cicero calls the old Italian colonies "propugnacula imperii" (De Lege Agraria 2.27) | [S4] |
| Roman colonies and roads | Not in the source | [UNVERIFIED] |
| Norse | Barrett reviews and dismisses single causes (technical, environmental, demographic, economic, political, ideological) and argues for a surplus of young men seeking treasure to afford marriage and a household of their own | [S5] |
| Norse, general | A mix of causes from overpopulation at home to the helplessness of victims abroad; a seemingly inexhaustible surplus of manpower; peaceful settlement of Iceland, the Faroes and Orkney by Norwegians | [S6] |
| Iceland | Landnamabok records more than 400 settlers sailing with their families to stake claims to land; settlement period about 870 to 930 | [S7] |
| Iceland: flight from Harald Fairhair | Medieval tradition, not in the sources opened | [UNVERIFIED] |
| Polynesians | Settlement was deliberate. Suggested motives: trade, and junior kin lines seeking to become senior on a new island; discovery, prestige, curiosity. Overcrowding, exile and war belong to late prehistory, not to the early voyages | [S8] |
| Genoa | Self-governing commercial colonies across the Mediterranean, from single buildings to walled suburbs to whole islands; many won through taking part in the Crusades, others by campaign or diplomacy; the 1261 treaty with Byzantium opened the Black Sea; Kaffa ruled a stretch of the Crimean coast; goods were eastern spices, dyes and medicines against western cloth and metals; the distant colonies drifted to near independence before they were lost | [S9] |
| Venice | Same pattern assumed; not separately checked | [UNVERIFIED] |
| Later European powers | Bullion to pay for wars and empire; the doctrine that precious metals are true wealth; joint-stock trading companies; profits of the eastern trade; overseas posts abandoned when they cost more than they earned | [S10] |
| Later European powers: trading posts versus settlement, plantation labour, religious emigrants, missions | Not in the page opened | [UNVERIFIED] |

Three patterns matter for design. First, there are two kinds of foundation in almost every case: a **post** (small, on a route, about trade) and a **settlement** (families, land, about living there). Second, daughters were **often self-governing or drifted to independence** and were still useful to the mother city (Genoa's colonies [S9]). Third, the people who leave are usually **a named group with a reason**: the landless, the discontented, junior kin, discharged soldiers ([S3], [S4], [S8]).

Scope note: history is used here only as a source of motives for expansion and conflict as game mechanics.

### 2.2 Motive table (the backbone)

Each motive is a pure function of live state, 0 to 1, with a cause line. A motive is "live" above .4. It is used three ways: on the player's founding card, in rival and newcomer decisions, and in a daughter hall's reasons to leave.

| # | Motive | History | In-game trigger (read from) | What the player sees | Benefit | Risk |
|---|---|---|---|---|---|---|
| M1 | **Metal and located goods** | Phoenician voyages for tin [S1]; bullion as a driver of later empires [S10] | A known lode or located resource lies beyond practical carrying distance of any store (carry metres from `haulage.ts`, lodes from ladder packages P3, P4; until those land: copper, iron, stone, clay nodes) | Site preview: "Copper here is 410 m from your nearest store: about 3 loads a day. A hall here: about 14." | Shorter carries, a claim over the lode | A rich, self-sufficient hall far away is the classic breakaway (5.2 terms distance, self-sufficiency) |
| M2 | **Port of call and chokepoint** | Phoenician trading posts round the sea [S1]; Genoese commercial colonies along the Levant and Black Sea routes [S9]; way-stations for day sailing [UNVERIFIED] | A trade or water route in use has a gap longer than one leg (`waystations.ts`, `caravanRoutes.ts`, `waterRoutes.ts`); or a strait, river mouth or pass on a known route | Route line on the map shows a red gap: "No shelter for 600 m: caravans turn back here." | Routes reach further; foreign traders call; toll in real goods where a pact allows | Posts are small and easy to raid; a post grown rich by trade is courted by the partner (5.2 foreign courting) |
| M3 | **Land hunger** | Thera too crowded, hence Cyrene [S3]; Gracchan colonies for poorer citizens [S4]; Icelandic settlers staking land claims [S7] | Residents of a hall against its hearth capacity (6.3); fields farther than a set walk; `expansionDrivers` crowding | Hall panel: "Crowded: 27 of 24. Three households ask leave to found a hearth." | Growth resumes; the mother hall's crowding term clears | Refusing raises unrest at home; a daughter founded from the landless has little kin tie |
| M4 | **Exile and faction defeat** | Roman colonies used to remove turbulent or discontented people [S4]; Greek factions sent out, Icelandic flight from a king [UNVERIFIED] | Unrest stage agitation or worse (`unrest.ts`), a lost succession claim (`succession.ts`), or a dismissed governor | Decision report: "The losing house offers to leave and found a hearth beyond the river." | Unrest at home drops at once; no purge | The new hall starts with a grievance term and a leader with a claim |
| M5 | **Famine and bad seasons** | Phoenician homeland with too little farmland [S1]; Thera drought in Herodotus [UNVERIFIED] | Food reserve below floor for consecutive seasons; `yearClimate.ts` stress; `expansionDrivers` hunger and climate | "Two failed harvests. A party is ready to seek better ground." Site preview shows a different ecological province as a hedge | Halls in different provinces do not fail together | The party leaves hungry; the daughter is weak and may be absorbed by a neighbour |
| M6 | **Defence and buffers** | Roman colonies as garrisons and "bulwarks of empire"; veteran colonies [S4] | A hostile or tense neighbour within reach and no fortified hall between (`frontiers.ts`, `defenseNeighbors.ts`); or demobilised fighters with no land (`demobilization.ts`) | "The Krau can reach your fields unopposed. A veterans' hall at the ford would stand in the way." | Raids hit the buffer first; veterans are a standing reserve; the garrison term holds the hall | Armed, organised, far from home: if it turns, coercion is costly |
| M7 | **Prestige, kin and dynastic ambition** | Junior lines seeking seniority on a new island [S8]; young men seeking wealth to marry [S5]; Genoese islands held as family principalities [S9] | Unseated adult kin of the ruling house (`expansionDrivers` cadets); ruler ambition (`rulerGenome.ts`); age and fame thresholds (`fame.ts`, `civicPrestige.ts`) | "Tamish, second son, has no seat. Give him a hearth to rule?" | Kin seat holds the hall; fewer succession disputes; thriving daughters add prestige to the mother city | A cadet line is a rival claim one generation later |
| M8 | **Sacred site or mission** (minor; religion work is parked by request 15) | Oracle in the Cyrene story, later missions [UNVERIFIED] | A grove, cairn, wonder site or ruin outside the claim (`wonderSites.ts`, `ruinsWorld.ts`) | "The old stones on the headland draw visitors. A keeper's hearth would hold the site." | Prestige, visitors | Little economic base; needs supply |
| M9 | **Labour** | Surplus manpower sent abroad [S6]; Roman colonies as a way to grow the citizen body [S4]; forced labour as a war aim [UNVERIFIED] | Work demand far above hands (`villageWorkload.ts`); captives held (`captivity.ts`); the `forcedLabor` peace term | Shown as a reason rivals raid and as a term in peace offers; for the player, as a labour shortage line with the existing lawful routes (migrants, captives' integration, labour agreements SHP-12 when built) | More hands | Forced residents count against Allegiance (5.2 strangers and grievance) and raise unrest |

Rule for all content work in this document: **no benefit without a live motive, no penalty without a named term.**

---

## 3. Languages

### 3.1 Principles

1. A language belongs to a society and has a home point on the map.
2. Difference is geographic by construction, so "farther means more different" is a property of the generator, not a tuned table.
3. Understanding changes only through physical events. No timer, no research.
4. Everything is a pure function of seed and small saved records. No per-tick work.
5. The player can always see what they understand, why, and what would raise it.

### 3.2 The genome

New folder `src/game/languages/`.

```ts
type LangId=number;
type LangGenome={v:1;id:LangId;
  stock:number;            // sound stock: 0..6 are the seven inventories in cultureNaming.ts; 7..9 are outland stocks used only by peoples from beyond the map
  feats:number[];          // 16 rule slots, each value 0..3
  home:{x:number;z:number};// where it was sampled; outland languages store a point beyond the map edge
  parent?:LangId; splitAt?:number;   // daughter of a breakaway or successor state
  name:string};            // "Upland speech of the Krau", built from the society name
type LanguagesState={version:1;
  byTeam:Record<string,LangId>;            // society -> language
  langs:LangGenome[];                      // cap 24
  known:Record<string,number>;             // player familiarity per LangId, 0..1
  speakers:{unitId:number;lang:LangId;skill:number}[];   // interpreters, cap 64
  log:{at:number;lang:LangId;cause:string;gain:number}[]; // last 32, for the "why" line
  nextId:number};
```

The 16 rule slots are the modular part. Each is a small pure transform with up to four variants:

| Slots | Kind | Examples of variants |
|---|---|---|
| 1 to 8 | Sound shifts applied to every root in order | first stop kept, breathed (k to kh), softened (k to h), dropped; last vowel kept, dropped, turned to e; s kept, to sh, to h; r and l kept or merged; voicing between vowels; vowel raising; cluster trimming; nasal ending |
| 9, 10 | Shape | long vowels; doubled first syllable for plurals, suffix, or prefix |
| 11 | Word order | subject-verb-object, subject-object-verb, verb first |
| 12 | Titles | before or after the name |
| 13 to 16 | Word replacement | each bucket covers a quarter of the concept list; a different value means those concepts use an unrelated root |

**Sampling.** Stock comes from a very wide seeded noise field, so a map holds two or three stocks in broad bands. Each rule slot comes from its own medium-width seeded field, quantised to 0..3, read at the society's home point. Nearby homes read mostly the same values.

**Distance.** `distance(a,b) = clamp01(0.35*(a.stock!==b.stock) + 0.65*differingSlots/16)`. Symmetric, cheap, and explainable ("different sound stock; 9 of 16 habits differ").

**Neighbour rule.** At world creation, if the nearest rival to the player is farther than .25, the field offset is re-rolled (bounded tries, seeded) until it is not. Request 17 says near contact should not be the hard part; this makes it a guarantee.

**Peoples from beyond the map** (section 4.4) get an outland stock and slots hashed from their arrival id, with a home point beyond the edge. Their distance to any map language is at least .8 by construction.

**Daughters.** A breakaway or successor copies its parent's genome. Drift is lazy: the number of flipped slots is `floor((now - splitAt) / driftSpan)`, capped at 4, with the slot and value chosen by hash of (seed, id, index). Nothing ticks; the genome is recomputed when read. Drift halves while a road or water link to the parent exists (read from `realm.routes`).

**Existing societies keep their names.** `cultureNaming.ts` is not touched. Stocks 0 to 6 are its seven inventories, and the team-to-inventory mapping stays `cultureIndex`. Only societies created after the feature is on (arrivals, successors) take names from the language module.

### 3.3 Words

A fixed list of about 120 concepts covers what leader lines actually say: goods, numbers, kin, people and place words, peace, war, give, take, want, greetings. `root(stock, concept)` is two or three syllables decoded from the stock's inventory by hash. `word(lang, concept)` applies replacement (slots 13 to 16) and then the eight shifts. A word outside the list is generated from a hash of its spelling, so every line renders.

Cognates fall out for free and are the fun part: the same concept might be `kanu` at home, `khanu` next door and `hano` two valleys on, and something unrelated across the sea. The glossary shows these side by side.

### 3.4 Understanding

```
base       = clamp01(1 - 1.25 * distance(own, theirs))
related    = max over languages L the player knows of  known[L] * (1 - distance(L, theirs))
understood = 1 - (1 - base) * (1 - known[theirs]) * (1 - 0.5*related)
with an interpreter in the meeting: understood = max(understood, interpreterSkill)
```

| Tier | Understood | What works | Typical start |
|---|---|---|---|
| Gestures | below .2 | greeting, gifts, point-barter of goods physically shown (existing contact trade, terms shown as 20% worse); no dated relations report; no treaties | outland peoples, far side of a large map |
| Trade-talk | .2 to .5 | needs and trade topics; ceasefire and white peace | far neighbours |
| Conversant | .5 to .8 | every topic; pacts and tribute terms; paid lessons at reduced pace | nearest neighbours |
| Fluent | .8 and up | marriage ties, method records readable, full trade intelligence | daughters, long partners |

Nothing hidden happens at low understanding. There are no secret misreadings; the cost is that choices are locked and terms are plainly worse.

**How familiarity rises** (each gain is logged with its cause; all gains shrink as familiarity nears 1):

| Event | Call site that already exists | Gain |
|---|---|---|
| A contact action carried out with a member of that society | `performContactAction` in `encounters.ts` | small, once per meeting |
| A completed exchange | `barter.ts`, `visitors.ts` | small |
| A trader or envoy of theirs hosted through a visit | `visitors.ts` | medium |
| A paid lesson delivered | `tradedTeaching.ts` | medium |
| A foreign-born adult living in the realm (migrant, refugee taken in, integrated captive, spouse) | `willingMigrants.ts`, `refugees.ts`, `captivity.ts`, `ties.ts` | medium once, and the person is recorded as a speaker |
| A guest sent to live at their hall and returned | the learning expedition of methods package P2 when present; otherwise a simple envoy stay | large, and the person returns as an interpreter |
| A method record of theirs studied | `methodRecords.ts` | small |

Opening the conversation view gives nothing, in keeping with `leaderDialogue.ts` ("never changes the world").

**Interpreters.** An interpreter is a living person of the player's society listed in `speakers` who stands within talking range of the meeting (`CONTACT_RULES.talkMeters`). Native speakers start at skill .9; trained guests at .7. Losing them loses the bridge. Two extra routes make this a small game of its own:

- **Chain.** A partner society that understands both sides can interpret for a price in real goods. Understanding is the product of the two links, so a middle people on the continuum is worth befriending.
- **Take one along.** Trade and exploration parties show "No one in this party speaks to the Hesh" before they leave.

Rivals use the same distance for rival-to-rival dealings as one multiplier on existing trust gain; they do not track familiarity. That keeps cost at zero and still makes neighbours ally more readily than strangers.

### 3.5 What is cut for languages

Writing systems and scripts; loanwords; grammar beyond word order and plural marking; player language choice; language death as a mechanic; any spoken audio.

---

## 4. Civs rise and fall; peoples from beyond the map

### 4.1 Life cycle

New folder `src/game/civs/`. One record per society.

```ts
type CivPhase='arriving'|'rising'|'settled'|'declining'|'collapsed';
type CivRecord={team:number;phase:CivPhase;vigour:number;trend:number;
  causes:string[];             // top three, each a measured term
  since:number;origin:'native'|'breakaway'|'successor'|'outland';arrivalId?:number;
  motive?:MotiveId};           // why this people came or split (section 2.2)
type CivsState={version:1;records:CivRecord[];
  rumours:{id:number;at:number;side:'n'|'e'|'s'|'w';kind:ArrivalKind;lands:number;heardFrom?:number}[];
  arrivals:number;nextId:number};
```

`vigour` is a 0 to 1 blend of measures the society review already takes (`measureNeeds` in `societyRuntime.ts`): food seconds, people against housing, unrest, war weariness, legitimacy, halls lost. It adds nothing new to simulate. Phase moves one step per review with hysteresis, the same pattern as `stageStep`.

| Phase | What changes, through systems that exist |
|---|---|
| rising | expansion drive from `expansionDrivers` is used as is |
| settled | nothing |
| declining | its own daughter halls drift faster (allegiance terms, section 5); refugees and willing migrants leave for neighbours; tribute lapses (`tributeLapse.ts`); it accepts harder peace terms |
| collapsed | the existing `alive=false` path; halls with people left become successor societies (4.3); empty halls become ruins (`ruinsWorld.ts`) |

The player sees a coarse label and the causes on the council sheet ("The Krau are declining: two lost harvests, a war they are tired of"), only for societies they have dated reports on. This follows the rule in `rivalCompetence.ts` that the player sees a tier, never the raw numbers.

### 4.2 Why a civ falls

No scripted doom. Decline is what the existing numbers already say, made visible. The design adds one feedback so falls actually happen: a declining society's review weights `recover` lower when its legitimacy is low, so a badly ruled people fails to pull out. [UNVERIFIED tuning: needs a soak test to show at least one rise and one fall in a long game without the world emptying.]

### 4.3 Successor states and scatter

When a society with two or more halls collapses, each hall that still has at least four residents becomes its own small society through the same executor as a recognised breakaway (`foundSocietyFromBreakaway`), up to the society cap. Each takes a daughter language. People without a hall scatter as real people into things that exist or are planned: refugees to neighbours (`refugees.ts`), raiders (`raiderSettlement.ts`), and later the woodland residents of WLD-17 and the nomadic camps of ANI-09. Nothing is spawned or deleted.

### 4.4 Arrivals from beyond the edge

Today a dead slot re-lands the same tribe by sea. Under `state.civs` that branch is replaced.

**When.** Checked once per season. An arrival is scheduled when a society slot is free (a dead society past its grace window, or fewer than the cap), there is open land that passes the real hall placement test (`townCapacity.ts` territory sites), and a seeded roll on (seed, arrival count, season) passes. The roll weight rises with open land, so **empty country draws newcomers**. This is the strongest honest pressure on the player to settle land they want.

**Who.** A new `CivSeed` from `generateCiv` in free or generated mode, a new name, an outland language, a competence profile, and a motive from section 2.2 that sets their behaviour:

| Arrival kind | Motive | Behaviour | Player options |
|---|---|---|---|
| Land seekers | M3, M5 | Families; ask for or take open land; peaceful if received | grant land (they become a neighbour with early trust), host them (they join as residents and speakers), refuse (they settle elsewhere or turn hostile if starving) |
| Traders' post | M1, M2 | Small post at a harbour or on a route; wants a specific good | grant a quarter beside your hall (trade and a language source, a foreign courting term on that hall), tax it, refuse |
| Exiles | M4 | A defeated house with a claim against a known rival | shelter them (the rival resents it; you gain an interpreter and a casus belli), send them on |
| Raiders by sea | M7 (wealth for young men) | Hits the richest undefended coast, then may settle | fight, pay off, hire |
| Veterans' colony | M6 | A neighbour plants a fortified hall on a contested frontier | dispute the claim through existing frontier messages |

**How.** By sea using the existing landing code, or on foot from the map edge on a pangaea map [UNVERIFIED: how raiders and visitors enter today and whether that path can carry a founding party]. People arrive as real units with real carried stores, as the current landing does.

**Warning stage.** No arrival is a surprise. One season before landing a rumour is written: from a trader of a known society if the player has one in contact ("Traders say a people in long boats is working down the east coast"), otherwise from a lookout when sails or dust are seen. Rumours appear as realm reports when `state.realm` exists and as banners otherwise.

**Slot reuse.** `state.tribes` is indexed by id and capped at 8. A new people takes a dead slot only after `resetSocietySlot` clears every record keyed by that id (relations, dated reports, messages, rulers, agreements, competence, identity). How many such records exist is [UNVERIFIED] and is the main risk of package C2. Fallback: no reuse; newcomers only append until the cap is reached.

---

## 5. Settlement strain: Allegiance

### 5.1 One number, one ledger

Every hall other than the capital has **Allegiance** 0 to 100. It is the sum of named terms, each with a cap, a cause line and a lever. The hall panel shows the bar, the terms sorted by size, and beside each the thing the player can do about it. The stage machine is the existing one: `stageStep(current, 1 - allegiance/100)` with `BREAKAWAY_RULES.up` unchanged, so one warned stage per review and hysteresis on the way back.

New folder `src/game/settlements/`.

```ts
type Charter='colony'|'town'|'outpost'|'daughter';
type HallRecord={hall:number;charter:Charter;foundedAt:number;motive:MotiveId;
  levy:0|1|2|3;                      // none, light, normal, heavy
  allegiance:number;stage:Stage;     // Stage from breakaways.ts
  terms:{id:TermId;value:number}[];  // last computed, for the UI
  routeMetres:number;routeRev:number;// walking-cost distance to the capital, cached
  aidAt?:number;visitAt?:number;coercedAt?:number;kinSeat?:number;speciality?:string;
  decision?:{reportId:number;expiresAt:number}};
type SettlementsState={version:1;capital:number;halls:HallRecord[];nextReviewIndex:number};
```

### 5.2 Terms

Base 60. Values are points.

| Pulls away | Range | Read from | Lever the player sees |
|---|---|---|---|
| Distance | 0 to -20 | cached walking-cost metres to the capital (same cost model as `influenceField.ts`; water legs count by port) | build a road or bridge, found a hall between, move the capital |
| Overstretch | -6 per hall beyond administrative capacity, to -24, applied to every hall | capacity = 2 + seated governors + 1 with the law code policy (`governance.ts`) | seat a governor, change government, adopt the law code, release a hall |
| Size | 0 to -12 | residents here against residents at the capital, above .6 | grow the capital, split the hall |
| Feeds itself | 0 to -8 | community status and residents, as `settlementsOf` does today | none needed; this is the price of a healthy hall |
| Levy | 0, -4, -10, -18 | `levy` setting | lower it |
| Neglect | 0 to -15 | hunger here; raided with no relief sent; an open request left to expire | send food, send fighters, answer the request |
| Strangers | 0 to -12 | share of residents born in another society; distance of the hall's dialect from the capital's | time and a road link; a festival; mixed households |
| Ambitious governor | 0 to -10 | governor's ambition trait (`rulerGenome.ts`) | replace them (costs a grievance if dismissed, motive M4) |
| Courted | 0 to -10 | a foreign society's influence overlapping the hall (`influenceField.ts`), a foreign post beside it, that society's diplomacy ability | fortify the claim, close the post, improve relations |
| Old quarrel | 0 to -10, fading | time since a coercion or broken promise | wait, concede |

| Holds | Range | Read from | Lever |
|---|---|---|---|
| Governor | 0 to +15 | governor quality | appoint a better one |
| Garrison | 0 to +10 | armed residents backing the hall (`frontierStatus` counts these today) | station fighters |
| Road or water link | 0 to +12 | trail wear along the route (`trails.ts`), bridge, port at both ends | build it |
| Kin seat | +8 | a member of the ruling house lives here (`dynasty.ts`) | seat a cadet (M7) |
| Aid | 0 to +10, fading | real goods delivered from the capital | send a caravan |
| The leader came | +6, fading | the leader unit stood within the hall's reach | walk there |
| Shared works | 0 to +8 | festivals policy, a wonder, a temple in the realm (`civicPrestige.ts`) | build, celebrate |
| Common threat | 0 to +8 | a hostile society within reach of this hall | none; danger binds |
| Legitimacy | 0 to +12 | existing legitimacy | rule well |
| Charter | per 5.3 | the charter | chosen at founding; may be regranted |

"The more settlements, the likelier they drift" is the overstretch row. "Depending on how they are set up" is the charter plus governor, link, garrison, levy and kin. Supply shows up as neglect and aid, because stores are a society total today and there is no per-hall stock to compare. If per-building storage buffers land (an open item in the status doc), the neglect term can read them directly.

### 5.3 Charters: how a hall is set up

Chosen on the founding card. Based on the historical split between garrison colonies [S4], self-governing commercial colonies and posts [S9], and independent daughters (the Greek apoikia [UNVERIFIED]).

| Charter | Model | Control | Levy allowed | Allegiance | Drift outcome |
|---|---|---|---|---|---|
| **Colony** | Roman garrison colony [S4] | full direct orders | up to heavy | no bonus; distance and overstretch count in full | leaves angry if it leaves |
| **Chartered town** | self-governing town under the mother city | runs itself under a steward policy; the player sets stance and exports, places major buildings | up to light | +10; overstretch counts half | at "autonomous" it simply keeps running itself and pays tribute |
| **Outpost** | Phoenician trading post [S1], Genoese quarter [S9] | the existing cornerstone post; few residents | none | no politics while under 6 residents; then becomes a town | can be bought or courted by a trade partner |
| **Daughter city** | Greek daughter city [UNVERIFIED]; Genoese colonies that became near independent [S9] | none: independent from the founding day | none | not tracked; it is its own society | already left, on good terms |

A **daughter city** is the important one. The player pays for the party and the first stores, a named founder leads it, and it becomes a new society with high trust, a truce, the same language, and a standing trade link. It needs no governor and adds no overstretch. The player gives up orders and levy and gains a partner, an ally in the same tongue, a relief valve for crowding and exile (M3, M4), and prestige. A released colony or a recognised breakaway ends up in the same state.

### 5.4 Stages and choices

| Stage | Effects (all shown on the hall panel) | Player choices |
|---|---|---|
| loyal | none | none needed |
| restive | levy deliveries arrive one step lighter; residents refuse a call-up away from home | any lever in 5.2 |
| autonomous | runs itself under its own steward; new building orders from the player are refused with the stated reason; levy stops | concede (goods and a hearing, the existing `concede` cost), regrant as a chartered town, visit, garrison, wait |
| breakaway | a decision report with an expiry | recognise (becomes a friendly daughter society), accept tribute, coerce (the existing seeded contest; failure makes it hostile), concede; if the report expires the hall leaves with a grievance |

These are the existing `Choice` values in `breakaways.ts` with the same costs. Reports are `realm` reports with `options`; without `state.realm` they are banners plus a council entry.

A hall that leaves becomes a society through the same executor rivals use, with the player as parent. Its language is a daughter of the player's. Its starting stance depends on how it parted: recognised (trust high, truce), expired (wary), coercion failed (hostile). It can later be courted back into a pact or federation through ordinary diplomacy.

### 5.5 What has to change in code for the player

- `reviewSociety` skips team 0 by design. The player's halls get their own review in `settlements/runtime.ts`, registered as a tick hook; `societyRuntime.ts` is not edited.
- `foundSocietyFromBreakaway` refuses `rec.team===0`. Package S2 lifts that only when `state.settlements` exists. Its many refusals for split custody stay; a hall that cannot be handed over cleanly stays attached at "breakaway" and retries at the next review. Whether `communityHandover.ts` should be the executor instead is [UNVERIFIED] and is S2's first task to decide.
- The five-hall guard at `sim.ts:1250` is skipped when `state.settlements` exists.
- Rivals keep `pressureOf` as is. Moving rival daughters onto the same term ledger is package R1, last.

---

## 6. Reasons to found a settlement

### 6.1 The founding card

When the player holds a hall or cornerstone for placement, a card shows two columns, recomputed as the cursor moves (throttled, section 9).

- **Why here**: every live motive from 2.2 at this spot, each with one number and its cause. If none is live the card says so: "No pressing reason to settle here."
- **What it will cost to hold**: projected Allegiance at founding for each charter, with the three largest terms ("Distance -14, Overstretch -6, no governor free").

That one card is the whole "is expansion a real choice" interface. No motive is a flat bonus; each is something true about the map.

### 6.2 What each motive actually does in the sim

| Motive | Mechanic | New code or existing |
|---|---|---|
| M1 metals | shorter carries because the hall is a store; claim over the lode blocks rival gathering | existing haulage and frontier rules; lodes from ladder packages |
| M2 ports of call | a hall, outpost or waystation closes a route gap, so caravans and boats that turned back now complete; foreign traders call at posts on their route | `waystations.ts`, `caravanRoutes.ts`, `waterRoutes.ts`; gap test is new |
| M3 land | hearth capacity per hall (6.3); volunteers ask to leave when crowded | new |
| M4 exile | an unrest stage offers "let them go and found a hearth" as one more counter beside those in `unrest.ts` `COUNTER`; unrest falls by the departing faction's share | new option, existing unrest numbers |
| M5 famine | halls in a different ecological province have independent harvest luck | `ecologicalProvinces.ts`, `yearClimate.ts` [UNVERIFIED that harvest luck varies by province today] |
| M6 defence | raids path to the nearest hall first [UNVERIFIED]; garrison and veterans' land; sight | `defense.ts`, `demobilization.ts` |
| M7 kin and prestige | cadet seated; each thriving daughter or town adds to civic prestige with the existing duplicate falloff | `civicPrestige.ts` gains one row |
| M8 sacred | keeper's hearth holds a site | later |
| Specialisation (follows from M1, M2, M5) | one speciality per hall: a time multiplier on one skill family for work done in that hall's reach, on the pattern of village tradition in `skills.ts`. More halls means more specialities. Never adds goods | `StewardPolicy.speciality` field already exists in the realm schema |

### 6.3 Hearth capacity (population per hall)

Today housing is one society-wide number. Under `state.settlements`, a hall's residents (`homeHall`) are capped by its **hearth capacity**: the housing inside that hall's territory, up to a ceiling that starts at 24 and rises with hall improvements and government [UNVERIFIED tuning]. Births and migrants are assigned to halls with room. At the ceiling the hall shows "Crowded", growth there stops, and M3 goes live: households volunteer to found a new hearth, named and with a reason. The player can send them (as a colony, town or daughter), house them elsewhere, or refuse.

This is the mechanical heart of the incentive: a single hall cannot grow without limit, so a growing people must choose between a new hall and stagnation, and each new hall adds strain.

### 6.4 The balance in one paragraph

Every hall beyond administrative capacity costs every other hall 6 points. Each hall needs some mix of governor, link, garrison, kin or light levy to stay loyal. Each hall gives housing headroom, one speciality, shorter carries to whatever made the site worth it, a closed route gap or a held frontier, and prestige. A player who wants reach without strain founds daughter cities and chartered towns and accepts less control. A player who wants control builds roads, seats kin, and keeps the realm small. Both are viable; neither is free.

---

## 7. How it plugs into the P0 seams

| Need | Seam | Notes |
|---|---|---|
| Save repair | `registerStateSanitizer('languages:schema' / 'civs:schema' / 'settlements:schema')` | same pattern as `realm/index.ts`; drop bad records, never reject a save |
| Periodic review | `registerTickHook('civs:review')`, `registerTickHook('settlements:review')` | each returns at once when its state is absent; languages register **no** tick hook |
| Knowledge panel | `registerKnowledgeTopics('languages:tongues')` | one topic per known foreign language with stage, evidence and "what would help", in the same shape as built-in topics, consistent with "no generic science queue" in `knowledge.ts` |
| Events | **missing today.** `extensions.ts` has no hook for meetings, completed trades, people joining, halls founded, societies falling | package L0 adds `registerSocietyEventHook` and one-line `notifySocietyEvent` calls |
| Reports and decisions | `state.realm.reports` with `options` and `expiresAt` | rumours, stage warnings, breakaway decisions, volunteer parties; fall back to banners when realm is off |
| Self-run halls | `StewardPolicy` (`stance`, `exports`, `speciality`, `allow`) | chartered towns and autonomous halls are a policy with `allow.build` limited; needs realm package P6 for behaviour; until then they idle on standing orders |
| Routes | `state.realm.routes` (`metres`, `rev`) | distance and link terms read it when present; otherwise one cached path search per hall |
| Ledger villages | `VillageLedger` | allegiance terms read only counts, stock and flags that a ledger keeps (people, roles, named ids, stock), so a folded village is reviewed with no entities. `HallRecord` lives in `state.settlements` keyed by hall id; the realm schema is not changed |
| Methods | `MethodFamily`, learning expedition (P2) | language learning by guest stay reuses it when present |
| World options | `languagesVersion`, `civsVersion`, `settlementsVersion` on `WorldRequest` | absent or 0 = off, like `methodsVersion` and `realmVersion` |

Dependencies between the three: settlements work without languages (the strangers term then reads only birthplace). Civs work without settlements. Languages work alone. Each can ship by itself.

---

## 8. UI

### 8.1 Leader screen (fits request 6, the Civ-style leader screens)

- The leader's line is shown **in their language** in large type, as generated text.
- Beneath it, the **subtitle**. Each word is either its meaning or a row of dots. A word resolves when `hash(seed, language, concept)` is under the current understanding, so the same words always come first and nothing flickers as the number rises. Goods and number words have a lower threshold, so trade vocabulary arrives first. A word whose form is within one sound of the player's own word is always shown and marked as recognised.
- At Fluent the subtitle is the full English line from `vocab.ts`, unchanged.
- A **tongue chip**: "Upland speech of the Krau. You follow about half. Why: 3 trades, 1 visit; Ishan, born among them, is interpreting." Clicking it opens the language's page.
- **Reply choices** that need a higher tier are visible and disabled with the cause and the remedy: "A pact needs Conversant. Bring an interpreter, or host their traders."
- At Gestures the choices are icons with a short plain label (offer, refuse, point at goods).

Data contract: `LeaderDialogue` gains optional `speech?:{native:string;subtitle:{text:string;known:boolean;recognised?:boolean}[];understood:number;tier:string;why:string[]}` and each `LeaderChoice` gains optional `blocked?:string`. With `state.languages` absent neither field is set and existing strings are untouched, so tests that pin them keep passing.

### 8.2 Other screens

| Screen | Content |
|---|---|
| Language page (council) | understanding bar, the log of what raised it, who can interpret and where they are, the glossary of resolved words beside the player's own, related languages |
| First contact | the tier in one line before the first word is spoken: "A distant tongue. Gestures only." |
| Party send-off | a warning when nobody in the party can speak to the destination society |
| Council, societies | life-cycle label with causes, for societies with dated reports; rumours of arrivals with direction |
| Hall panel | Allegiance bar, stage, terms with levers, charter, levy setting, hearth capacity |
| Founding card | section 6.1 |
| Realm map | each hall coloured by stage; the route gap marks of M2 |

---

## 9. Per-tick cost budget

Known figure: up to 3 sim steps per frame inside a 10 ms wall budget (quoted in `DESIGN-discovery-and-empire-abstraction.md` from `PERF-recommendations.md`). Targets below are [UNVERIFIED tuning], to be held by a budget test in the style of `scripts/bigger-maps-budget.test.mjs`.

| System | Work in the tick | Budget |
|---|---|---|
| Languages | **none.** Genome, distance and words are pure and memoised; familiarity changes only inside event hooks | 0 per step; event hook under 0.01 ms; one rendered line under 0.2 ms, on the UI side, cached by (language, line) |
| Civs | one society reviewed per review window in rotation, arithmetic over numbers `measureNeeds` already produced; arrival check once per season | mean under 0.01 ms per step; worst step under 0.2 ms |
| Settlements | one hall reviewed per step in rotation, at most once per `BREAKAWAY_RULES.reviewSeconds` each; no path search in the tick (route metres cached, refreshed when a bridge, road or terrain edit bumps `routeRev`) | mean under 0.02 ms per step; worst step under 0.3 ms |
| Founding card | computed on cursor move, throttled, UI side; uses the cached distance field | under 2 ms per refresh, never in the sim step |
| Saved size | languages under 8 KB; civs under 4 KB; settlements under 300 bytes per hall | |

All randomness goes through `hash32` and `makeRng` in `rulerCore.ts`. No `Math.random`, no wall clock. (`tickSea` uses `Math.random` today; the new arrival path does not.)

---

## 10. Work packages

One helper each. No file appears twice. "Model" is the suggested helper: Sonnet for pure, table-driven modules with clear tests; Opus for runtime wiring that touches ownership, slot identity or large existing files.

| # | Package | Model | Files it owns | Depends on |
|---|---|---|---|---|
| L0 | **Seams 2.** Optional `languages?`, `civs?`, `settlements?` on `GameState`; three world options; `registerSocietyEventHook` and `notifySocietyEvent`; one-line notify calls; `ensure*State` calls at new game; guard on the five-hall cap; guard that hands `tickSea`'s dead-slot branch to civs when enabled. No behaviour | Opus | `extensions.ts`, `types.ts`, `worldOptions.ts`, `sim.ts`, `persistence.ts`, `encounters.ts`, `barter.ts`, `visitors.ts`, `willingMigrants.ts`, `refugees.ts`, `captivity.ts`; `scripts/seams2-*.test.mjs` | none |
| L1 | **Language core.** Schema, sanitizer, fields, genome, distance, neighbour rule, roots, shifts, words, daughter drift | Sonnet | `src/game/languages/{schema,index,fields,genome,distance,phonology,lexicon,drift}.ts`; `scripts/languages-{determinism,distance,neighbour,cognates,drift,save}.test.mjs` | L0 |
| L2 | **Contact and learning.** Understanding, tiers, event gains, speakers, interpreter presence, chain interpreting, choice gating, the optional `speech` and `blocked` fields | Opus | `src/game/languages/{understanding,learning,interpreters,gates,speech}.ts`, `leaderDialogue.ts`; `scripts/languages-{learning,no-tick,interpreter,gates,dialogue-legacy,subtitle}.test.mjs` | L1 |
| L3 | **Language UI.** Leader screen speech and subtitle, tongue chip, language page, glossary, first-contact line, party warning | Sonnet | `src/game/languages/view.ts`, `src/ui/languages/*`, `src/ui/LeaderConversation.tsx`, `src/ui/hearth/FirstContact.tsx`; `scripts/languages-view.test.mjs` | L2. Coordinate with whoever holds the leader-screen rework (request 6) [UNVERIFIED owner] |
| C1 | **Civ life cycle, pure.** Schema, sanitizer, vigour, phases, causes, motive functions shared with settlements, arrival scheduling and kinds, rumours | Sonnet | `src/game/civs/{schema,index,vigour,phase,arrivals,rumours}.ts`, `src/game/motives/{defs,measure}.ts`; `scripts/civs-{vigour,phase,arrival-schedule,rumour,save}.test.mjs`, `scripts/motives-defs.test.mjs` | L0 |
| C2 | **Civ runtime.** Review hook, decline effects, successor states, slot reset, landing of a new people with an outland language, arrival behaviours | Opus | `src/game/civs/{runtime,successors,slotReset,landing,behaviour}.ts`; `scripts/civs-{slot-reset,landing,successors,cap,determinism,budget}.test.mjs` | C1, L1 |
| S1 | **Allegiance, pure.** Schema, sanitizer, terms, capacity, charters, stage mapping onto `stageStep`, projected allegiance | Sonnet | `src/game/settlements/{schema,index,terms,capacity,charters,project}.ts`; `scripts/settlements-{terms,overstretch,charters,stages,project,save}.test.mjs` | L0, `motives/` from C1 |
| S2 | **Strain runtime.** Review hook, route cache, stage effects, decision reports, player secession executor, daughter-city founding, levy | Opus | `src/game/settlements/{runtime,routes,effects,decisions,secession,daughter,levy}.ts`, `societyBreakaway.ts`; `scripts/settlements-{player-secession,ownership-safety,choices,warned,daughter,levy-real-goods,ledger-village,determinism,budget}.test.mjs` | S1, L1 for daughter languages |
| S3 | **Incentives.** Hearth capacity, volunteer parties, route gap test, specialisation, prestige row, exile option, founding-card model | Opus | `src/game/settlements/{hearthCap,volunteers,routeGap,speciality,foundingCard}.ts`, `civicPrestige.ts`, `unrest.ts`; `scripts/settlements-{hearth-cap,volunteers,route-gap,speciality-no-goods,founding-card}.test.mjs` | S1, C1 |
| S4 | **Settlement and civ UI.** Hall panel, founding card, charter picker, society life-cycle labels, rumours, realm map colouring | Sonnet | `src/ui/settlements/*`, `src/ui/civs/*`, `src/ui/SettlementLedger.tsx` | S2, S3, C2 |
| R1 | **Rival parity.** Rivals' daughters use the term ledger; rival-to-rival language distance on trust | Sonnet | `breakaways.ts`, `societyRelations.ts`; `scripts/rival-allegiance-parity.test.mjs` | S1, L1 |

Order: L0 first. Then L1, C1 and S1 side by side. Then L2, C2, S2. Then L3, S3. Then S4, R1. Hearth capacity in S3 needs one hook where births and migrants pick a hall; if that sits in `sim.ts`, L0 adds the hook line and S3 supplies the function [UNVERIFIED where the assignment happens].

---

## 11. Tests

Headless, under `scripts/game-loader.mjs`, with injected events on fixtures instead of long soaks (the node sim runs far below real time, per `PERF-recommendations.md` as quoted in the discovery design).

| Test | Asserts |
|---|---|
| `seams2-society-events` | each notify call site fires its hook once with the right teams; nothing fires with no hook registered |
| `seams2-save-absent` | a save without the three fields loads and re-saves identically; the five-hall cap and same-tribe re-landing still apply |
| `languages-determinism` | same seed gives the same genomes and the same words; no clock or `Math.random` |
| `languages-distance` | over many seeds, mean distance rises with map distance between homes; distance is symmetric and 0 to itself; outland languages are at least .8 from every map language |
| `languages-neighbour` | the nearest rival is at .25 or less from the player in every tested seed |
| `languages-cognates` | same stock and one differing shift gives words within a small edit distance; a differing replacement bucket gives unrelated words |
| `languages-drift` | a daughter starts equal to its parent, never drifts more than the cap, drifts slower with a link; result depends only on seed, id and elapsed time |
| `languages-learning` | each event kind raises familiarity once; gains shrink near 1; the log names the cause |
| `languages-no-tick` | many sim-years with no events change nothing in `state.languages` |
| `languages-interpreter` | an interpreter in range raises understanding; out of range or dead does not; a chain equals the product |
| `languages-gates` | treaties are blocked below Conversant with a stated cause; trade works at Trade-talk; nothing is blocked when the feature is off |
| `languages-dialogue-legacy` | with the feature off, `leaderDialogue` output is identical to main; `scripts/leader-dialogue.test.mjs` passes unchanged |
| `languages-subtitle` | resolved words only ever increase as understanding rises; Fluent equals the English line |
| `civs-vigour`, `civs-phase` | each cause maps to a measured input; one phase step per review; hysteresis |
| `civs-arrival-schedule` | no arrival with no free slot or no open land; more open land raises the rate; same seed gives the same schedule |
| `civs-rumour` | every landing is preceded by a rumour one season earlier |
| `civs-slot-reset` | after reset no record anywhere in state refers to the old society by that id |
| `civs-landing` | the new people has a new name, an outland language, real carried stores; total goods and people are conserved apart from the arriving party |
| `civs-successors` | a collapsed two-hall society yields successor societies with daughter languages; the cap of 8 holds |
| `motives-defs` | every motive returns 0 to 1 with a non-empty cause when above .4 |
| `settlements-terms` | each term stays inside its range and names a lever; the sum equals the reported allegiance |
| `settlements-overstretch` | adding a hall beyond capacity lowers every other hall by the stated amount; seating a governor restores it |
| `settlements-charters` | each charter's bonus and limits apply; a daughter city is never tracked |
| `settlements-stages`, `settlements-warned` | no hall moves more than one stage per review; a hall cannot secede without passing restive and autonomous and an expired decision |
| `settlements-player-secession` | a player hall that leaves becomes a society; people, goods and buildings are conserved; its stance matches how it parted |
| `settlements-ownership-safety` | secession is refused while any paid work or custody would be split, as `breakaway-ownership-safety.test.mjs` asserts for rivals |
| `settlements-choices` | concede, tribute, coerce and recognise cost exactly what `breakaways.ts` states |
| `settlements-levy-real-goods` | levy moves goods by a real carrier; nothing is minted |
| `settlements-ledger-village` | a hall held as a ledger gets the same allegiance as the same hall fully simulated, within a stated tolerance |
| `settlements-hearth-cap`, `settlements-volunteers` | growth stops at the ceiling; a volunteer party is offered with named people and a reason; refusing raises unrest by the stated amount |
| `settlements-route-gap` | a waystation in a gap lets a caravan that turned back complete |
| `settlements-speciality-no-goods` | a speciality changes work seconds only; inputs and outputs are unchanged |
| `settlements-founding-card` | the card's numbers equal what the sim then produces after founding |
| `*-budget` | step time with the hooks registered stays inside the margins in section 9 |

---

## 12. Decisions for Boris

Pick one each. The default is what packages assume unless told otherwise.

| # | Question | Options | Default |
|---|---|---|---|
| D1 | How are languages related? | (a) a dialect continuum from seeded fields: smooth, cheap, "farther means more different" by construction; (b) a family tree with splits: more story, harder to keep geographic | **(a)**, with tree-style descent only for daughters and successors |
| D2 | What does low understanding cost? | (a) locked choices and plainly worse terms, nothing hidden; (b) also a chance of misread offers | **(a)** |
| D3 | The five-hall cap in new games | (a) keep it; (b) replace it with overstretch; (c) keep a much higher hard cap as a safety net | **(b)** |
| D4 | What can the player's breakaway become? | (a) a full society that may turn hostile; (b) always a friendly daughter; (c) never leaves, only stops paying | **(a)**, friendly unless coercion failed |
| D5 | A dead society's slot | (a) a new people takes it after a full reset; (b) no reuse, newcomers only until the cap of 8; (c) raise the cap | **(a)**, falling back to (b) if the reset proves unsafe |
| D6 | Hearth capacity | (a) a ceiling per hall that pushes people to found new halls; (b) no ceiling, incentives only | **(a)** |

---

## 13. What to cut

- Scripts, writing systems, loanwords, spoken audio.
- Hidden mistranslation and any other unseen penalty.
- Governor skimming and plots (already cut in the discovery design); ambition is a single visible term.
- A federation or league mechanic for re-uniting daughters; ordinary pacts cover it for now.
- Religion as a motive beyond the minor M8 row (request 15 parks religion).
- Rival familiarity tracking; rivals use distance only.
- Per-hall stock as a prerequisite. The design works on society totals.
- A separate tutorial for languages; the tongue chip explains itself.

---

## 14. Risks and unverified points

| Item | Why it matters | Package |
|---|---|---|
| How many records are keyed by society id | decides whether slot reuse is safe (D5) | C2 |
| Whether `foundSocietyFromBreakaway` or `communityHandover.ts` is the right executor for a player hall | player custody is richer than a rival's; a wrong choice splits paid work | S2 |
| Where births and migrants choose a `homeHall` | hearth capacity needs one hook there | L0, S3 |
| How raiders and visitors enter the map on land | overland arrivals depend on it | C2 |
| Whether harvest luck differs by ecological province today | M5's hedge is empty if not | S3 |
| Whether raids target the nearest hall | M6's buffer claim | S3 |
| Realm stewards (P6) not built | chartered towns and autonomous halls have no brain until it is; they fall back to standing still | S2 |
| Ladder lodes (P3, P4) not built | M1 has less to point at; works on copper, iron, stone, clay meanwhile | S3 |
| Leader-screen rework ownership | two helpers editing `LeaderConversation.tsx` | L3 |
| Tuning: at least one rise and one fall in a long game; allegiance not collapsing the realm at four halls | needs measurement, not opinion | C2, S2 |
| Whether tests pin `vocab.ts` strings through the UI | the optional fields avoid it, but worth confirming | L2 |

---

## 15. Sources

Read on 2026-11-30. Encyclopaedia Britannica, museum, university-hosted and peer-reviewed sources, plus one non-academic page [W] that supports nothing by itself; no Wikipedia. Each fetch returned a summary of the page, so quotations in 2.1 are paraphrased and page-level.

- [S1] Department of Ancient Near Eastern Art, "The Phoenicians (1500-300 B.C.)", Heilbrunn Timeline of Art History, The Metropolitan Museum of Art, 2004. https://www.metmuseum.org/essays/the-phoenicians-1500-300-b-c
- [S2] Encyclopaedia Britannica, "North Africa: Carthaginian supremacy". Opening part of the article only. https://www.britannica.com/place/North-Africa/Carthaginian-supremacy
- [S3] Encyclopaedia Britannica, "North Africa: The Greeks in Cyrenaica". https://www.britannica.com/place/North-Africa/The-Greeks-in-Cyrenaica
- [S4] "Colonia" (signed G.L.), in William Smith, ed., A Dictionary of Greek and Roman Antiquities, John Murray, London, 1875, pp. 315-320; hosted by the University of Chicago (LacusCurtius). Cites Cicero, De Lege Agraria 2.27. https://penelope.uchicago.edu/Thayer/E/Roman/Texts/secondary/SMIGRA*/Colonia.html
- [S5] James H. Barrett, "What caused the Viking Age?", Antiquity 82 (2008), Cambridge University Press. Abstract only. https://www.cambridge.org/core/journals/antiquity/article/abs/what-caused-the-viking-age/9AAD157E488AF39555B64D3529944D43
- [S6] Encyclopaedia Britannica, "Viking". https://www.britannica.com/topic/Viking-people
- [S7] Encyclopaedia Britannica, "Iceland: History". https://www.britannica.com/place/Iceland/History
- [S8] Geoff Irwin (University of Auckland), "Pacific migrations: Why explore?", Te Ara, the Encyclopedia of New Zealand (New Zealand Ministry for Culture and Heritage). https://teara.govt.nz/en/pacific-migrations/page-8
- [S9] Encyclopaedia Britannica, "Genoa". https://www.britannica.com/place/Genoa-Italy
- [S10] Encyclopaedia Britannica, "Western colonialism: Effects of the discoveries and empires". https://www.britannica.com/topic/Western-colonialism/Effects-of-the-discoveries-and-empires
- [W] World History Encyclopedia, "Phoenician Colonization". Not an academic source; used for one supplementary row only, marked [UNVERIFIED]. https://www.worldhistory.org/phoenician_colonization/

Could not be opened and worth reading before content is written: Thomas R. Martin, An Overview of Classical Greek History, "The Archaic Age" (Perseus, Tufts); Britannica "ancient Greek civilization" (colonisation section); The New Cambridge Medieval History, "Northern Italy: the maritime republics"; Ashby, "What really caused the Viking Age?", Archaeological Dialogues (2015). Herodotus 4.150-158 is the primary account for Thera and Cyrene and was not opened.
