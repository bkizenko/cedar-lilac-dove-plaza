# Hearthwild completion plan

Planner pass, 2026-11-30. Base: `origin/main` at `28a7970`. Read-only on code.

## BLUF

- The game is mostly built and mostly unseen. The last release recorded in the repo was built from `a8e02192`; main is 235 commits past it, and none of that has been played in a browser. Play-testing debt, not missing features, is the main risk.
- Phase 0 is therefore not new features: publish current main, stand up a browser play-test lane, and kill the save-snapshot hitch. Feature work starts only when the game loads, runs and saves cleanly.
- Truly unbuilt and still wanted: consuming the smoke/light work cues, real per-building storage buffers, work-tool repair UI, free-form painted fields, loading screen, exploration parties, fuller ages. Year length, first-person, tutorial, trade map picker and rival ability spread are already on main and only need play-testing.
- Defer: eras past Renaissance and planets, maps above 2080, Earth map, donut map. They need a nav-grid, fog-grid and regional-tier rewrite that would stall everything else.
- Limit of this pass: the project docs (status-2026-11-30, backlog, ledger, requests-*) could not be opened from this session. The inventory below is verified against the repo only; rows that depend on those docs are marked [UNVERIFIED].

## 1. What "done" means for Boris

1. He refreshes the game at `127.0.0.1:8086` and the feature is there. No manual step from him, nobody driving his desktop.
2. It works when he uses it the way a player would: start a new village, play through the seasons, save, reload, keep playing. No crash, no "Save is damaged", no stall.
3. Every request he made is either visibly in the game, or listed in section 6 as cut/deferred with his yes.
4. A feature counts as done only after a browser play-test pass on the published build. Green unit tests alone do not count; that rule is what was missing so far.

## 2. Verified inventory

Status key: **PT** = built and play-tested by Boris; **B** = built, tests exist, not play-tested; **NB** = not built. Nothing merged after the 11-14 builds has evidence of a Boris play-test, so no post-11-14 row is PT.

