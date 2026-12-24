# Hearthwild · Claude handoff · 22 December 2026

**Next campaign test.** Reproduce thirst beside a stream, then follow the same settlement through a raid and the next harvest. Keep the player's tab untouched. Use an isolated campaign in the main game. World tools affect the active save. No replay identifies the cause of the owner's last loss.

**Playable checkpoint** · GitHub 2458afcd · Mac f9e0c141 · [Play](http://127.0.0.1:8126/) · release 2026-12-23T00-57-47-114Z. Five chunks passed bundle smoke. Server logged the release switch.

## Physical armor requisition · 23 December

- Base `d366d0f990a64aa419d53a669fe32472057c40a5`. Selected residents/army can request existing armor or implicit finite sewing if there are insufficient spare pieces. The existing unpaid batch mechanism now also obtains cordage through actual precursor work, and reserve targets count genuine spare armor instead of the obsolete scalar item facade. Actual cache arrival is required. Active combat/guard/paid work is not interrupted; group assignment is bounded and revalidates authority/custody. Cancel from either request or unpaid craft order; finished/paid work stays real. No separate shield item or new civilization planner implemented.
- Design checklist: the underlying armor, collection and cost are shared; player uses one existing equipment-panel action, other societies may invoke the same collection primitive through their current brains (no rival-specific new autonomy). No new world option, unlock, color/model, resource or art. Gap is outstanding requests versus actual spares, paid and unpaid batches. Existing dock/selection panel only; details collapsed for multiple selected adults, no top-level control. Desktop overlap/browser unverified. Optional save fields; prior saves need no conversion. Player will see "Get armor" and the concrete waiting/collection state, with no need to discover the individual cache or recipe.
- Exact evidence: `node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/armor-requests.test.mjs scripts/player-recruitment.test.mjs scripts/command-gateway.test.mjs` → tests 18, pass 18, fail 0. Includes normal Game.step pickup, actual paid production and precursor, strict reload, competing claims, destroyed cache, orders during combat, cancel from request and craft panel. Armour-production suite earlier 12/14; two unchanged assertions reproduced exactly at untouched base (2.0004 vs 2; 0.0004 vs 0), no test weakened. TypeScript, isolated production build, five-chunk bundle smoke PASS (Node 24.24.0 isolated, Mac Node 22 unavailable). Remote main verified before publication; Mac port 8126 refused, no local release or browser verification. No new real mature FPS/throughput; frozen acceptance 37/98.
- Owner: logistics automatic/forgiving and reserved for extended campaigns; no additional burden on militia, guards, patrols or short neighbor raids. Victory improves morale; default thresholds generous, difficulty later. Dedicated scouts, finite ruin discoveries, staffed lookout outposts and physical explorer colonies remain on roadmap. Claude retains civ intelligence and visual work; first-person is a distinct persistent player character.

## Player recruitment and conquest decisions · 23 December

- Base `1ad9e3310b90883a7e0cab4eef5667e0ffccdfd5`. Existing barracks/stables controls now request an unpaid recruit through the authoritative native/worker command. An actual eligible adult walks to the building; payment and change of role occur only on completion. The queue reports missing inputs / waiting / walking / training, can cancel without wasting goods and resumes the same valid actor/progress on strict reload. Existing paid jobs are not reinterpreted. Riding-enabled worlds require an existing horse.
- Owner direction: **battle by default with local leaders**, contextual offers and meaningful surprise, not a collection of text-heavy strategy dialogs. Source inspection found rival surrender and eight terms already implemented; team 0 is explicitly skipped, so owned daughter towns cannot yet offer equivalent local terms. Resolve with Claude's leader/society ownership; preserve actual defenders, finite loot and custody, surrender without mandatory destruction, and continue play from other settlements after local defeat. First-person means a separate player person later.
- Verification (isolated checkout, Node 24.24.0; no access to Mac Node 22): `node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/player-recruitment.test.mjs scripts/ages-early-units.test.mjs scripts/command-gateway.test.mjs` → tests 14, pass 14, fail 0. Includes normal `Game.step` recruitment, actual reachable entrance, horse identity/custody, cancel, death and mid-training strict save/reload. Existing paused legacy selection test: tests 1, pass 1, fail 0. Broader 18-test run gave pass 17, fail 1: steel-edged blade damage assertion 32.64 vs 29.759999999999998; exact untouched base reproduced identical assertion (tests 1, fail 1), not weakened or fixed here. TypeScript PASS; isolated production Vite build PASS; bundle smoke 5 chunks, 0 failures including both workers. No local Mac release switched (checkout unavailable, port 8126 refused); no browser or FPS measurement.
- No mature FPS, campaign reload or full acceptance claim from this batch. Frozen acceptance remains 37/98; keep seasonal survival, five Year 100 seeds and before/after battle clips open.

## Player combat controls · 23 December

- Source base `6c51a54b80244bfac32cfd30f305206ba045bc2c`. Plain drag prioritizes owned fighters (including active militia) without removing worker, animal or raider-only inspection. Same-kind double-click is screen bounded; right-click orders actual visible targets on native and isolated worker paths, ground moves selected troops. One visible Attack-Move button uses the real formation/destination order, with Escape cancellation. Typed worker attack rejects foreign actors, duplicates, hidden/dead/friendly targets. No new animations, changes to combat damage, or Claude-owned files. Worker protocol retains its 128-person cap with a clear instruction.
- Raw focused regression: `node --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/player-combat-controls.test.mjs scripts/raid-selection-horn-witness.test.mjs scripts/formation-gating.test.mjs`: tests 9, pass 9, fail 0. TypeScript, isolated Vite production build and five-chunk bundle smoke passed. Broader keyboard suite: 19/20; unchanged speed test expects [2,1], current command emits [4,1]. Do not weaken the test. Actual frame/action latency, approach spacing/chase limits, hit/death feedback, counter readability and 10v10/40v40 before/after clips remain outstanding. No browser or local 8126 deployment witnessed from this cloud run.
- Before the ownership update: three-year seeded seasonal reload witnesses at head `6c51a54`: desert 34567, population 5→6→13→15, food 268.68, potable water 92.79 L, 13/13 strict seasonal saved-state comparisons, no hunger/thirst deaths; river valley 54321, 5→8→10→15, food 401.51, water 101.10 L, 13/13, one wildlife/one combat death, no hunger/thirst deaths. Headless throughput 32.80 and 20.57 simulated sec/host sec at 512×, not rendered FPS. No scheduled raid, not a Year 100 playtest. Separate water-source custody regression: captured well still supplied old team 24 L in both player and rival scenarios after reload (expected zero), including legacy source coordinates. Report/reconcile with Claude; no water code changed in this combat increment.
- Next: real combat clips and responsive tactical behavior before five Year 100 seeds and later-era changes. Bronze awaits owner's source document. Frozen audit remains 37/98. Last documented local release above is historical until live health verified.

### Player tactics follow-up · 23 December

- Base `1c05292dfd736d8dcf307ab52a92dc7bd4b3c963`. Right-click focus attack no longer initiates the unrelated raid/pillage loop. Player orders retain formation approach offsets, fan into distinct melee/ranged contact slots, stop chasing a retreating target 12 m from its original engagement position, then return to the saved rally or resume the original attack-move slot; no automatic acquisition of the just-abandoned target. The ordered player group holds on arrival; explicit Raid, horn, rival tactics and older saved orders retain their behavior. New optional saved order is structurally validated, and new orders clear it.
- Native focused suite `player-tactical-fighting`, `player-combat-controls`, `formation-gating`, `raid-selection-horn-witness`: **15 tests, pass 15, fail 0**. Actual native 10v10 / 40v40 controlled marching cases gave 10 / 40 distinct approach waypoints after 1 s of real combat executor advancement; synchronous order mutation 16.60 / 10.86 ms (not input-to-frame latency or rendered FPS). Native generated-terrain focus retreat reloaded and physically held at the saved rally; attack-move resumed without reacquiring its fleeing target; malformed orders rejected. First pursuit fixture used a transient flattened terrain but the original elevation regenerated on reload; corrected to a native generated-terrain arena, retaining the physical-return assertion. Typecheck, isolated Vite production build and 5-chunk bundle smoke passed. Additional save/default/legacy/checkpoint suite: 31 tests, pass 30, fail 1. The unchanged optional-building-field test deletes mandatory bridge geometry and fails identically on the unmodified base; seven historical save fixtures and all checkpoint protections passed. Never relax strict bridge geometry or the test.
- Before/after recording harness `scripts/diagnostics/player-tactical-record.mjs`: fixture-only strict saves validated 10+10 and 40+40 armies on actual seed terrain. Isolated browser launch attempted; `/usr/bin/chromium: exec: /usr/lib/chromium/chromium: not found` (exit 127), so no clips or rendered measurements exist. On a private Mac browser, build consecutive exact trees separately, start isolated loopback static servers (not owner port 8126), and pass BASE_URL AFTER_URL OUTPUT_DIR. Default Chrome channel or CHROMIUM_PATH override. Verify harness execution before counting evidence. No local play publication: integrated Mac checkout missing, Node 24 only, 8126 health connection refused. Frozen audit remains 37/98.
- Owner reports difficult armour/shields/horsemen, barracks training buttons failing, upper floors and wings not completing, and wants actual first-person play after the combat controls. Concrete code findings to investigate next: `enqueueTrain` charges resources before the executor reserves a resident; `updateTraining` waits until completion to find a completely free adult, refuses conversion when already above housing cap although it does not create a person, refunds coarse resources but not additional unit items, and assigns an adult possibly far from the barracks. `trainSelected` also lacks an owned-team check in its selected-building branch. `beginEraUpgrade` schedules renovation and ignores a failed builder-queue result; pending extensions/floors need clear available-crew/material/ground reasons and recovery, not pretend completion. These are source findings, not yet reproduced on owner's save. Next batch reserve and physically train available adults, surface full paid equipment/horse costs and blocked-state recovery; then enforce/verify reachable builder/material delivery and actual completion, visual/animation feedback coordinated with Claude. No acceptance claim on these requests yet.

## Raid recovery · matched replay

- [x] 2458afcd · Moderate casualties can work outside immediate danger during food crises. Healthy food and water workers can stay on task away from the fight when two armed responders are already engaging each attacker. A local group of four can fill gaps with moderately injured adults against one reachable attacker. Children and adults at or below quarter health are excluded from that relief group. History separates alarm shelter from routine rest or weather cover on new samples.
- [x] Normal Rapid, seed 123456, 512×, no grants or injected raiders. To isolate defense, both runs used the earlier water module from bf056212 and preceded kitchen recovery integration. The first four raid waves matched. At 5141 seconds both had 22 people and 18 adults below half health in shelter. At 5363 the original had 18 sheltered and zero food, versus 11 sheltered and 88 food. Original lost at 5532.5. Patched sample at 5538 had 21 people, two food and no sea raiders. At 5743 it had 20 people and 247 food. No single change within the defense patch has been isolated. 23 checks across shelter, horn, history and paid kitchen recovery passed with integrated code. Typecheck and local publish passed.
- [ ] Replay multiple seeds on the integrated release. Check risk to people sent back to work, winter recovery and repeat raids. The older build’s year 10 starvation is reproduced. The owner's year 35 downturn remains unexplained.

## Population decline · investigate with Claude

- [x] Menu → History, realm-wide village history and end screen. Select a year, inspect a metric or jump to the biggest within-year population drop. Annual points show the last reading. Up to 24 readings per year for 512 years, including ready and raw food, water, materials, shelter use, deaths and selected events. Earlier saves begin recording when resumed. Test data spans 180 Rapid years. Actual save round trip, corrupt optional history and final losses tested separately.
- [x] Mountain zoom now limits the lens adjustment at a ridge. Existing physical collision checks still apply. The key speed and pinch tests now expect the current 4× first step and current gesture sensitivity.
- [ ] Owner reported a Rapid game lasting 180 years, with declines around year 35. Exact cause unknown. A separate unattended Normal Rapid run on the old local build before short-stream integration (Node 22, scripts/first-raid-autonomy.mjs 123456 24600 --natural normal) lost in year 10. At 5090 s it had 22 people, 299 food and six sea raiders. At 5336 s the sample showed 21 people, 18 sheltered, one sea raider, zero food and 126 L. At 5533 s there were zero people, 107 L and 20 fatal hunger records since 5000 s. Inspect dependent share, wounded adults, actual active threat, accessible routes, time to stand down, food stocks and service interruptions. Food job assignments do not establish that anyone worked. Compare on the new release. Do not assume a single raider caused every death.
- [ ] For vertical cities, compare the scarce protected plot with a cheaper exposed one. Count raid losses, real gates and breaches, family rivalry, prestige, construction and congestion. A household might add a defensible floor, spend on a courtyard, move outside or fund a wall extension. Let falling risk or better access shift growth outward. Avoid an automatic height increase at a population or era threshold. Claude owns the choice logic.

## December 22 delivery checklist

- [x] [Building and city audit](BUILDING_AND_CITY_AUDIT_DEC22.md) · All 55 catalogue keys reviewed. Separate construction from use and natural uptake. Claude owns strategic decisions.
- [ ] Unify residential and structural heights before adding mixed uses. Reproduce the cart bridge exclusion failure. Compare a named bakery household on a river street with a dispersed settlement using the same budget.
- [x] 69226485 · Rival invasions muster during scouting and march on refusal or expiry. Cancel if unreachable before spending weapons. Trained troops take formation slots and disband at peace. Eleven invasion checks passed before formation changes, then three focused checks passed including truce cleanup. The campaign fixture sent 11 attackers and then 6 to the hall.
- [x] Automatic work retries funded, unstaffed bridges. Five bridge checks passed. Existing supplied rival combat ships can close and board. Fourteen naval and formation checks passed.
- [ ] Verify natural Hard campaigns produce trained armies and pitched battles. Check rival-to-rival declarations separately. Test AI planning a new crossing across disconnected banks.
- [ ] Build and crew rival fleets from real dock resources. Verify patrols, escorted merchant traffic and interdiction on an island seed. Expose recurring goods, destinations, delivery time and profit in one trade view. Verify deliveries change local inventories and shortages.
- [x] 4a0e6b42 · Scale conquest opening and escalation with shorter years. Normal rivals at war can attack a remembered rival hall. The player's hall retains its prior protections. Competence and society relations suites passed 23 checks.
- [x] 59fbdf3b · Show proposed trade quantities, minimum lots and cheaper equivalent offers. Collapse minting and production controls. Players can negotiate in parallel with separate destinations. Rivals can support extra outbound deals through markets. Pending stock cannot be promised twice. Two-destination reload and three sheet checks passed. Caravan test now uses pre-pressing villages to isolate stock conservation from cask production.
- [ ] Follow naturally occurring rival wars through siege, surrender, transfer and recovery in a real campaign. Check whether the player can see the reason for war and understand what changed without omniscient reports. Verify trade controls visually in a running settlement. Test caravan accounting alongside simultaneous production and exercise ongoing supply agreements, strategic imports and counteroffers. Remove actions without a clear player benefit.

- [x] 147d52ff · Release automatically called hunters after contact. Return borrowed weapons and resume civilian work without cancelling manual hunters. The controlled alarm test recovered all five automatic defenders and delivered food. Ownership survives reload. See scripts/auto-raid-guard.test.mjs.
- [x] 43e0455f and 59b11e6f · Add 256× and 512× to both speed menus and keyboard controls. Isolate particle randomness. One 192-slice headless comparison at 128×, 256× and 512× yielded 34.4, 46.6 and 62.7 simulated seconds per real second with equal time, food, water and population. These are throughput samples, not FPS or guaranteed rates.
- [x] c1082fd9 · New game defaults to fresh terrain seeds. Each of the four cards toggles climate independently of shape, size and explicit seeds. Checked all selector combinations in both orders. Generated, saved and reloaded desert climate on island terrain.
- [x] 9284d134 · Open Menu → World tools in the running campaign. Normal saves remain active. Commands cover supplies, weapons, healing, crops, construction, raids, travel, societies, relations, age, visibility and weather. Resize uses a protected checkpoint. Only opening a legacy save uses the old copy workflow. Two command tests passed.
- [x] a1d4fd7c · Emergency water staffing. Resting and loaded workers no longer count as available. Active trips still count. Regression went from zero of two needed stand-downs to two of two. A second test avoids unnecessary stand-downs.
- [x] d4cb6e98 · Field blocks. A blocked extension no longer stalls a small planting order. Compare both sides and split rows by soil. Try nearby alternatives when adjacent locations are unreachable. Tests cover paid adjacency with four seeds and large continuous fields. The settled town fixture now has the farming era unlocked.
- [x] d4cb6e98 · Rival societies can negotiate before war over a recorded grievance. They prioritize existing wars, avoid duplicate delegations, pay travel costs and require local contact. This does not sign treaties for the player.
- [x] Controlled 18 versus five, two Rapid years. Run Node 22 with --experimental-strip-types --import ./scripts/game-loader.mjs scripts/first-raid-autonomy.mjs 123456 1250 --attack hard. Replace hard with normal or --attack with --control. The first year runs naturally. Add workers to reach 18 at second 614, then insert four spearmen and one archer for attack runs only. No manual horn, food grants or healing. 512× sampling is approximate.

| Seed 123456 | Last observed clearance | Residents at second 1253 | Food | Water L |
|---|---:|---:|---:|---:|
| Normal with attack | 683 | 16 | 834 | 81 |
| Normal without added attack | — | 16 | 755 | 103 |
| Hard with attack | 819 | 16 | 420 | 102 |

Food rose after clearance in both attacks. One Hard attacker returned to camp and resumed patrol. The control had two combat deaths too, so other hostiles are a confounder. The Normal pair preceded the field and diplomacy patch. Hard had one unclassified death at second 479, before reinforcements.

- [ ] M3-08 and M3-15 remain open. Test naturally scheduled raids, the 24-attacker river case, actual food delivery, cold, accessible and blocked banks and first-contact casualties. Repeat Hard across seeds and harsher presets without adding residents. Trace the unclassified death. Confirm the civilian economy can recover over three full years.
- [ ] International diplomacy and AI independence. Give societies distinct interests and freedom to negotiate trade access, mutual defense, coalitions and territorial settlements. Show reasons, consequences and messenger progress. Preserve player control over commitments. Check connected working acreage in a natural crowded town and measure crops delivered per worker on each difficulty.
- [ ] Run a rendered worker session through save, reload, legacy import and protected resize. Verify each tool, speed retention and responsiveness. Exercise Huge terrain generation for all climates. The selector matrix alone does not prove every generator combination.

## Claude scope and source index

Read the [Game Design Handbook](GAME_DESIGN_HANDBOOK.md), [incentives plan](INCENTIVE_FIRST_MASTER_PLAN.md), [roadmap](IMPLEMENTATION_ROADMAP.md), [feature ledger](FEATURE_LEDGER.md), [era coverage](ERA_CAPABILITY_COVERAGE.md), [research](EXTERNAL_RESEARCH.md), [original task list](../ASTRA_BACKLOG.md), [implementation batches](FUTURE_IMPLEMENTATION.md) and [full backlog](parallel/FULL_GAME_BACKLOG.json). Keep the historical gates below separate from newer requests. Record a reproducer and release for each closure.

- [ ] Large campaign ideas remembered as the “OMG” list. Build from settlement specialization, craft reputation, gold and trade scarcity into rival civilizations that rise and fall, city-states, colonies, dynasties, factions, religions, water disputes, migrations, sea invasions, plagues, world wars, nuclear threats, optional zombies and environmental collapse. Give players warning and counterplay. Carry industrial power, wiring, networks and AI forward at playable population scales. No separate document titled OMG was located.
- [ ] Later desert farming research. Compare Moroccan and Saharan water management, Middle Eastern systems and Pueblo and US Southwest practices before designing discoverable improvements.
- [ ] Claude owns the visual overhaul and animations. Preserve the sunrise title, remove stray cyan paths at huts and hearths and building progress lines, and check HUD subtext at actual play scale. Test default Skoldar appearance, lighter town hall placement, combined bow, short sword and spear carriage, shelter and mass defense.

[First-release gates](#first-release-audit) · [December requests](#december-requests) · [Campaign roadmap](#campaign-roadmap) · [Remaining playtests](#remaining-playtests)

## Path to a playable release

**Current decision — keep testing.** The game has a playable local build. Sustained survival, recovery and frame rate are still unproven together. The first deliverable is one settlement that can run unattended through three years, survive a raid, grow and reload without intervention. The first full desktop release still requires Stone through Classical and all 98 gates below. Later eras and the seven campaign trials remain in scope after that release.

### Ship in this order

| Order | Player outcome | Evidence needed to check it off |
| --- | --- | --- |
| 1 · Saves | A campaign can be resumed after trading, combat and an update | Save and reopen at each season change, mid-caravan and mid-raid. Compare population, stores, cargo, game time, speed and camera. Preserve separate Lab and named saves. Simulate a failed write and verify the last good checkpoint survives. |
| 2 · Survival | An unattended village keeps drinking and making meals | Run three fixed seeds for three years with no grants, including a dry start and a stream. Record worst water and meal reserves, raw stock, carriers, starvation and thirst deaths by town. Reproduce any collapse from the last checkpoint before changing balance. |
| 3 · Defense | Residents fight, shelter and return to work | Repeat 18 vs 5 and the river raid below. Track first contact, time to disengage and first post-raid water delivery and meal. Fail on an idle wave, abandoned harvest or continuing emergency after recovery. |
| 4 · Responsiveness | The owner can play a mature town smoothly | On the target Mac, measure the same occupied view and camera sweep at 1× and 4× with workers, weather and a raid. Report FPS, 95th-percentile frame time and actual simulation speed. Floor 30 FPS, target 60. Stop competing builds during measurement. |
| 5 · Progression | A functioning daughter town trades with its parent and rivals through Classical | Trace an actual cargo, account for losses once, load during travel, verify local production and play through succession. Recheck the remaining M0–M5 items below and the packaged browser build. |

**Last documented audit** · M0 9/12 · M1 17/22 · M2 1/16 · M3 5/18 · M4 2/20 · M5 3/10. Total 37/98. The 61 remaining checks include features that exist but lack acceptance evidence. No completion date or effort percentage follows from that count.

### Next run and shipping record

- [x] Legacy captured-lamb recovery and strict saves (tested on 61eef1f, reconciled onto 5157d64): Claude initialized fleece for real wild births and repaired older missing wild fleece on decode. A previously captured wild-born sheep could still reject the entire save; strict writing also accepted absent wild fleece. Decode now initializes a zero ledger only for the known legacy missing field, including captured wild-born stock with the fauna/version evidence and birth before taming. Identity, pen, health, goods and original bytes stay unchanged; missing domestic-born or malformed ledgers remain rejected. Dirty current snapshots cannot emit autosave bytes. Five new native checks passed. Broader native suite 31/38, with all seven failures replayed on the exact unmodified 61eef1f parent at the same assertions (native sheep recall/capture, four older sheep-wool assertions and two population thresholds); these remain open rather than being suppressed. After the newer archive/import and relief-party changes, 15/15 focused lamb, archive and emergency defense checks passed on 5157d64. Reconciled again onto 1344fd26 (expanded campaign history): 9/9 lamb and campaign history checks passed, followed by another TypeScript/build/five-chunk smoke pass.
- [x] Repeatable seasonal checkpoint witness: `node --import ./scripts/game-loader.mjs scripts/campaign-seasonal-reloads.mjs 123456 3 island`. Full Auto, Normal Rapid, no supplied goods, healing or injected attackers. On 61eef1f plus the strict-save patch, 13/13 strict write → stored codec → decode → second strict write checkpoints from 0 to 1807.9 simulation seconds passed. Compared exact saved stocks, food/production ledgers, carrier cargo, fleece/fauna, history and relevant time settings plus world/entity digest. Yearly residents 5 → 7 → 16 → 25; finished buildings 0 → 6 → 26 → 38; ending food 464.13 (355.18 ready), water 140.23 L, cumulative 312 L delivered and 901.92 edible food produced; lowest sampled ready 48.83 and water 23.42 L, no recorded hunger/thirst deaths, one wildlife death and one scheduled raid wave. A naturally born wild sheep persisted. Headless step throughput 8.76 simulation s/host s, full script 244.57 s including reloads. Earlier base 86e34b8 gave 13/13 basic checkpoints, 5 → 8 → 11 → 24 residents and 12.61 sim s/host s; intervening gameplay changes and host variation prevent a performance-parity claim. Neither is mature FPS. Newer 5157d64 relief-party code was checked in focused tests, not replayed for three years. Repeat other terrain seeds, real occupied daughters, the year-10 and year-35 crises and the actual anonymized mature checkpoint when available. Latest integrated TypeScript check, isolated Vite client build and five-chunk bundle smoke passed (source-only Node 24, missing pre-existing atlas/medal/leather artwork in this checkout). The Mac, port 8126 and owner's browser are inaccessible. No player saves touched, no acceptance gate closed (37/98).

- [x] 8913f101 · Eleven targeted trade and save tests passed, including cargo protection, stale reference recovery and legacy quotes. TypeScript passed. A read-only export with 131 residents across five towns advanced three simulation seconds, saved and reopened with matching town records and the original intact. This was a separate campaign.
- [x] Reproduced a rival offering 20.670208790925358 food. Loading rejected the entire campaign at validCoastalTradeState. The cause was a fractional food reserve in tradeNeeds.ts. Construction costs were unrelated.
- [x] Cap proposals at the whole surplus. On decode only, expire matching uncommitted legacy food offers. Verified a new quote reload, two reloads of a repaired fixture, unchanged stocks and rejection of mismatched metadata. No claim of recovering the owner's earlier save.
- [x] Short-stream drinking water (tested on main 571b5b68): two/three-point streams previously had no bank anchors. Narrow wet courses now offer closer, dry, reachable collection banks; unknown player courses and dry metadata cannot create water. The same resolver serves rivals and settlement surveys. In an isolated 20-resident stream fixture (general Auto off), six physical trips delivered 144 L, including one saved and reloaded carrying 24 L. Over about 194 simulated seconds, 28.8 L was consumed and 115.2 L remained; no additional drinking shortage after first delivery, all 20 survived. Rival delivered 24 L. Two new tests initially failed, then both passed; final native water suite 25/25, TypeScript and isolated client build/five-chunk bundle smoke passed (Node 24 source checkout, omitted art assets). The campaign terrain witness, three-year survival, target Mac publication and browser FPS still need verification; no master-plan gate closed.
- [x] Post-raid paid-kitchen recovery (base aa8bd401, integrated and replayed on fa80af21 after Claude’s campaign history changes): maker death now records an actual interrupted batch; failed resume attempts no longer erase the legacy interruption reason. Urgent shared recovery uses the existing three-admission budget and faster retry while workers leave shelter, without overriding explicit Pause or repaying ingredients. Controlled winter fixture: 36 residents, 1,500 fish, zero prepared meals, actual alarm and eight deliberately imposed cook casualties. Parent resumed 0/8 paid kitchens within 4.1 s after clearance; candidate resumed 8/8, first delivery at 30.8 s, all eight delivered 96 cooked fish in 39.0 s, all 28 survivors alive, 86.27 ready and 1,162.74 raw remaining. Reload before clearance and again during recovery; one manual pause and stationed worker preserved. Rival replacement cooks delivered 36 meals in 44.4 s from three previously paid batches. Broad native suite 48/50: two non-food production-ownership failures (shared actor unload and Explore unload) reproduced identically on exact base; 7/7 replay against latest history/death/save code, TypeScript and isolated client/five-chunk smoke passed. Not a natural raid or three-year proof; no Mac deployment, real rendering measurement or gate change. Existing owner report of decline and separate Rapid year-10 starvation remain open.
- [x] Seasonal crew recovery (source base 52e3698a, after Claude's matched fifth-raid recovery): one shared Auto/Food advisor field planner now fills actual free row places within the existing district and global budgets. A returning loaded farmer still counts toward the crew; local pauses, reserved orders, released-worker cooldowns and reachable approaches are respected. Already-planted late-summer crops remain tendable after the sowing deadline; in autumn a starving idle food hand or unsuccessful automated search can take a ripe row without recalling a working forager. Matched controlled Rapid year-end fixture, 12 starting residents, 300 standing crop units (600 sheaves), 12 usable rows, 54 simulated seconds spanning winter with strict reload at 18 seconds: parent peaked at one farmer, 160 deposited at reload and 360 total; candidate peaked at four, 440 deposited at reload and all 600 delivered with matching harvested count. All initial residents survived and population ended at 13. Classic late-summer fixture: tended fraction 0 -> 0.264, no new late sowing, strict reload and physical autumn delivery. 41/41 native regressions across seasonal crews, paid meals, emergency shelter, food guard, manual field work, physical/worker cargo and rival farming; TypeScript and isolated Vite/five-chunk bundle smoke passed. Source-only Node 24 environment lacks the target Mac and omitted art assets (known unresolved atlas/medal/leather references); no local publication, player-save access or actual FPS claim. These controlled fixtures do not establish natural multi-year growth; frozen audit stays 37/98. Compare multiple integrated Normal Rapid seeds across three years, include actual meal/water routes and raid recovery before broader tuning.
- [ ] Start with the mature campaign checkpoint that failed, if available. Run scripts/mature-town-witness.mjs on a disposable export. Trace tradeNeeds offers before each round trip. If the checkpoint is unavailable use the seeded fixture and continue the unattended survival trial. Never commit a player save.
- [x] Committed fractional rival food compatibility (source based on 7ac8d1f4): strict writes and reloads preserve 20.670208790925358 food exchanged for 12 wood through loading, outbound, paid return and completion, with exact fish/bread lots, physical carriers and receipts. Cancellation, hostile turnback and carrier death retain escrow or dropped goods; forged quotes and cargo mirrors still reject. Twenty focused native regressions passed, TypeScript passed, isolated client build and five-chunk bundle smoke passed (art assets excluded from this source-only checkout). No owner-save replay, Mac publication or browser acceptance verified.
- [ ] Verify the guarded update and the previously failing actual campaign, then reproduce stream-water collection, post-raid food processing and the unattended three-year trial. Never disable validation to get past a failed load. No acceptance-gate change.

The existing Continue Hearthwild development task was re-enabled hourly on December 22. A scheduled start does not prove delivery. Each run should leave the commit, local release, checks passed or failed, and the next failing case here. If GitHub and Mac histories differ, compare file contents and never force-push. Keep the working sun title, no teal strokes or progress strips. Use one heavy process at a time. The 5% usage target cannot be confirmed when account metering is unavailable.

## First three reproductions

1. Start 20 people with 18 beds, stocked food, armed militia and an accessible stream. Repeat with a blocked bank and with no usable water. Track potable stock, distance, assigned collectors, deposits, consumption, missed drinks and deaths per town. Click the HUD droplet → Collect water. Verify workers resume their previous jobs. Save halfway and compare causes after reload.
2. Compare those runs to a well-housed control. Trace civicLife.ts and domesticUnrest.ts. The heart can show local contentment or empire calm. A reading of 50% alone proves neither abandonment nor death. Check the 70 unrest threshold, 120 seconds sustained and 90-second repeats. Separate deaths from departures. Show the biggest local pressures and a corrective action before clashes. Tune recovery if a supplied town spirals.
3. Run 18 residents against five raiders, then a 24-attacker wave across a river. Record available adults, who armed, who fled and why, first contact, losses by cause and time back to water, harvest and cooking. Repeat through winter at normal and high speed. Fail on an idle attacking group, stranded carrier or unresolved mobilization. Check the 409 autumn and ec1 mature-meals reports against current code before attributing their results to this build.

## December requests

Checked items describe the tested behavior or a specific code change. Unchecked items include partial work. Commit IDs below refer to GitHub.

- [x] 0f62e7bf · Town Hall uses medium timber placement on wet ground. Skoldar setup says “white”. The skin palette was unchanged. See people-choice and slope-tiers.
- [x] 71f1c481 and 09f2a5fb · Normal, 4×, 8×, 16×, 32× and More for 48×, 64×, 128×. Keyboard and resume support. Short seasons of 2½ or 5 minutes at normal speed. See sim-speed and year-length.
- [x] 1c4fb03d · Preserve all five sizes across all four valley presets in either selection order. Test generation separately.
- [x] 409bd2d3 and 2aae5ebc · Nearby defenders rush, vulnerable residents seek safety, refused surrender no longer holds the attack, scouts turn back and blocked store approaches retry. Controlled 24 versus 28 reached combat on both sides.
- [x] 9bec8b1b · Local armed guards respond without a horn and return afterward. Eligible responders can fetch nearby weapons. All 18 posted spearmen responded in the controlled test. In a separate flat 18 versus 5 trial four armed themselves and all 18 survived. Terrain and actual households can change the outcome.
- [x] Arm adults at a stocked store issues a bow, spear and short sword together when available. Range switching, inventory cost, load, save, return and drops covered by full-weapon-kit and weapon-cargo.
- [x] 1c4fb03d and 2aae5ebc · Scouts and smaller raids use side notices. Auto mode suppresses crisis dialogs. Manual major warnings include attacks of at least 12 and at least a third of residents, or half suffering a survival crisis.
- [x] 1c4fb03d and e7045792 · Hungry militia can return to work. At least 20% with hunger at 60 or more triggers urgent food work even with raw reserves. Accessible forage and ripe fruit get priority. Fuel crews, protected jobs and direct orders can limit turnout. See food-guard-starvation and crisis-recovery.
- [ ] Compare time to the first edible serving from cooking, gathering, fishing and harvesting. Measure how many eligible people actually switch. Test 1,500 raw and zero ready meals after a raid. Show both counts on inspection.
- [x] 21c64d0f · Removed ready, carried and per-minute HUD subtext. Added Water and Collect water. Zero residents ends play even with a standing hall. Summary includes season, year, age, population, resources and recorded causes.
- [x] Death history saves up to 128 groups in five-minute simulation windows. Combat, age, thirst, cold, hunger and unrest are instrumented. Unknown losses stay unconfirmed.
- [ ] Add missing causes including disease. Account for departures separately. Verify the final death, history and statistics survive reload. Explain stability and rebalance after the controlled test above.
- [x] 31184fa2 · Below three minutes of drinking water, eligible militia can collect water even with adequate food. Avoid new routine arming during scarcity. Keep standing guards and active defense. Four collapse-water tests passed.
- [x] dc42612f · Limited unrest from low reserves when people have eaten. HUD explains bed deficits and distinguishes local contentment from realm unrest. Older navigation can borrow a locked carrier at critical water. 24 checks passed.
- [x] 90f1c5ee · Save & update appears on a newer local build. Automatic updates still wait for inactivity and a verified save. Seven update checks passed.
- [x] 2415e628 · Restored Dawn Valley sun and plain title. Verified on 8126. Keep this screen and remove the forest wordmark from future revisions.
- [x] eb6b3dee · Removed VillageActivityLayer from WorldView. This drew the two teal strokes and building progress strips. Keep work progress inside panels. Hut trim was already changed.
- [x] Water panel splits jars and cisterns and shows remaining normal-speed time. Fatal combat no longer triggers a thirst banner. Seven collapse/water tests, two death tests and the cistern reserve test passed.
- [ ] Verify finished and destroyed cistern readouts, actual hearth work and frame times in play. The HUD test suite was interrupted due to heavy Mac load. Run builds and tests serially and avoid competing with live play.
- [ ] Later, research Moroccan, Saharan, Middle Eastern, Pueblo and other Southwest water management before choosing learnable desert improvements. Measure baseline desert yields first.

## Campaign roadmap

Use the December Game Design Handbook with INCENTIVE_FIRST_MASTER_PLAN.md, IMPLEMENTATION_ROADMAP.md, FEATURE_LEDGER.md and ERA_CAPABILITY_COVERAGE.md in the integrated checkout. Retain the full catalogue in parallel/FULL_GAME_BACKLOG.json. The following campaign trials extend beyond the frozen gates.

- [x] 0 · Prior ledger observed Pine Strait, a named fishing report, journal and recipe controls. Original adaptive score implemented.
- [ ] 0 · Check the first minute and first evening on the target Mac. Players should see the next useful action, choose a workshop and preserve food through rain.
- [ ] 1 · The last grain boat. Trace reserved fish from departure to eating, compare salt with drying, interrupt and reroute, reload at sea and repeat with a rival. Prevent double spending.
- [ ] 2 · A house remembers. Carry maker, craft quality and workshop tradition through apprenticeship and migration. Preserve origin when language changes. Show family and town obligations in conflict.
- [ ] 3 · Who owns the fleet? Play two successions with stewards, port charters and alliances. A dispute must affect escorts, prices and a crossing.
- [ ] 4 · Two bad winters. Compare diversified and dependent towns under grain failure, care demands and water disputes. Trace refugees and reopen a lost route.
- [ ] 5 · A league at war. Demonstrate pact escalation and prevention, frontage, siege, supplied garrisons, workshop losses, resistance and reparations.
- [ ] 6 · World continuity. Test pandemic, ecosystem failure, world war, nuclear crisis and opt-in zombies with early warning, intervention, distant simulation, aftermath and reload. Keep speculative rules out of historical saves.

## Remaining playtests

Keep earlier requests below until verified end to end. Preserve existing gameplay and Claude's art. Use the repository reference library before adding dependencies.

### Release and stability

- [ ] Maintain one local campaign with integrated World tools. Check the launcher, live version indicator, save before reload, interrupted updates, recovery and rollback. Never replace a newer village with an older checkpoint. Keep named campaigns, rotating backups and backward compatibility. Reproduce the reported corrupt save.
- [ ] Keep small map choices and in-place map reduction. Verify camera and speed survive updates, pauses, map expansion and saves. Test Normal, 4×, 8×, 16× and 32× in real play.
- [ ] Benchmark 30 FPS minimum and 60 target across population, multiple towns, zoom, raids, rain and speed changes. Cull rendering and animation beyond visibility while simulating distant societies consistently. Check navigation capacity, stuck recovery, and camera changes across fog.
- [ ] Keep tested incremental pushes, restart-safe task tracking and the requested 5% usage reserve. Check research findings against actual implementation.

### Playable village first

- [ ] Test incoming raids on real coastlines, rivers, gates, farms and outlying towns. Track approach, breach, combat, loot, withdrawal and return to jobs. Test a 24-person raid and a saved mid-raid reload. Check for idle bands outside town, including rival and camp dispatches.
- [ ] Verify automatic local defense, finite weapons and tools, noncombatant flight or shelter, unified horn and repel, drag selection, attack box, direct orders, commanders, formations, optional first-person command, surrender, capture, ransom, forced labor, integration, lethal outcomes, burning vs occupation.
- [ ] Balance hearth ignition, rain suppression, assignment and pathing of bucket crews, burning crops and rubble removal.
- [ ] Make raw food, meals, spoilage, pantry access and cooking capacity agree. Test full automation through winter with abundant raw food and zero prepared meals. Monitor hunger, fuel, warming, clothing, deaths, growth and pioneer departures over several years.
- [ ] Explain seed access, farming knowledge, fertility near rivers, irrigation and fertilizer. Separate terraces from field placement. Test snapping, harvest, threshing, milling, cooking, drying and food distribution between towns.
- [ ] Distinguish pen search from direct single/group capture. Test reachable capture, shepherds, grazing, pig feed, cold, breeding from one pair, worthwhile yields, wild populations and disease from crowding or animals.
- [ ] Unify clothing and show missing inputs, warmth in °C and cold-death warnings. Check starting clothes, wool, hides, leather, tree bast, fibre and tailoring.
- [ ] Test central production orders, multiple slots, repeat and minimum reserves, 25% tool maintenance, implicit subcomponents, smelting, charcoal, copper, iron gear, kiln, clay, carts, early stone mining, indoor work and scrolling. Fix false full stores and unloading beside capacity.
- [ ] Give player commands priority. Test 90° rotation, forgiving placement, building upgrades, vertical multi-story expansion, house occupancy, trail wear and decay, inns and route services. Verify first-person bridges and camera over hills.

### Expansion and interface

- [ ] Scouts forage, hunt, fish, camp, return when low, report resources and propose distant viable colonies. Allow dispatch and map selection. Test autonomous construction, productive daughter towns, immigration defaults, local production, empire totals, shipments, specialization, imports, taxes, levies and distance discontent.
- [ ] Show every town hall, settlement cycling and map key. Simplify HUD, notices, council advisers, expeditions and tutorials. Keep decisions actionable without modal queues or empty-adult dead ends. Show exact tool benefits and production blockers. Verify audio mute, horn, placement, mining, woodcutting and civilization music.
- [ ] Individual aptitudes, practice, decay, superior goods, gold and trade value. Verify trade after contact, visitor inventory and interaction options, regional goods, people, clothing, weapons, livestock, beer and pottery.
- [ ] Rival societies must grow independently, compete, replace fallen powers and retain population, supplies, trade, armies, technology, politics and disease across discovery. Include languages, diplomacy, houses, dynasties, factions, secession and city-states.
- [ ] Restore era-appropriate mills and buildings. Review vineyard and olive gates and timber lookout. Progress by practice, experiment, trade and copying. Test obsolete technology, industrial resources, electricity, networks, AI, ships, bases and later space progression without unrealistic population gates.
- [ ] World events include water disputes, scarcity, migration, religion, plague, sea peoples, world wars, nuclear crises, zombies and environmental collapse. Review season pacing, quests, achievements, Earth map and naming.
- [ ] Coordinate with Claude on oversized storage squares, building styles, biome materials, vegetation, clothing, weather, water, leader screens and animation. Keep gameplay fixes independent of the visual overhaul.

### Additional checks

- [ ] Confirm Classic, short and fastest seasons across saved campaigns. Check actual simulation throughput at 48× through 512× and generate Huge after each preset.
- [ ] Check automatic welcome for settlers, distant founding on a chosen map location, empire extraction without requiring capital self-sufficiency, at least one competitive peer and replacement after collapse.
- [ ] Test mouse-free play, map camera height over hills, animal and raider box selection, discoverable mining by clicking stone, grass quality settings and reliable mute. Keep council advisers inside council.
- [ ] Preserve early caves and huts, biome-specific building materials, Iron Age watermills and later windmills. Check meaningful knowledge experiments, adoption, obsolescence and practical late-era pacing.

### Release procedure

Run from the integrated checkout under Node 22. Use the relevant focused suites and a separate campaign copy. Record seed, branch, speed, population, causes, frame times and failures. Commit only reviewed files. Publish incrementally and compare the running release with .play/current. Verify a durable save before accepting an update. Keep private saves out of Git. Preserve the requested 5% usage reserve where metering is available.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{collapse-water,water-commands,death-cause,crisis-recovery,food-guard-starvation,auto-defence,full-weapon-kit}.test.mjs
node node_modules/typescript/bin/tsc --noEmit
node scripts/local-publish.mjs
readlink .play/current
```

## First-release audit

Stone through Classical desktop · hearthwild-first-release-gates-v1 · 37 of 98 previously verified, 61 awaiting acceptance. These are historical results from RELEASE_PROGRESS.json. December tests above do not automatically close broader gates. Evidence keys refer to that file. Keep the denominator fixed.


### M0

- [x] **M0-01** Gather/job-assignment physical actor eligibility gives one rejection reason and bounded actor assessments (batch1)
- [x] **M0-02** Direct gather/drill interruption preserves already-paid transport progress and material charges (batch1, batch4)
- [x] **M0-03** Atomic reservation contract rejects partial claims and competing migrated actor ownership (batch2)
- [x] **M0-04** Migrated tree workers share physical workplace slots and reconstruct ownership after save/load (batch2)
- [x] **M0-05** Paid transport projects survive maker reassignment/death and resume on a replacement without repayment (batch4)
- [x] **M0-06** Construction interruption and paid-work resumption use a single actor/project owner (preservationOwnershipPerformance)
- [ ] **M0-07** Gathering, construction, hauling and all crafting executors use coordinated atomic goods/capacity reservations
- [ ] **M0-08** Transport journeys, husbandry, expeditions and captivity migrate through the shared ownership contract
- [ ] **M0-09** Versioned simulation RNG and timestamped commands reproduce new-game outcomes across replay/save
- [x] **M0-10** Command execution latency, blocked time, stealing and reservation failures are measured beyond eligibility (commandDominationNativeBuilt20261112)
- [x] **M0-11** Priority and recall changes conserve full-handed cargo, escrow and paid construction across interruption (m0Integrated20261102)
- [x] **M0-12** Full M0 integrated scenario passes direct override/recall/construction/paid-work resumption without repair (m0Integrated20261102)

### M1

- [x] **M1-01** Default player and rivals start as unbuilt camps with finite possessions and no automatic pen (batch2)
- [x] **M1-02** Goods physically reach a reachable camp before credit; recall/save never duplicates cargo (batch2)
- [x] **M1-03** Losing a hall preserves a living society and its usable supply anchor (batch2)
- [x] **M1-04** Emergency occupants reach real entrances, respect capacity and become exposed when shelter is destroyed (batch3)
- [ ] **M1-05** All six difficulty profiles centrally control abundance/climate/provisions/pressure with explicit advantages
- [x] **M1-06** Water collection traverses a discovered physical bank and returns finite cargo through interruption/save (batch4)
- [x] **M1-07** Cold consumes real stored fuel and shelter/fire benefits affect measured gradual exposure (batch4)
- [x] **M1-08** Desktop needs panel/ledger show actual reserves, physical-action availability and one disabled reason (batch4)
- [x] **M1-09** Rest, shelter, clothing, tool wear and repair form a viable survival production loop (survivalMaintenance20261102, sheepWoolSailingNov11)
- [x] **M1-10** Tracking, hunting, carcass handling and wildlife hazards provide meaningful finite food (expandedPlayableNov2)
- [x] **M1-11** Fishing uses actual reachable freshwater/coastal banks with physically returned catches (bankFishing20261102)
- [x] **M1-12** Early animals require real capture, food and care rather than automatic initial gifts (materialsPastureDefense, sheepWoolSailingNov11)
- [x] **M1-13** Seed-funded expandable farms follow contours and support soil/fallow/preservation/milling decisions (contourFood20261102)
- [ ] **M1-14** Food attention, local depletion/regrowth and warned hazards produce choices without broken labor
- [x] **M1-15** Every map has mandatory hills/valleys/rivers/lakes; substantial landmasses have coherent drainage and reachable uplands (v18c4b-published)
- [ ] **M1-16** Every map contains all required landscape families with organic forms and varied prominence
- [x] **M1-17** Scenic scores expose geographic components and choose an above-average viable start when feasible (batch1)
- [x] **M1-18** New terrain supports dry roots/foundations, freshwater access and prospectable mountain approaches (v18c4b-published)
- [x] **M1-19** Water/cold neglect produces visible warnings and grace before gradual harm; legacy needs rules persist (batch4)
- [x] **M1-20** Current Normal default-conflict unbuilt-camp scenario survives first winter with water/fuel/food/defense and no repair (v14winter)
- [ ] **M1-21** Every map contains at least eight substantial ecological regions with measured coverage, coherent moisture/soil/climate transitions and matching resources
- [ ] **M1-22** Biome presentation uses distinct grass/forest forms, wetland reeds, desert scrub and alpine vegetation with dry placement and bounded detail tiers

### M2

- [ ] **M2-01** Societies compare feasible bounded local-AI alternatives using explicit needs/costs/risks and reasons
- [ ] **M2-02** Committed strategic plans reserve resources and use hysteresis/interruption rules
- [ ] **M2-03** Rivals develop from finite camps, scout and specialize without recurring resource gifts
- [x] **M2-04** Two rivals independently complete profitable physical trade through shared rules (autonomousUsefulTradeNov1)
- [ ] **M2-05** Two rivals compete/fight, negotiate a treaty and recover through the same society systems
- [ ] **M2-06** Directed society-pair ledger stores incidents/trust/grievances/agreements/dependencies/claims
- [ ] **M2-07** Information travels through observation/envoys/routes; unknown actions do not generate remote knowledge
- [ ] **M2-08** Claims have defended cores/fading influence and witnessed extraction/settlement incidents
- [ ] **M2-09** Warnings/compensation/transit denial/embargo/eviction precede proportionate escalation when appropriate
- [ ] **M2-10** Wealth creates learned opportunities/risks while safer geography and defense can deter or redirect attacks
- [ ] **M2-11** Arrivals, refugees, departures, aging, families and leadership preserve community identity
- [ ] **M2-12** Shortages and failed obligations cause warned gradual collapse, abandonment and possible refounding
- [ ] **M2-13** Leadership succession retains agreements, grievances and community histories
- [ ] **M2-14** Inhabited-world start runs bounded recorded prehistory and discloses asymmetry
- [ ] **M2-15** Rival growth/investment/plan completion/recovery outcomes are measured on fixed and holdout worlds
- [ ] **M2-16** Full M2 chapter links surplus, wider access, exposed routes and independent society decisions

### M3

- [x] **M3-01** Boat/port deliveries carry actual people/cargo through boarding, travel, unloading and save/load (coastalDeliveryNov1, sheepWoolSailingNov11)
- [ ] **M3-02** Caravan/depot/pack-animal routes scale capacity with actual equipment and escort obligations
- [ ] **M3-03** Markets consolidate known offers/contracts/cargo/storage with measurable handling/search benefit
- [ ] **M3-04** Shipment interruption and interception conserve cargo/equipment and measure profitability/reliability/loss
- [ ] **M3-05** Roads/bridges/canals/trenches require real work and bounded terrain/navigation updates
- [ ] **M3-06** Husbandry breeding/feed/products and pack transport connect to real expedition/trade needs (sheepWoolSailingNov11)
- [ ] **M3-07** Contested access and extraction support physical transit agreements, escorts or route abandonment
- [ ] **M3-08** Raids prepare/approach/contact/loot/withdraw; defense can deter them without automatic larger spawns
- [ ] **M3-09** Finite looting can succeed without compulsory burning and counts only physically returned goods
- [x] **M3-10** Contextual capture/surrender preserves existing people and requires physical escort, custody and needs (oct31gateaudit)
- [x] **M3-11** Intact local occupation requires present control/garrison and preserves building/person/project identities (oct31gateaudit, occupationProductionRegressionNov2, atomicCommunityHandoverNov3)
- [x] **M3-12** Domination/vassalage uses local leverage and real continuing obligations rather than remote instant transfers (commandDominationNativeBuilt20261112)
- [x] **M3-13** Withdrawal/release returns surviving actors and possessions and updates local control/custody (commandDominationNativeBuilt20261112)
- [ ] **M3-14** Negotiated aftermath preserves incidents, compensation, agreements and witnessed conflict knowledge
- [ ] **M3-15** Raids report actual casualties/loot/retreat and residents resume appropriate civilian work
- [ ] **M3-16** Captivity includes guard cost, injury/resistance/escape, ransom/exchange, integration and organized revolt
- [ ] **M3-17** Militia/formations/basic siege and staffed maintained walls protect actual approaches with era-correct gear
- [ ] **M3-18** Full M3 delivery/interception/defense/loot-withdrawal/negotiated-aftermath scenario passes with saves

### M4

- [x] **M4-01** Need-driven discoveries show observation/sample, performed experiment, demonstrated production and adoption (oct31gateaudit)
- [x] **M4-02** Residents/players prioritize meaningful practical experiments with evidence and readable blocked reasons (oct31gateaudit)
- [ ] **M4-03** Teaching/successors/artifacts/records spread demonstrated techniques through learning/trade/migration
- [ ] **M4-04** Bronze/Iron/Classical advancement keeps 50/75/100 population plus practices/institutions/sustainable unspent reserves
- [ ] **M4-05** Small specialized societies remain competitive through trade and techniques without matching every population threshold
- [ ] **M4-06** Households request support and respond to needs/unequal burdens/allegiance without arbitrary order refusal
- [ ] **M4-07** Political complexity grows with population/diversity/distance/power and has warned negotiation/unrest stages
- [ ] **M4-08** Leaders propose projects/agreements/commitments with legitimacy and continuity consequences
- [ ] **M4-09** Council/ritual/learning/administrative institutions perform actual coordination/participation/training/delegation
- [ ] **M4-10** Practical metallurgy/material production covers garments/pottery/charcoal/copper/tin/bronze/iron with wear/workplaces
- [ ] **M4-11** Four construction families have distinct homes/stores/workshops/civic/defense silhouettes and learned diffusion
- [ ] **M4-12** Player sandstone/plaster/courtyard/waterworks city develops maintained prosperity before selective ornament
- [ ] **M4-13** Dense neighborhoods/work yards/cargo/construction and era-appropriate residents visibly reflect real activity
- [ ] **M4-14** Compact desktop controls expose all buildable structures and knowledge-accurate political/resource/logistics minimap layers
- [ ] **M4-15** Instrumental activity/culture/era music and spatial rate-limited work/combat sounds remain readable
- [ ] **M4-16** Prosperity victory completes in a dedicated connected scenario and offers continuation
- [ ] **M4-17** Commerce victory completes in a dedicated connected scenario and offers continuation
- [ ] **M4-18** Dominion victory completes in a dedicated connected scenario without compulsory extinction/destruction
- [ ] **M4-19** Knowledge victory completes through demonstrated techniques and a dedicated connected scenario
- [ ] **M4-20** Legacy victory completes with bounded nonrepeatable era achievements, identity/history and continuation

### M5

- [ ] **M5-01** Complete current Stone-through-Classical campaign passes all required release scenarios without command repair
- [x] **M5-02** Published baseline migration checks preserve historical terrain hashes and camp/needs/paid-project saves (batch1, batch2, batch4)
- [x] **M5-03** Latest release candidate passes typecheck/build and clean development/production desktop interactions (expandedPlayableNov2)
- [ ] **M5-04** New map gallery passes close/middle/wide same-landscape, overcast, water/fall/cliff/dune/route/contour-farm review
- [ ] **M5-05** Actual physical geometry agrees with depicted surfaces, farms, water, dry placement and navigation
- [ ] **M5-06** M1 MacBook Air 8GB desktop target meets median <=33ms and p95 <=50ms at 100 visible residents/60 buildings
- [x] **M5-07** Separate 240-300-total-resident stress profile reports CPU/navigation/render/memory and full-pipeline costs (finalMatureProfileNov2)
- [ ] **M5-08** Major mechanics expose named parameters/units/reasons/outcomes and meaningful-decision/chapter metrics
- [ ] **M5-09** Fixed regression and rotating holdout scenarios improve intended outcomes without conservation/save regressions
- [ ] **M5-10** Packaged published first release preserves saves/preview/later-era content and records exact evidence/remaining expansion scope
