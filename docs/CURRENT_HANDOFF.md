# Continue Hearthwild here

**21 December 2026.** Read [GAME_BIBLE.md](GAME_BIBLE.md), [FEATURE_LEDGER.md](FEATURE_LEDGER.md) and [PLAYTEST_FINDINGS.md](PLAYTEST_FINDINGS.md). The approved direction is long campaigns across mortal reigns, physical work, accessible controls, different starts and societies, and historical cause and effect before speculative eras. User prefers concise updates with screenshots. The published game is a first increment.

## Player combat ownership · 23 December

The owner supersedes the previous work order: stay on main; Claude owns visuals/animation and `src/game/strategy/*`, `societyRuntime.ts`, `rival*.ts`, `rulersRuntime.ts`, `victory.ts`, `irrigation.ts`, `megafauna.ts`. Do not edit those simulation files. First finish player-only combat interaction (see [Dec 22 open record](HEARTHWILD_OPEN_DEC22.md#player-combat-controls--23-december)), then five natural Auto seeds to Year 100 with yearly per-civ CSV and collapse causes; then Bronze only, after the owner provides EVERY-ERA-2026-12-22.md. Preserve all existing saves, art, Dawn Valley sun title and removal of ground markers. No full-gate credit from focused tests. Latest owner priority after combat: usable first-person resident/battle control (existing Y walk mode is a starting point, not acceptance), lower friction to actually craft/equip armour, shields and horsemen, reliable barracks training and reliable building extensions/upper floors. Test paid real bodies and materials; no scripted goods, fake recruitment or weakening load validation.

## Latest integration handoff · 22 December

Use [HEARTHWILD_OPEN_DEC22.md](HEARTHWILD_OPEN_DEC22.md) for the newest shipping record, documented Mac release identity, matched raid results, seasonal field recovery and ordered acceptance checks. The historical Dec 21 release table below is not the current server identity. Current priority is strict campaign restore, natural water/meal/harvest recovery through repeated raids and winters, then measured mature frame rate and simulation advancement. Do not edit the player's save or trigger a reload; verify port 8126 only on the available Mac. Claude retains visual/animation ownership, and the 37/98 accepted baseline has not changed.

## Last runnable state

| Local revision | Work |
| --- | --- |
| 1b4cb7d | Prior campaign design baseline |
| decefa0 | New game art and three landscapes, scout notes and orders, recipe guide, trade and hall fixes, on-screen moments |
| c6f1c81 | Campaign score, opening camera terrain, ground contact, launch layout and actionable first steps |
| 6f3a1cf | Reserve space when the journal opens. Earlier preview release 2026-12-21T20-03-33-619Z |
| bbc21bd | Sandrill terraces and actual building previews for all 14 base peoples |
| 56005db | First steps targets the exact Hut and Storehouse tiles. Initial 511 px preview showed clipping. |
| 1a39c08, a611ddd | Reveal the selected architecture in the usable space above Begin. Verified release 2026-12-21T20-36-09-639Z. |

On this Mac the fresh test origin is [8126](http://127.0.0.1:8126/) and the local 8092 preview also returned the latest release. The primary 8086 service remained on the earlier 00-05-35 release. Check each origin's /__hearthwild_health before making claims. A previously open tab keeps its loaded code. Never replace a live save to check an update. The separate JSON backup lives outside this Git tree. No remote deployment or Git push was performed.

Use the existing working checkout with Node 22. The local Git history predates full package capture. Do not assume a new clone includes the lockfile, dependencies, licenses, artwork or retained reference folders. Keep private user transcripts and saves out of commits. [Packaging inventory](THIRD_PARTY_LICENSES.md) records what is missing. Do not stage unrelated untracked files.

## Reproduce

Run from the game root on the development Mac. The tests use in-memory state. The diagnostic exercises 90 seconds per start. Review load on the target laptop before running several processes together.

```sh
export PATH=/opt/homebrew/opt/node@22/bin:$PATH
npm run typecheck
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{first-hour-goals,new-game-setup-screen,start-options,hud-docks-layout,moment-feed,exploration-finds,realm-autopilot-capacity,household-orders,three-harvests,trade-ui-regional,trade-player,save2-trade-scrub}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test scripts/{hearth-song,moment-audio,hud-minimise,hearth-layout-contract}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/diagnostics/campaign-openings.mjs 90
node docs/art-reference/prototypes/option-h/option-h-model-proof-check.mjs
node scripts/diagnostics/art-review.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/diagnostics/people-portraits.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{sandrill-terraces,civ-architecture,civ-skin,first-hour-goals,keyboard-worker-bridge}.test.mjs
npm run build
node scripts/bundle-smoke.mjs .vercel/output
```

[Political test commands](PLAYTEST_JOURNAL.md) distinguish simplified reviews from continuous simulation. To compare code against an earlier local source tree set BASE_TREE and use that tree's loader. A production build alone does not switch a server. The project's local play publish step changes the .play/current symlink after a successful smoke test. Verify the responding release and the visible build stamp independently.

## Next two investigations

1. Isolate the near-second p99 spikes on Red Fells. Repeat serially with the same idle desktop, stage-level timings, no browser churn or concurrent builds. Check both a 1040 m world and a disposable 132-person copy. Treat a lower median with worse worst-case pauses as a failed result until explained.
2. Trace one lot of fish from shore to buyer before introducing salt. Show the sending hall's reserve and the receiving hall's reachable stores. Block the crossing. No invisible transfer, double promise or paid-from-nowhere rescue. Let a steward retry one viable landing. Show the cause, one remedy and who is going hungry. Then run the same test with rival owners. See [The last grain boat](CAMPAIGN-PLAYTEST.md).

The [offline model room](Hearthwild-Model-Room.html) bundles the original H study, three static GLBs, eight archive plates and five actual game screenshots. It is outside the game's runtime and needs WebGL for the model views. Three.js is bundled under its included MIT notice. The geometry check and individual embedded GLB parses passed. The original browser check opened the H study, Ring Observatory and the six landmarks. The lighter revision starts on a gameplay still, creates WebGL only on request and passed the offline control check. Local gallery at [8128](http://127.0.0.1:8128/).

## Shipping rules (21 Dec, latest feedback)
- All new UI: essential words only; one-click default action, with optional details collapsed; no overlapping HUD panels. Use the existing HUD layout contract and style.
- Local releases: batch changes. Automatic game reloads must be at least five minutes apart (including after manual load), and only after a successful save. Never manually refresh the player's tab without permission.
- Keep existing saves and the separate 132-person backup intact. Check the current working tree and latest live release before modifying.
- Continue the implementation roadmap in playable batches, prioritizing the most recent feedback. Essential validation only per batch; deeper testing for high-risk simulation changes.
- Wine and olive oil already use amphorae, pottery or casks in regional pressing; UI explicitly identifies those uses.

## Latest direction — food resilience and agentic advisors
- Live village, not historical backup, is the target. Preserve current active progress through save-before-update; do not inject materials or overwrite saves.
- The current live diagnostic showed 103 farms, 73 unsown, ~4,172 standing harvest units, 3 threshing floors/3 ovens/9 mills and 92 residents. Prior population fell from 191 to 89 during a food crisis and raid; FPS 2–10. Food throughput, labor and transport are the bottleneck, not simply number of fields.
- Bread is preferred; quick porridge is restricted to actual starvation risk when bread infrastructure exists. Tool repair suggestions below 75%, scheduled automatic repair below 55%, copper wear budget 9,000 active work seconds (balance choice, not claimed historical average). Existing paid repairs remain valid.
- Advisors: four local goal-driven utility agents; independently Off/Advise/Auto. Food advisor assigns available farm labor and proposes/builds bottleneck infrastructure; economy restaffs unfinished work; military uses existing defense logic; diplomacy accepts useful affordable peaceful route offers. No external LLM or network calls. Future: separate richer goals, configurable advisor budgets, visible action history and resource flow trend.
- Pending: solve FPS through live profiling and deeper simulation abstraction, reliably repopulate autonomous halls, complete real unlimited sparse map streaming, and keep long-term rival societies viable.

### Current priority order (21 Dec, 20:39)
1. Food reliability: seasonal field crews assigned independently of kitchen work; bounded multi-admission processing; protect active farm work except a genuine emergency. Observe yearly reserve trend and diagnose losses instead of adding fields indiscriminately.
2. Frictionless dispatch: default automatic explorer crew, Land/Boat and one Explore action, details collapsed; Send settlers auto-surveys a distant site. 
3. Animal capture and sustainable breeding: fix deadlocked entries and actual reachable wild herds, then compact pen interface.
4. Autonomous towns: local food, working buildings, growth and defense. Every completed town hall has Arm locals / Arm empire; automatic local raid calls cover land threats in the 70m defense radius.
5. Remaining game bible and performance work; preserve live game and five-minute minimum between releases.

- Worker specialization: retain a saved civilian profession, weight the work board by continuity, mastery and aptitude, use experienced makers for exact recipes, and prefer farmers for seasonal crews. Manual orders and emergencies override these preferences without forgetting the profession. Focus changes no longer reset every worker. Display profession in the resident skill card.

**Full-era coverage:** [Building and technology gap ledger](ERA_CAPABILITY_COVERAGE.md). Prioritize real functionality, historical methods and original regional visuals; Claude visual task is recorded in `claude/VISUAL-ERA-HANDOFF-2026-12-21.md`.

### 2026-12-21 — founding and food follow-through
- Live release 01:55 UTC: warehouse plot-area storage and spoilage agree; farmers return to their field after harvest deliveries; manually placed and orphaned unfinished halls recruit volunteers based on crowding and personal willingness, retaining the same crew while they travel.
- Next batch: 12-portion fish/meat cooking recipes (real inputs, 2 fuel, 30/36 seconds), multiple concurrent cooking batches when raw stock is high, and detailed hall status in the local digest. Preserve old four-portion paid batches. The live digest showed 2,224 raw fish with 57 cooked fish and 23 hearths: the food queue is not keeping up.
- Priorities remain food, frictionless exploration/settlers, livestock, autonomous towns, and the full original game bible. See ERA_CAPABILITY_COVERAGE.md and claude/VISUAL-ERA-HANDOFF-2026-12-21.md for later-era coverage and visual brief.

### 2026-12-21 — crossings, scale and urban migration
- Critical bridge repair has a dedicated concurrent budget even in famine or with Auto work off, and does not wait behind other repairs. Flood checks leave longer recovery windows. Collapsed undismantled crossings can be rebuilt through normal placement and payment; report includes bridge condition.
- Busy grain workshops and warehouses now seek existing-footprint extensions before new construction. Extension labor is 20% less per added area (shared building fabric); previous material quotes are unchanged for save compatibility. Applies to autonomous player and rival development.
- At 125 residents, a large town seeks territory independent of housing capacity; larger founding parties and a shorter local request cooldown. Full autonomy favors founding rather than relocating locally.
- Live digest had no living rivals. Empty-world arrivals now follow a reported seasonal journey, aim for viable land/coast with fallback and realistic larger provisions. The first visit can follow observed settlement knowledge without circularly requiring a previous meeting.

### Standing capital defense
- Maintain five to seven full-time guard roles in mature settlements, recruiting actual armed militia and replacing losses through paid weapon crafting. Tower assignments, patrols and alternating barracks drill use existing military orders; local raids interrupt drills. Guard roles are excluded from routine labor and demobilization. Explicit new orders override duty.
- Military advisor shows guard strength, manned towers and training count. Existing padded armor can be crafted and equipped, and eligible guards who already have horses can mount using the real riding method. A separate physical shield inventory and assigning trained mounts to guards remain outstanding.

## 21 December 21:44 — original score and save recovery
- Local release 2026-12-22T02-44-02-044Z serves all 26 original pieces from Claude commit bfa4473b, integrated into the current working tree rather than replacing it. Original-score tests 8/8, typecheck and bundle smoke pass. Music is not yet culture-specific.
- Recovery file `.play/recovery/hearthwild-live-recovery-841714496-61883.json` passes current validator and reconstructs 169 units and 541 buildings at time 61883.79. Browser restore/import not performed; player controls screen.

## 21 December integrated batch
- Village/empire views, local food and employment accounting, autonomous hall construction, imperial troop/labor/tribute orders, and stronger rival scouting and food production. Local reserves remain physically shared; independent inter-town storage and trade are unfinished.
- Animal capture/keeper fixes, localized axe samples, and Claude's 26-piece score. The original score remains on upstream main.
- Performance: avoid rebuilding vegetation on every worker snapshot; index work sites, cull offscreen cargo, reduce hover raycasts and expensive high-speed refresh, and allow worker-hosted adaptive graphics.
- 24 focused economy/hall/score checks passed; 16/17 rendering/pose checks passed, with one pre-existing pen recipe pose gap. Live frame rate not measured.
- Preserve saves and do not force a refresh. Keep the visual handoff on GitHub, and use Git history descended from the December 20 branch and upstream music.

## Raid and score follow-up
- Village horns and Arm empire use authoritative dispatch, with a cue in worker-hosted and native play. Reachable defenders rally to threatened halls, local residents react to visible land raiders, and protected distant expeditions are preserved.
- Conquest-oriented frontier parties can capture a hall after 30 seconds unopposed with at least three surviving fighters. Local buildings transfer; other settlements and civilian ownership remain intact; the existing player occupation path can recapture them.
- MP3 HTTP range streaming, score recovery/retry and short rests. The existing server process needs a restart for the adapter change (OS denied stop); the client fallback avoids depending on it.

## Overnight continuation
- Continue from the latest checked-in revision and roadmap, prioritizing current feedback before remaining features. Each run should implement a coherent batch, use focused tests, update this handoff/backlog, and publish only after the smoke check. Do not operate the player's screen or force reloads; protect saves.
- Local heartbeat scheduling was attempted but the desktop scheduler returned an error. No unattended schedule is confirmed. A manually configured overnight recurring task must point to this checkout and stop when the Game Bible acceptance criteria are complete.
- Audio follow-up separates score playback from transient desktop blur and failed effects initialization; loading watchdog and localhost playback diagnostics capture track state without storing save data or recording sound.
- Minimap has an independent map zoom and coordinate conversion.
- Expedition dispatch automatically recruits and reassigns eligible local adults, delivers carried goods, and hands off personal transport before departure. Bonded animal handlers remain unavailable; the order waits for safe preparation rather than deleting equipment.
- Targeted regressions: 44 minimap, 2 crew, 22 effects/score; actual speaker playback not yet verified.

## Late-game scalability and independent town food · 21 December
- Render residency now skips off-screen building geometry and wildlife animation while preserving nearby shadow casters. Crowd LOD budgets scale with quality and high speeds; identity and model work are shared, and off-screen culling cannot create false corpses.
- Complete presentation packets slow from 5 Hz to 2 Hz in large villages and 1.25 Hz in very large worlds/16×; pose updates and authoritative commands remain separate. Paused sessions avoid periodic full graph copies. Audio context is sampled at 5 Hz while fades remain continuous. High-speed camera movement redraws immediately and intentionally capped frames no longer falsely downscale resolution.
- Authoritative path searches share bounded exact revision-keyed results, immutable lake shoreline containment uses an exact strip index, and untasked production actors skip irrelevant queries. No saved data or population rules changed.
- Mills and ovens expand according to actual estimated processing throughput and grain/flour stock. Autonomous local workshops fill multiple benches and favor dedicated tools; emergencies retain food work. Storage is still shared and full independent local inventories are pending.
- Local performance digest now includes measured draw calls, frame timings, simulation/interface stage timings and optional JS heap estimate. Rendering gains must still be confirmed in the player browser; these are not GPU memory measurements.
- Next: use the stage timings to choose additional navigation and actor optimizations; establish regional simulation with conserved goods and commandable named people, then independent village inventories and real shipments. Do not claim full regional abstraction or full Game Bible completion yet.

## Second late-game optimization batch · 21 December
- Housing and roof queries use a local spatial index during survival and village status passes. Isolated 900-building/800-resident query benchmark: 20.9 ms to 0.44 ms per pass, equal hits; not a whole-game FPS claim.
- Fog, terrain cuts, pasture, pen and fibre geometry retain stable derived data across equivalent worker packets; local smoke, torch and projectile effects skip distant work. Completed excavation records are reused only when all fields compare equal; read-method identities stay stable.
- Town exchange now supports real bread, cured fish/meat and beer parcels as well as flour/materials. Goods are counted only after the original carrier reaches a recipient; lost destinations fall back to the normal local drop. Mid-route strict save/load passed. Still a shared pantry, not independent local inventory.
- Next prioritized acceptance: fully local stock ownership and independent replenishment, followed by regional simulation that preserves individual residents and physical cargo. No forced reload. All societies share render/survival acceleration; this town exchange slice uses existing player hall orders, rival inter-town shipments remain unimplemented.

## Overnight continuation · 21 December, late batch
- Hourly ChatGPT continuation enabled; five-minute recurrence is unsupported. Local scheduler unavailable; unattended Mac access is unverified. Never use the player's screen or force reload.
- Explorers sustain themselves from ocean fishing and finite land resources, seek water, recamp and propose viable new colonies. Sea crews sail and land before founding. Two focused explorer checks passed; full expedition lifecycle remains to verify.
- Rivals favor distant resource-rich coastlines outside existing territory, with stronger foundation stocks, fields and storage. Town builders recover stalled halls and maintain local emergency food processing; 15 focused existing checks passed.
- Mature save copy (147 player residents, 237 total units, 578 buildings) diagnostic before this batch: ~155 ms average simulation step, ~244 ms p95; people ~71 ms and combat ~28 ms. New building frontage broadphase, bounded per-actor entrance cache, distance-first combat checks, and adaptive nearest-first building detail reduce recurring queries/render load. Concurrent diagnostic was slower under build/test load; no confirmed whole-game speedup. Two new rendering checks passed; browser launch blocked, actual FPS unverified. Warehouse shadows follow occupied bays and selection uses small terrain corners.
- Next: isolate paired mature-save profiling, reduce pathing/worker churn, implement conserved local inventories and regional abstraction, improve combat and long-run rival progression. Full Game Bible remains incomplete.

## Test Lab and mature town batch
- Test Lab can crop an existing map to a smaller central world while retaining occupied sites, terrain coordinates and local fog. Refuses to cut through living residents, buildings or boats; outer natural resources are omitted. Crop mode cannot expand again; return to the original village for that. Copied recovery save 2080 → 1560 m retained all 169 residents and 541 buildings, terrain-height agreement under all buildings, successful re-encoding and restore. Two additional shrink tests passed.
- Rival production now handles bread, flour and fish, commissions genuine processing capacity, and pays for district-level homes, farms, wells, warehouses and institutions. Autonomous towns prioritize fertility, essential kitchens and depleted workplace replacement. 14 focused tests passed; multi-year growth unverified.
- Iron swords consume actual iron, charcoal and timber at the forge, with physical stock, better damage, equipment and return; rivals can forge and arm. Frontier clans distinguish war, scouting, loot, conquest and peaceful timber-for-food trade. Peaceful visitors do not trigger automatic defenses. New iron/trade tests passed; two older raid intent checks failed (scout-associated civilian HP and extra actor); baseline not yet established. Verify long-run raids next.
- Homes can grow to 2 floors in bronze era, 3 in iron and up to 6 in later eras. Wings multiply housing capacity; larger workshops gain real work slots and buffers. Grass and cultivation textures improved with shader changes, no new mesh detail. Six architecture checks passed; live visual/FPS review still pending.
- Next: test long-running rival economies on copied save; isolate simulation CPU hotspots and add regional abstraction with conserved resources; verify raid intent failures; expand original iron-age and later building/technology functionality. Schedule remains hourly, no force reload.

## December 22, 12:27 ET — existing controls and presentation cost (source only)
- **Owner direction:** Claude owns visual/welcome/screen design. Keep all existing controls and TypeScript game; do not apply the older seven-button visual candidate over newer work. This batch changes functional paths only.
- Pinned GitHub main `4e0cde7db891007b12020ccf1c2c6bdb6516f42c`. Official Git commit tree and reconstructed local tracked tree match exactly `a41b37cae14d45202906e106585f4a912142104c`. Sparse cloud checkout, no active Mac access. No campaign/Lab bytes or player interface were touched.
- Raid notice at actual completed daughter hall now follows the existing reachable-land threat predicate; prisoners, peaceful contacts and fogged threats are excluded. Every raid warning primary action issues one existing authoritative horn; separate Look there never mobilizes. Existing group repel path retained and witnessed with real target IDs, adult response, child shelter and strict restore. Existing tactical/ordinary automatic simulation remains in place.
- A closed ledger no longer generates an invisible resident/field report. The disabled winter chip skips the duplicate reserve query. On a verified disposable 226-resident, 258-unit, 294-building input, 20 headless React static-markup passes reduced mean 24.99ms to 0.055ms and hidden markup 166,660 to 0 bytes; p95 32.71 to 0.213ms, serialized state/input unchanged. This measures only CPU component construction with other host activity, NOT a frame or renderer FPS. Diagnostic `scripts/diagnostics/closed-ledger-render-cost.mjs`.
- Ledger crop orders use the authoritative native/worker dispatcher, preserve existing finite samples, and close on an accepted order. Refusals stay visible by the action. Closing a ledger that paused a running village restores via the authoritative pause API, only in the original session; an already-paused village remains paused. Clicking a selected owned hall synchronizes local scope when it is already the active engine hall.
- 30/31 adjacent and new focused tests initially passed; the sole new test incorrectly expected English "Close" instead of unchanged "Return to the village"; corrected assertion 1/1, all 31 behaviors passing across runs. TypeScript PASS, local Vite build PASS, 3 main + 2 worker chunk smoke PASS. Tests use actual native Game and strict save round-trip; no visual or browser drag claim.
- Independent growth runner: current-main exact 4e0 matched synthetic baseline 226 -> 14 living, three actually near after one year; candidate b6de8d7 226 -> 16 -> 0 -> 0 over three years, extinction and 227 hunger deaths, 2/10 gate. REJECT candidate despite passing focused unit checks. Actual ready food collapsed despite substantial gross stock; analyze finite ration/kitchen and seasonal real processing rather than force birth or fake stock. Full candidate evidence retained in Library `libfile_4d0536c32d7c81918fac6aeaa0b87553`. Growth worker independently coordinated. Native baseline timing 83.83ms mean, 212.41ms p95 over collapsing population is not mature steady-state FPS. Separate last matched 675s baseline 180.65ms mean and 395.97ms p95. No rendering evidence here, owner reports 45 FPS at about 150 residents. Do not advance frozen 37/98.
- Design checklist: manual player-facing controls only, common existing native defense/crop rules remain for every society; enabled in ordinary new game, no new option/era material/art/control or top-level panel. Goals are avert actual threat and conduct existing experiment, exact finite input/actors, no new stock. Existing layout and actions retained; screen size/browser confirmation still pending. Player sees a daughter raid alert that sounds one horn and a seed order that starts work without extra dismissal. Source is tested; health/server/browser verification remain separate. No forced reload or save alteration.

## December 22, 13:21 ET — physical inter-town material delivery, not independent stores
- Exact GitHub main parent `5ae7c303f9a45c6b1854be7aa602e329e7f416c8` (tree `707dfd016343ef2192b96fe9b62399e2ec90cc6e`). No changes to visual kits, save schema, player input, or active local/server files. Independent runtime candidate `2f02bd0a5f37f875e63f52111a9f5e25e566f3bd` built and reviewed before integration.
- Optional raw wood/stone export now requires a real carrier in its home district, four physically present civilian adults (not merely assigned residents or active guards), adequate actual shared reserve, no local emergency and no outstanding unpaused source construction requirement for the same material. Explicit manual orders and already-dispatched finite cargo remain authoritative. Actual incoming/outgoing and sent/received amounts are disclosed in existing Town Hall > local stores, only when movement exists. These are physical movement records, not autonomous local raw inventory.
- Native controlled test moved ten real wood 524.50m in 108.8 simulated seconds, restored the same carrier/cargo/location mid-trip, credited destination and debited cargo exactly once on arrival, then returned home. Read-only stats do not change serialized state. Replay from release candidate: 9/9 (material/food/exchange/economy, lost recipient and strict restore); original candidate TypeScript, Vite and 5-chunk bundle smoke PASS. The initial strict fixture omitted zero cost fields; corrected fixture only, both original and replay green. No organic material export rate, separate raw store or mature sustained trade claim.
- Latest independently coordinated growth branch `ccca1e7` REJECT: unchanged synthetic 226-resident input, 1,800.37 sim seconds, 3,308 steps and three strict restores. End 88 living / 36 actually near halls, 145 hunger and one illness death, zero births, 18 actual completions, all nine halls standing but three with no nearby residents. Earlier experimental variants ended 38 and 67; no viable growth yet. Mean native step 107.94 ms, p95 207.21 ms (headless, collapsing population; 5.04x simulation/wall across measured step time, not FPS or fixed-load comparison). Paid work navigation starvation identified by independent runner; investigate bounded fair routing with strict custody, no fake supply or birth. Keep that branch separate, do not deploy. Frozen acceptance 37/98.
- Player action after the guarded local update: select a finished hall, open its Stores, and expand Material shipments when present. No new menu or art request. Actual local Mac release/health, live Lab browser, and rendering FPS unverified from cloud. Last owner-reported ~45 FPS at ~150 residents; minimum 30 target 60 not accepted for mature worlds. Preserve normal campaign and latest isolated Lab checkpoint; do not force refresh.

## December 22, 13:29 ET — bounded navigation field reuse
- Exact verified parent GitHub main `37f61297fc4494c05c3630b0f5faa1e778ba7225` tree `e0b950fd11a6dd9538dca56b3bcefc85e1754ee8` (local equivalent `137172ff8ea044eca129eacb5c5325446e2b7433`). Port only the previously measured cache-only runtime from `dff2f69`, not its rejected loop-unroll/rest candidates or old gameplay. Every society with existing flow routing benefits when goals thrash; no option/era/UI/save schema change. Keep eight live fields and every hot threshold, heap order, expansion limit, logical eviction, and exact path choice. Per-owner secondary pure-distance memo caps at 24 entries/32 MiB; recompute for changed grid/slope bytes, clear on revision/reset/disable; not serialized.
- Controlled actual mature native terrain (270 player, 292 living actors, 418 living buildings, 520x520 walk grid): 12 reachable walking-cell destinations near standing buildings, 132 crafted repeated route requests in each A-B-B-A arm, identical path/null and logical counters; 36 of 48 logical field builds reused in each candidate arm. Total leaf workload mean 1,105.16 -> 268.76 ms (75.7% less); build time 1,101.79 -> 267.35 ms. This is deliberately repeated requests, not organic simulation, renderer FPS or a population acceptance gate. Diagnostic `scripts/diagnostics/flow-eviction-cost.mjs`.
- Current-main unmodified-versus-candidate ABBA on same immutable synthetic mature checkpoint, 60 warm+180 measured fixed 1/30s steps per arm: exact initial/warm/final snapshot SHA, RNG seed/draws, strict save/restore. Mean step A77.32/B75.25 ms, mean arm p95 A138.43/B136.48 ms; speed1 headless advancement 0.431/0.443 sim s per measured wall s. Each arm did one logical build, zero live evictions and no relevant reuse; these modest timings are noise, **not** a demonstrated whole-game benefit. Previously tested older source witness 117/132 rebuilds avoided; current leaf proof establishes benefit specifically when eviction occurs.
- 9/10 focused tests pass; new memo tests 3/3, legal route/revision/native persisted-switch tests 6/6. One old 120-crowd test fails before and after identically: 19 logical builds / 474 hits / 333 misses / 0 evictions, A*18/flow14 arrivals, 67.8/101.5m mean distance, same assertion. No weakened expectation. Separate exact-route comparison 1,960 paths/nulls passes across weighted, blocked, thin, large grids and revisions. Existing old navigation congestion remains open; independent growth fairness experiment (actual finite paid carrier 0m -> 20.26m on saturated route budget) is separate, not integrated pending annual evidence.
- Keep actual browser/render FPS distinct. Local Chromium executable missing despite wrapper; no Mac access or browser verification possible here. No user screen, live save, local play server or release pointer affected. Owner last reported ~45 FPS at around 150 residents. Frozen gate count remains 37/98; mature minimum 30 / target 60 real rendered FPS not confirmed, sustainable daughter growth still fails.
- TypeScript PASS (direct Node compiler exit 0), isolated standalone local Vite config build PASS and actual five-chunk module-load smoke PASS after copying its local-play HTML to the usual index as the local publish path does. Sparse checkout omits large visual assets; no deployment or graphical verification. Generic Vite wrapper lacked PATH and first smoke used wrong output layout; corrected local standalone build and smoke, no bundler source change. All generated .vercel artifacts excluded from source commit.