| Area | Status | Evidence |
|---|---|---|
| Core village loop (gather, build, food, seasons, HUD "Hearth") | PT for the 11-14 state; B for everything since | Boris play-test notes through 11-14 (memory); `claude/MASTER-checklist-2026-11-15.md` "Live" list |
| Published build vs main | Last recorded release `2026-11-15T08-41-20` from `a8e02192`; main is 235 commits ahead. Whether a later publish happened is [UNVERIFIED] | MASTER checklist "Update 2"; `git rev-list --count a8e02192..origin/main` |
| Year length options for new games | B | `calendarPacing.ts` `YEAR_LENGTH_PRESETS`, `WorldSetup.tsx:75`, `scripts/year-length.test.mjs`, commits `3abdb7c`, `b6e91aa` |
| Rivals with a range of ability, rival-on-rival annexation | B | `rivalCompetence.ts`, commit `755d4e8`, `scripts/rival-competence-balance.mjs`. Checklist notes "rivals reaching Bronze reliably" and hall conquest were not proven as of 11-15; current state [UNVERIFIED] |
| First-person (walk, possess a villager, orders at crosshair) | B | `firstPerson.ts`, `firstPersonActions.ts`, `FirstPersonOverlay.tsx`, commits `eb6f0cb`, `6d13814`. Reports, audience hall, eye-level art fixes: NB |
| Tutorial mode | B | `tutorial.ts`, `TutorialCard.tsx`, commit `cb83f00` |
| Trade: coins, expedition panel, regional goods, map destination picker, willing migrants | B | `ExpeditionPanel.tsx` + `expeditionPicker.ts` + `WorldMinimap.tsx:25`, `scripts/trade2-picker.test.mjs`, `willingMigrants.ts` (`f0e716b`), commit `b0d0668` |
| Exploration parties | NB on main | Only in unmerged commit `8b5d448` (worktree `wt-P20`, adds `explorationParties.ts`). Its picker and migrant parts were redone on main, so the commit cannot be merged as is |
| Bridges | B; Boris's "bridge does not work" report not reproduced | `scripts/bridge-real-path.test.mjs` (walk, haul, on generated terrain), `crossings.ts`, `bridgeWorkApproach.ts`, deck art `97d442b`. Never seen working in a browser |
| Ferries | B as a boat class ("River ferry") with a boarding test; no ferry-crossing building or player flow found | `boatClasses.ts:7`, `bridge-real-path.test.mjs:35` |
| Clay (pottery, containers, frozen-ground rule) | B | `pottery.ts`, `containers.ts`, commit `28a7970`. What the open "clay" complaint is: [UNVERIFIED], lives in the project status doc |
| Winter idling / Auto work | Open by design choice: new villages start with Auto work off, residents on hold | `sim.ts:514` (`autoWorkEnabled=false` for current worlds), `sim.ts:793` |
| Fields: drag, snap, multi-field drag | B | `plots.ts`, `fieldArea.ts`, `fieldSnap.ts`, `engine.ts:331` |
| Free-form painted fields | NB | No paint/brush/polygon field code in `src` |
| Work poses per building | B | `workPose.ts` pose table, commit `00766d8` |
| Smoke/light work cues on buildings | NB (data only) | `workPose.ts` defines `cue: smoke/glow`; nothing in `src/scene` or `src/ui` reads it |
| Per-building storage buffers | NB (capacity number and report only) | `buildingTraits.ts:73` `localStoreCapacity`, read only by `craftSiteReport.ts`; no stock is held per building |
| Craftable work tools (axe, pick, hook, spear, net) | B in sim | `workTools.ts`, commit `28a7970` |
| Work-tool repair UI | NB | No `src/ui` file references `workTools`; only farm tools have `FarmToolRepairControls.tsx` |
| Ship hull art | Partial: three procedural hull classes; larger designs exist in the dock UI | `scene/hullFleet.ts`, `scene/hullSizes.ts`, commit `e6d76bd`. Whether larger designs have matching 3D hulls: [UNVERIFIED] |
| Military, governance, conquest, wonders | B | MASTER checklist updates 1-2; commit `e6d76bd`. Panels "not yet seen rendered" per checklist |
| Animals, pens, capture, snares, health/water fouling | B | commits `8ae2c86`, `109e735`, `95d7c20`, `e9b110b` |
| Save/load | B, with one unresolved Boris error | Checklist: "Save is damaged" never reproduced; several validator bugs fixed since (`f0a0d76`, `b7489e4`, `8fa390a`) |
| Performance | Known hitch, not profiled in a browser | `claude/PERF-recommendations.md`: about 1 MB snapshot encoded on the main thread on a timer (`engine.ts` `saveAcc>18`), per-frame array passes in `world.ts`, tree refresh |
| Test suite health | [UNVERIFIED] | 878 test files; a known-failing list sits in `claude/HANDOFF-local-claude-code-2026-11-15.md`; no fresh full run seen |
| Loading screen | NB | No loading component in `src/ui` or `src/routes` |
| Game name | Undecided | `__root.tsx` says "Hearthwild", `README.md` says "Dawn of Empire"; plan doc proposed "Longhearth" |
| Ages Bronze to Renaissance feel thin | NB (content) | `claude/PLAN-future-2026-11-15.md` BLUF 2 and section 6 |
| Eras past Renaissance, planets | NB | No `FINAL_AGE`, no planet code |
| Maps above 2080, Earth map, donut map | NB | `WORLD_SIZES` fixed; nav grid 520 and fog grid 192 are fixed size (`PLAN-future` BLUF 3) |
| Stray unmerged work | `lane-K` (5 commits, test fixes), `lane-S` (1), `fix-banner` (1), `wt-P19` rival commits (superseded by `755d4e8`), `wt-P18` (superseded) | `git log --all --not origin/main` |

## 3. Gaps ranked by player impact

Biggest risks first.

