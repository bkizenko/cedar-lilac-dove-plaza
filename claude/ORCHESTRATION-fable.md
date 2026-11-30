# Hearthwild orchestration plan

Advisor pass, 2026-11-30. Base: `origin/main` at `eadaf4c`. Read-only on code; no tsc or tests were run for this doc.

## BLUF

- The bottleneck is verification, not agent count. Every helper queues for one lock on a 2-CPU box, the full 878-file suite has never finished there, and nothing has been seen in a browser. Adding helpers today adds waiting and rework, not output.
- Three changes raise throughput most: (1) move tsc, the full suite, the build and the headless tour to GitHub Actions; (2) workers push `wp/*` branches and one integrator owns merge, tsc and `main`; (3) workers stop running tsc at all.
- Keep this cloud session as the control plane. It already is Claude Code. Do not move control to the Mac: it has 8 GB, it must also run the game, and it sleeps. The Mac is the release and real-GPU test endpoint only.
- Run 6 workers + 1 integrator + 1 play-tester now; go to 10-12 workers only after CI is green and the integrator keeps up. Sonnet by default, Opus for hotspot and save work, Fable only for orchestration and design.
- Urgent and separate: the cloud disk is 94% full (2.9 GB free, about 40 worktrees). Clear it before the next wave or helpers will start failing mid-write.

## 1. The real bottleneck, ranked

| # | Constraint | Evidence | Fix |
|---|---|---|---|
| 1 | Verification is serial and incomplete | One `/tmp/hw.lock`; 40-file sample in `/home/claude/p05/results.tsv` averages 69 s per file including lock wait (median 44 s); `claude/KNOWN-FAILING-TESTS.md` covers 33 of 878 files; no browser run of anything since the 11-14 builds | CI does the heavy checks; box does targeted checks only |
| 2 | No browser evidence | `claude/status-2026-11-30-lanes-A-F.md`: "Not play-tested"; no `scripts/playtest/` on main yet | Tier 1 tour in CI, Tier 2 on the Mac, gate releases on them |
| 3 | Hotspot conflicts | Since 11-29: `sim.ts` in 7 commits, `scene/world.ts` 6, `persistence.ts` 6, `types.ts` 5, `engine.ts` 5, `Hud.tsx` 4, `engineDispatch.ts` 4. Each rebase forces another tsc under the lock | One integrator merges; workers never rebase onto main |
| 4 | Disk | `df`: 252 GB volume, 2.9 GB free; `/home/claude` holds 27 GB of worktrees | Remove merged worktrees; cap live worktrees at the wave size |
| 5 | Orchestrator attention | Six helper reports per wave land in one context | Integrator absorbs reports; orchestrator reads one batch summary |
| 6 | Usage | 82 points spendable (87 minus the 5 reserve). Not the binding limit yet; it becomes one if rework stays high | Section 5 |

### Changes, in order of payoff

1. **GitHub Actions gate.** Actions already works on this repo: `render-previews` runs completed there on 11-11, and that workflow already installs Chromium for Playwright. The repo is public. Add `.github/workflows/gate.yml` on pushes to `integration` and `wp/**`: job A `tsc --noEmit`; job B the 878 test files as a shard matrix (`--test-concurrency=4` per shard); job C `npm run build:dev`; job D the Tier 1 tour. Runner size, free minutes and the parallel-job cap on Boris's account are [UNVERIFIED]. Whether this session's token may push a file under `.github/workflows/` is [UNVERIFIED]; the proxy blocked the Actions permissions API but allowed `gh run list`. If the push is refused, the Mac session pushes that one file.
2. **Integrator owns typecheck and merge.** Workers push `wp/<id>` and stop. The integrator merges a batch into `integration` with `--no-ff`, runs tsc once for the batch, runs the smoke set, pushes. That turns one tsc per helper per rebase into one tsc per batch. No new tooling needed; start this even if CI slips.
3. **Workers run no tsc.** The test loader strips types, so a targeted test already catches syntax and import errors. Type errors surface at the integrator, which sends them back with the error text.
4. **Faster tsc for the integrator.** Probe three options once, under the lock, and keep the fastest that reports the same errors as plain tsc: `tsc --noEmit --incremental` with a kept build-info file (nothing uses it today; no `.tsbuildinfo` exists); `tsconfig.check.json` (src only, no `server`); the TypeScript 7 native compiler, which `scripts/tsc-diff.mjs` was already written to support. Speed gain on this repo is [UNVERIFIED] until probed. Plain tsc in CI stays the authority.
5. **Changed-files test selection.** `scripts/land-gate.sh` already picks tests by touched module name plus three save tests. Repoint its defaults (it still names `integration/2026-11-11`), drop its tsc line for worker use, and add `smoke-sim.test.mjs` and `game.test.mjs` to the fixed set. Do not build an import-graph selector: 562 of 878 test files load the sim, so a graph would select almost everything.
6. **Isolated environments per agent.** Probe `isolation: remote` with one trivial agent. If it works, each worker gets its own CPU and disk and the worker count can rise. Availability is [UNVERIFIED]; the plan must not depend on it.
7. **Skip:** project references (the 6.8k-line `sim.ts` makes that a refactor, not a config change) and esbuild checks (not installed; transpile-only checks add nothing the tests do not already give).

