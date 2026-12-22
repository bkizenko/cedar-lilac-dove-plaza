# Release sequence · 21 December 2026

The first planning pass is complete. This is an ordering of playable experiments. All future durations are rough active engineering estimates for one experienced full-time developer, assuming reusable assets and the present TypeScript engine. Budget separate player feedback and tuning after each. Production art, new historical eras and large-world performance have unusually high uncertainty. A complete campaign is a multi-month effort at minimum.

Each group ships as small working releases. First person is deferred behind the core systems. Test scouting and battles first when that work resumes. The model room is an archive.

| Order | Player experience and scope | Rough effort | Proof required before proceeding |
| --- | --- | --- | --- |
| 0 · Current | A valley, a named sighting, useful first workshops, climate and regional goods, a campaign tune | Playable first pass | Check [observations](PLAYTEST_FINDINGS.md), then review on the target Mac. |
| 1 · The last grain boat | A fish cargo feeds a different settlement. Salt curing competes with drying. Local shortages drive one actual exchange. | 1–3 weeks | Trace stock and reserved units at departure, loss, rerouting, save with ship at sea, arrival and consumption. The sender cannot spend a shipment twice. A rival does the same without a player. |
| 2 · A house remembers | A craft pattern, maker and workshop pass from teacher to apprentice. A migrant household can teach a trade and ask for a meeting place. | 2–4 weeks | Recognize the household's products and roof from the map. Family and town pursue conflicting obligations. Switch language and host culture without overwriting origin. |
| 3 · Who owns the fleet? | Local stewards, chartered ports and overlapping alliances. Each ruler inherits civic and personal obligations differently. | 3–6 weeks | Play through two successions. A succession dispute changes escort availability, prices and control of a crossing. No free combatants or invisible supplies. |
| 4 · Two bad winters | Care demands, grain failure, water disputes, displaced families, competition for safe harbors | 3–6 weeks | Reopen one route after loss. Compare recovery with and without a diversified economy. Show who left, where they went and what remains. |
| 5 · A league at war | Diplomacy, mobilization, formation frontage, siege, occupation, garrison supply, reparations, world war | Multiple releases | Aid pact can avert or widen war. Troops have origins. Mobilization empties workshops. Occupation has a local cost and rival subjects can resist or negotiate. |
| 6 · World continuity | Global pandemic and ecosystem failure. Later industrial dependencies and nuclear crisis. Optional zombie scenario in a separate speculative campaign. | Separate prototypes after connected regions and era gates | [Five specific trials](DISASTERS_AND_COLLAPSE.md) each need warning, agency, off-camera parity, a playable aftermath, and clean save reload. A historical save never silently acquires speculative rules. |

## Work that runs alongside each release

**Art and interaction.** Pick one hero scene per release. Start with the mill and quay study, then a working dressmaker, then the fleet landing. Show the work in progress on the model. Use shared meshes and a small number of close, animated workers. Validate distance transitions and low quality before extending coverage.

**Scalability.** Reproduce the Red Fells time spikes with the phase profiler on an idle machine. Track path searches, collision refresh, workforce decisions and event clustering separately. First bound the single worst task while preserving determinism. Compare a 132-resident copy at 1× and 4×. Retain a single stock ledger as distant animation and AI reviews thin out.

**Research and play.** Check [existing comparisons](REUSE_AND_INTEGRATION_PLAN.md) before introducing a new dependency. For each release capture a clean camera shot, an interaction, a failure and a recovery. Run two opening strategies with the same seed. Ask the player to explain the consequence, then update the ledger before committing any balance claim.

## Delivered iterative changes · 21 December 2026

- Frontier raids now have a reachable sea or land approach even if the finite local camp has disappeared. A disposable copy of the 132-person village launched 24 attackers and retained them after strict save round trip; the original save was not changed.
- Explorers can stay away, forage and make trail rafts until recalled rather than automatically completing short trips.
- Ordinary buildings no longer share an arbitrary per-type cap. Player construction authority now grows with halls, population, appointed governors and law. Halls keep separate ownership record bounds.
- Local civic standing distinguishes hamlets, villages, towns and cities. City recognition requires local population, exchange and public institutions, stays recognized after setbacks and increases supported population. Fatigue, food, housing, shared works, brewing and gathering influence unrest and allegiance. Seasonal gatherings record actual events, relieve fatigue and can consume a modest real surplus of beer.
- Character and architectural meshes are freed when unused. Fast local publishing runs one client build plus bundle-load smoke checks, preserving the existing save origin. Full regional population abstraction remains separate work.

**Full-era coverage:** [Building and technology gap ledger](ERA_CAPABILITY_COVERAGE.md). Prioritize real functionality, historical methods and original regional visuals; Claude visual task is recorded in `claude/VISUAL-ERA-HANDOFF-2026-12-21.md`.

## Scalability batch · 21 December
Implemented conservative render residency, crowd LOD and cheaper full-presentation cadence without removing any simulated entities. Shared exact route results and indexed frozen lake shorelines reduce repeated simulation queries. Capacity-driven grain processing and autonomous town workshops continue the food-chain roadmap. Next acceptance: verify real late-game FPS and simulation cadence in target Mac, then implement regional/layered economic simulation without duplicating stock or losing individual identities.

- Second scalability slice: indexed housing and weather-cover queries; avoid duplicate geometry and fog invalidation across unchanged render snapshots. Real food parcels now deliver to named towns and record local receipt only on arrival; independent stores, automatic import authority and rival inter-town food exchange remain open.

- Late overnight batch: self-supporting indefinite expeditions and colony proposals, distance/territory-aware independent arrivals, local builder recovery, and nearer-first architectural detail with warehouse shadow correction. Repeat mature-save profile in isolation before declaring FPS fixed. Regional abstraction and separate stocks remain outstanding.

- Test Lab crop, district-level AI, functional iron swords, differentiated frontier encounters, vertical homes and larger workshops delivered as a batch. Multi-year AI/raid behavior, live rendering and regional aggregation remain open.

**Dec 22 — functional existing controls / reduced hidden presentation workload:** one horn across raid alerts with a separate camera-only action, actual daughter hall threats and custody filtering, authoritative crop orders and safe ledger pause, closed ledger renders nothing. Native target/seed payment and strict restore evidence, 31 behavior checks across corrected test run, TS/Vite/5 chunk smoke PASS. Isolated React static markup CPU only: 226 residents, 24.99 -> 0.055 ms per closed ledger render, hidden markup 166,660 -> 0 bytes; no whole-render FPS claim. Current visual direction stays with Claude. Frozen 37/98 unchanged. Matched base year1 226 -> 14 and candidate three-year 226 -> 16 -> 0 -> 0 both reject for actual famine/extinction; prioritize edible local throughput and recoverable winter policy using actual cargo/kitchens before releasing experimentation. No Mac deployment or live health claimed; preserve original and active test saves.

**Dec 22 — physically evidenced material shipments:** independent source and physically present civilian eligibility, reserve and local unfinished-building priority for optional wood/stone exports; actual carried and received amounts in existing local Stores disclosure. Native finite ten-wood 524.50m shipment, strict mid-route reload, exactly-once receipt and return; 9/9 replay including food and paid craft exchange. Source TypeScript/Vite/5-chunk smoke PASS. Shared pantry remains shared; organic trade, independent town inventory and sustainable growth remain open. Latest separate growth trial 226 -> 88 in a year (146 deaths, zero births, three empty hall districts), rejected. Native step mean 107.94 ms/p95 207.21 ms not FPS; no native Mac deployment or browser claim. Frozen 37/98 unchanged.