1. **Play-testing debt.** 235 commits unplayed. Expect a pile of small breakages (panels that never rendered, flows that pass in Node and fail with real input). Until this is paid down, every other status in this doc is a guess.
2. **Crashes, hitches, saves.** Main-thread save snapshot on a timer; tab crashes unexplained; "Save is damaged" unreproduced. A game that stutters or loses a village fails the definition of done regardless of features.
3. **Bridges and crossings.** Boris saw them fail; tests say they pass. Only a browser repro settles it.
4. **Winter idling.** With Auto work off by default a new player watches people stand still. First impression problem.
5. **Publish gap.** Features sit on main and never reach his game. Publishing runs only on the Mac.
6. Buildings that look alive: smoke/light cues unconsumed.
7. Storage buffers per building (stock visibly at the workplace, less hauling confusion).
8. Work-tool repair UI (tools now break; no way to see or fix it).
9. Free-form painted fields.
10. Exploration parties.
11. Loading screen; name.
12. Ship hull art for larger designs.
13. Fuller Bronze-to-Renaissance ages.
14. First-person polish (eye-level art, reports).
15. Big maps, Earth, donut, future eras, planets.

## 4. Phased plan

Rules for every package (WP):
- One helper, one worktree, one WP. New logic goes in the WP's own files. The four hotspot files (`sim.ts`, `engine.ts`, `scene/world.ts`, `persistence.ts`) get hook-sized edits only, and each phase names one WP as owner of each hotspot; others send their hook to that owner.
- New saved fields are optional and validated; old saves must load.
- A WP is closed by: targeted tests green, `tsc` clean, and where marked **[BROWSER]**, a pass from the play-test lane on the published build.
- Push procedure and known-failing list: `claude/HANDOFF-local-claude-code-2026-11-15.md`.

### The play-test lane (runs through every phase; takes one of the six seats)

Two tiers, same checklist:
- **Tier 1, cloud, on every push:** headless Chromium via the Playwright already in the repo (`scripts/browser-smoke.mjs`; software GL as in `tools/render-preview`). Drives the real build through `window.__engine` (`engine.ts:401`) and real clicks/keys. Slow frames are fine; this tier checks function, console errors and save round-trips, not frame rate.
- **Tier 2, Mac, after every publish:** the browser pane built into the Claude app on the Mac opens `127.0.0.1:8086`, plays the scripted tour on the real GPU, records frame time and screenshots. This is the only tier that can sign off performance and visuals.
- **Scripted tour (the acceptance backbone):** new world on each year length; place hall; fields; first harvest; winter; build a bridge and send a hauler across; dock and boat; craft a tool and wear it out; meet a neighbour, trade, send an expedition with a map pick; trigger a raid from the Test lab; first-person in and out; tutorial start; save, reload, continue; then leave it running at top speed through several in-game years.
- **Output:** one bug file per run in `claude/bugs/` (steps, screenshot, console, seed, commit), ranked crash > data loss > blocked flow > wrong visual. Feature helpers pull bugs for their own file area first.

### Phase 0: see the game (blocks everything)

| WP | Work | Files | Acceptance |
|---|---|---|---|
| 0.1 Publish | Publish current main to 8086; make publish a single command; write the published commit into a version file the game shows | `scripts/play*.mjs`, release scripts | Refresh shows the new commit id. Runs on the Mac, see decision D1 |
| 0.2 Play-test harness | Build Tier 1 tour and bug-file format; first full tour of main | `scripts/playtest/**` (new), `claude/bugs/**` | Tour runs end to end or files a bug at each stop |
| 0.3 Save hitch | Move snapshot encode off the frame: typed-array trees, encode only changed sections, or chunk the work across frames | `autosave*.ts`, `autosavePayload.ts`; owner of `persistence.ts` this phase | No single frame blocked by a save in a Tier 2 trace **[BROWSER]** |
| 0.4 Frame passes | One pass per sim tick for unit/building counts; slower tree refresh on Low and Medium | owner of `scene/world.ts` this phase, `biomeSceneLayer.ts` | Tier 2 frame-time trace before/after on the same save **[BROWSER]** |
| 0.5 Suite baseline | Full test run, fresh failing list, fix or quarantine; merge or drop `lane-K`, `lane-S`, `fix-banner` | `scripts/**` tests only | A current known-failing list in the repo; stray branches resolved |
| 0.6 Soak and save | Long top-speed run in a real browser; measure save size growth; reproduce or close "Save is damaged" | diagnostics only, `scripts/diagnostics/**` | Report with sizes per state key; no crash, or a bug with a repro |