### Branch model

- `wp/<id>`: one per package, pushed by the worker. Never rebased by the worker after first push.
- `integration`: integrator only. Merges are `--no-ff`, so one revert removes one package.
- `main`: fast-forwarded from `integration` only when the gate is green. Still the branch Boris's game is built from, so "ship to main" holds.
- `rc-N` tags on `main`: what the Mac publishes.

## 2. Agents, models, package size

| Seat | Count | Model | Does |
|---|---|---|---|
| Orchestrator | 1 | Fable | Picks packages, writes briefs, reads batch summaries, keeps the ledger. Never reads helper transcripts |
| Integrator | 1 | Opus | Merges `wp/*` to `integration`, resolves hotspot conflicts, runs tsc and smoke, reads CI, reverts, fast-forwards `main`, tags RCs |
| Play-tester | 1 | Sonnet | Owns `scripts/playtest/**` and `claude/bugs/**`; adds tour stops; turns CI tour failures into bug files |
| Workers | 6 now; 10-12 after CI is green | see below | One package each |

Worker model by package type:

| Package type | Model |
|---|---|
| New leaf module plus its test; UI panel; tour stop; test repair; bug with a clear repro | Sonnet |
| Anything changing sim tick order, save shape or migration, pathing (bridges), performance, or a browser bug with no repro | Opus |
| Cross-system design (discovery model, empire abstraction, hotspot registry design) | Fable, as a short spec that Sonnet/Opus then build |

Relative usage cost per model is [UNVERIFIED]; the split follows Boris's stated wish to keep the most expensive model for the hardest work.

Package sizing rules:
- One new module, its test, and at most one hook-sized edit per hotspot file. More than three hotspot hooks or about eight touched files: split it.
- The brief names exact files, functions and line anchors, the acceptance test, and the tour stop. Exploration is the main token sink; previous helpers used 100-290k tokens each, and a tight brief should hold a package near the low end [UNVERIFIED].
- A package that needs a browser to verify is not closed by the worker. It closes when its tour stop passes.
- Worker count is capped by what the integrator can land, not by the box. If `wp/*` branches wait unmerged, stop spawning.

One enabling package, done once and serially before the big feature wave (Opus, after the CI full suite exists to catch breakage): turn the four hotspots into registries, so a new system adds a file and one registration line. Tick steps for `sim.ts`, save sections for `persistence.ts`, scene layers for `scene/world.ts`, commands for `engineDispatch.ts`. This removes most future conflicts. Skip it if the CI gate cannot be stood up; without a full suite the refactor is not safe.

## 3. Verification pipeline