### Phase 1: fix what the first tour finds, plus the known first-impression gaps

Depends on Phase 0. Bugs from the tour take priority over the list below inside each area.

| WP | Work | Files | Acceptance |
|---|---|---|---|
| 1.1 Bridges and ferries | Reproduce in browser on three seeds; fix; make ferry crossing a clear player action or remove the label | `crossings.ts`, `transport.ts`, `bridgeWorkApproach.ts`, `boat*.ts` | Tour stop "hauler crosses bridge" passes on three seeds **[BROWSER]** |
| 1.2 Winter and Auto work | Per decision D2: Auto work on by default, or a first-run prompt; no resident stands on hold in winter without a stated reason | `villageWorkload.ts`, `idleWhy.ts`, `QuietSeasonCue.tsx`, one hook in `sim.ts` (owner) | New village, no input: everyone has work or a visible reason **[BROWSER]** |
| 1.3 Work cues | Scene reads `workPose` cue: chimney smoke and window glow while someone works inside; off when idle; capped by graphics tier | `src/scene/workCueLayer.ts` (new), hook via 0.4's `world.ts` owner | Working forge smokes, idle one does not **[BROWSER]** |
| 1.4 Tool repair UI | Show each work tool's wear on the resident and store cards; repair/replace order; alert when a class runs out | `src/ui/WorkToolControls.tsx` (new), `workTools.ts`, `playerToolUpkeep.ts` | Wear a tool out in the tour, repair from the card **[BROWSER]** |
| 1.5 UI sweep | Open every panel added since 11-15 (military, governance, council, wonders, expedition, coins, pens) and fix render/overflow/escape bugs | `src/ui/**` except files owned by 1.4 | Each panel opens, scrolls, closes with Escape, no console error **[BROWSER]** |
| 1.6 Play-test lane | Re-run tour after each merge; Tier 2 after each publish | as above | Bug count per run trends to zero for crash and blocked-flow classes |

### Phase 2: finish the wanted features

Depends on Phase 1 closing crash and blocked-flow bugs.

| WP | Work | Files | Acceptance |
|---|---|---|---|
| 2.1 Storage buffers | Workplaces hold their own inputs/outputs up to `localStoreCapacity`; haulers fill and empty; goods conserved; optional save field | `buildingStores.ts` (new), `craftSiteReport.ts`, `production.ts`; owner of `sim.ts` and `persistence.ts` | Conservation test; building card shows held stock; old save loads **[BROWSER]** |
| 2.2 Painted fields | Brush-paint a field outline; reuse trim and fertility rules; rectangle drag stays | `fieldPaint.ts` (new), `fieldArea.ts`, `plots.ts`, `scene/fieldSurface.ts`, `PlotControls.tsx`; owner of `engine.ts` input | Paint an L-shaped field, sow, harvest **[BROWSER]** |
| 2.3 Exploration parties | Rebuild from `8b5d448` on current main, reusing the existing picker; per decision D3 | `explorationParties.ts` (new), `src/ui/hearth/explorationParties.tsx` (new) | Send a party to a map pick; it returns with revealed ground **[BROWSER]** |
| 2.4 Hull art | One distinct 3D hull per ship design the dock offers | `scene/hullFleet.ts`, `scene/hullSizes.ts` | Each design visibly different at the dock **[BROWSER]** |
| 2.5 Loading screen and name | Progress screen for world generation and load; apply the chosen name to display strings only (never the save key) | `src/routes/**`, `src/ui/LoadingScreen.tsx` (new), `GameApp.tsx` | Screen shows from click to first frame; old saves still load **[BROWSER]** |
| 2.6 Play-test lane | Adds tour stops for 2.1 to 2.5; balance pass on year lengths and rival ability (does a strong rival actually dominate?) | harness, `scripts/rival-competence-balance.mjs` | Written verdict per year length and per ability tier |