| Gate | Who | Checks | On failure |
|---|---|---|---|
| G0 worker | Worker, on the box, under the lock | Its own test file(s) plus `land-gate` name-matched tests. No tsc | Fix before pushing `wp/*` |
| G1 integration | Integrator, then CI | Box: tsc once per batch, smoke set (`smoke-sim`, `v15-save`, `simulation-checkpoint-save`, `autosave-worker-payload`, `game`). CI: tsc, full suite shards, build, Tier 1 tour | One fix attempt; if still red, revert that package's merge and return it to its worker with the log |
| G2 main | Integrator | CI green against the baseline: no test fails that is not already in `KNOWN-FAILING-TESTS.md`; Tier 1 tour has no crash, no console error, save round-trip passes | `main` does not move |
| G3 release candidate | Mac | Build `rc-N`, publish, `/__hearthwild_health` names the release, Tier 2 tour on the real GPU | Crash or data loss: repoint `current` to the previous release, revert the offending merge. Lesser bugs: file and keep the release |

Rules:
- Never fix forward on `main`. Red means revert, then repair on the `wp/*` branch.
- The first full CI run replaces the partial baseline file. That finishes package 0.5 without using the box.
- Old saves must load (plan decision D8). Keep one saved game per published release under `scripts/fixtures/` and load every one in the smoke set.
- Tier 1 (CI, software GL) signs off function, console errors and saves. Tier 2 (Mac) signs off frame time and visuals. Neither substitutes for the other.
- "Live" means G3 passed. Visual items stay open until Boris confirms, per the ledger rule in the addendum.
- Bug rank drives the next wave: crash > data loss > blocked flow > wrong visual.

## 4. The Mac