### Phase 3: depth

Depends on Phase 2. Six seats: four ages, one first-person, one play-test.

| WP | Work | Files | Acceptance |
|---|---|---|---|
| 3.1 to 3.4 Fuller ages | One vertical slice per age (Bronze incl. tin, Iron, Classical, Medieval/Renaissance): one new resource pressure, one building chain, one unit, one rival behaviour. Follows `PLAN-future` section 6 | One new module per age plus its rows in `constants.ts`; 3.1 owns `constants.ts` merges | Scripted run reaches the age and uses the new chain; rivals do too **[BROWSER]** |
| 3.5 First-person polish | Eye-level fixes (ground cover near-fade, door reveals, near people), per decision D5 | `firstPerson*.ts`, scene near-LOD files | Walk a village loop at eye level with no see-through or clipping **[BROWSER]** |
| 3.6 Play-test lane | Full tour on a mid-game village in every age | harness | Release-candidate report |

### Phase 4: scale (only on Boris's yes, decision D6)

Strictly ordered, each blocks the next: sizes as data → windowed nav grid and proportional fog grid → renderer on terrain chunks → regional tier for far villages → bigger sizes → donut preset → Earth window → `FINAL_AGE` refactor → Industrial onward → planets. This is not six-way parallel; the first three all cut through `sim.ts` and `world.ts`.

## 5. Decisions needed from Boris

| # | Question | Recommended default |
|---|---|---|
| D1 | Publishing needs your Mac. May a Claude session on the Mac publish and run the browser-pane tour on its own whenever main changes? (It uses the app's own browser pane, not your desktop.) | Yes |
| D2 | Auto work for a new village: on by default? | Yes, on |
| D3 | Exploration parties: build them (redone on current main)? | Yes |
| D4 | Name: keep "Hearthwild", or switch to "Longhearth"? | Keep Hearthwild; revisit before any public release |
| D5 | First-person: is today's walk/possess enough for now, with only eye-level fixes later? | Yes |
| D6 | Big maps, Earth, donut, future eras, planets: defer until Phases 0 to 3 pass play-test? | Yes, defer |
| D7 | Ferries: a real crossing you place, or drop ferries and keep bridges plus boats? | Drop; bridges plus boats |
| D8 | Old saves from before this push: OK to break them if a fix needs it? | No; keep loading them |

## 6. Cut or defer

- **Defer to Phase 4:** maps above 2080, Earth map, donut map, eras past Renaissance, planets.
- **Defer:** first-person reports and audience hall, ride-along; tutorial expansion beyond what is on main; seasonal music scores; Vitruvius city ideas.
- **Cut unless Boris objects:** ferry as a separate crossing building (D7); the simulation Worker experiment (parked already; the save hitch gets fixed without it); mobile sizing work (he said desktop only); merging `8b5d448`, `wt-P18`, `wt-P19` as they stand (superseded on main).
- **Stop doing:** shipping features on unit tests alone, and logging work as done before it is published and toured.

## Sources and limits

Read: repo at `28a7970` (`claude/MASTER-checklist-2026-11-15.md`, `claude/HANDOFF-local-claude-code-2026-11-15.md`, `claude/PLAN-future-2026-11-15.md`, `claude/PLAN-longer-seasons-2026-11-15.md`, `claude/PERF-recommendations.md`, `claude/requests-2026-11-15-local.md`, git log, `src/game`, `src/ui`, `src/scene`, `scripts`). Not read (no project access from this session): `status-2026-11-30-lanes-A-F.md`, `requests-2026-11-16-backlog.md`, `requirements-ledger.md`, `completion-plan-and-context.md`, `future-backlog-2026-11-13.md`, `HANDOFF-for-any-model-step-by-step.md`, all project `requests-*.md`. Before helpers start, someone with project access should diff section 2 against the 11-30 status doc and the requirements ledger and add any request this inventory misses.