- Role: release and Tier 2 only. It never edits `src/`. It commits only under `claude/bugs/**` and a release log, so it cannot conflict with workers.
- One heavy job at a time on the Mac (build or tour, not both). It is an 8 GB machine that also runs the game; a helper swarm there would starve both. The sandbox VM has 3.9 GB, so the build is the largest thing it should run.
- Trigger: a new `rc-N` tag on `main`. Sequence: fetch tag, `npm run build:dev`, copy to `.play/releases/<timestamp>`, retain assets, repoint `current` (use the `mv -fh` form from the handoff's publish gotchas), check health, run the tour in the app's browser pane, write the bug file, push it.
- Two ways to drive it; pick by what works: (a) the cloud orchestrator drives the Mac through the device tools and the browser pane, which keeps one control plane and needs no second session; (b) a local Claude Code session on the Mac polls for `rc-N` tags. Prefer (a). Use (b) if the browser pane cannot open `127.0.0.1:8086` from a cloud-driven session, which is [UNVERIFIED]. Both draw on the same weekly limit [UNVERIFIED].
- The Mac must be awake with the Claude app open for either. That is the one standing dependency on Boris's machine; record on the daily card whenever an RC waited for it.
- Keep the last two releases only; the Mac's disk was nearly full on 11-14.

## 5. Usage budget

Spendable: 82 points of the weekly limit. Reserve: 5, untouched.

Spend order and starting split (recalibrate after the first wave):

| Order | Work | Points |
|---|---|---|
| 1 | Pipeline: CI gate, integration branch, disk cleanup, tsc probe, harness finish | 8 |
| 2 | Publish current main, first Tier 1 and Tier 2 tours, fix crash / data-loss / blocked-flow bugs | 20 |
| 3 | Plan Phase 1 remainder (bridges 1.1, winter and Auto work 1.2, UI sweep 1.5) and the 11-16 items as tour stops | 12 |
| 4 | Plan Phase 2 (storage buffers, painted fields, exploration parties, loading screen) | 15 |
| 5 | Fuller existing ages, new resources per era (Boris's 11-30 priority) | 20 |
| 6 | Float for rework and reverts | 7 |

Stop lines, measured on the remaining weekly percentage:
- **15% left:** no new packages. Land or revert what is in flight.
- **9% left:** last RC published and toured; write the detailed handoff (lane status, open `wp/*` branches, exact commands), as the existing handoff file requires.
- **5% left:** stop. No agent runs.

How the orchestrator knows where it is: keep `claude/USAGE-LEDGER.md` with tokens per helper per wave. Whether this session can read the weekly percentage itself is [UNVERIFIED]. If it cannot, it needs one percentage reading after the first wave to convert tokens to points, then steers by the ledger with the 15% line as margin.

Cut first, in this order: Phase 4 scale work (big maps, Earth, donut, future eras); rulers, dynasties and quests; first-person reports and audience mode; the visual V1-V3 pass (it waits on Boris's review anyway); extra hull art; further Fable design docs. Never cut: the tour, publishing, the baseline, the handoff.

Efficiency rules that save the most usage: no worker rebases, no worker tsc, briefs with file anchors, Sonnet by default, and no package started without a named tour stop.

## 6. Control plane: recommendation

**Keep this cloud orchestrator as the control plane. Add GitHub Actions as the verification compute and the Mac as the release endpoint.**

| Option | For | Against |
|---|---|---|
| Cloud orchestrator (current) | Runs without the Mac; has the subagents, the project context and the memory; already holds the worktrees and the lock discipline | 2 CPUs, 8 GB, shared; cannot publish or use a real GPU |
| Claude Code on the Mac (terminal or desktop) as control plane | Native cores; can publish and open the game directly | 8 GB shared with the game; sleeps; disk pressure; Boris asked not to have his machine driven for each update; a swarm there would fight the build |
| Both as equal planners | None | Two planners racing on one backlog is how requests fell through before |

The compute gap in the cloud option is closed by CI, not by moving house. So the answer to "should it be in Claude Code?": it already is, in the cloud; keep it there, and use Claude Code on the Mac only as the release lane if the cloud session cannot drive the Mac itself.

## 7. First sequence for the orchestrator

1. Stop spawning. Let the in-flight packages (bridges 1.1, exploration parties rebuild, play-test harness) hand back.
2. Free disk: remove every worktree whose HEAD is already in `origin/main`; merge or drop `lane-K`, `lane-S`, `fix-banner`. Target well under 80% used.
3. Create `integration` from `main`. Update the handoff file: workers push `wp/<id>` only; integrator alone touches `integration` and `main`; workers run no tsc.
4. Spawn the integrator (Opus) with the G1/G2 rules from section 3.
5. Push `.github/workflows/gate.yml`. Confirm the push is accepted and a run starts. If refused, route that one file through the Mac and continue with step 6 on the box-only gate.
6. Take the first full CI run as the suite baseline; overwrite `claude/KNOWN-FAILING-TESTS.md`.
7. Run the tsc probe (plain, incremental, src-only config, native compiler) once under the lock; adopt the fastest that matches plain tsc.
8. Probe `isolation: remote` with one trivial agent; record the result in the handoff.
9. Land the play-test harness; wire it as CI job D.
10. Tag `rc-1` on current `main`. Mac: build, publish, health check, Tier 2 tour. First bug files land in `claude/bugs/`.
11. Start `claude/USAGE-LEDGER.md`; record the wave so far.
12. Spawn wave 1: six workers from the bug list (crash, data loss, blocked flow first), then Phase 1 remainder. Sonnet unless the table in section 2 says Opus.
13. After wave 1 lands: recalibrate the budget split, decide on the hotspot-registry package, and raise the worker count only if no `wp/*` branch waited on the integrator.

## Sources and limits

Read: repo at `28a7970` and `origin/main` at `eadaf4c` (`claude/COMPLETION-PLAN-fable.md`, `COMPLETION-PLAN-addendum.md`, `status-2026-11-30-lanes-A-F.md`, `KNOWN-FAILING-TESTS.md`, `HANDOFF-local-claude-code-2026-11-15.md`, `docs/parallel/AUTOPILOT.md`, `COORDINATION.md`, `ARCHITECTURE.md`, `package.json`, `tsconfig*.json`, `scripts/land-gate.sh`, `sweep-recent.sh`, `tsc-diff.mjs`, `tools/suite-slice.sh`, `.github/workflows/render-previews.yml`, git log, `gh run list`, `df`, `/home/claude/p05/results.tsv`). The Mac's 8 GB figure and Boris's cost and check-in preferences come from stored project notes, not the repo.

Not available: `claude/MASTER-BACKLOG-RECONCILED.md` (not in the repo yet) and `claude/HANDOFF-for-any-model-step-by-step.md` (project only). tsc run time was taken from the task brief, not measured. Every claim about Actions limits, token scopes, remote isolation, model cost and reading the usage percentage is marked [UNVERIFIED] above and is settled by the probes in section 7.
