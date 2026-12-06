# Hearthwild: audit of everything left (for ChatGPT / Codex), 2026-12-06 evening ET

**BLUF:** The game now starts on Boris's Mac, but only on the OLD build (`232190e`, release `2026-12-06T00-31-31-194Z`). Everything built since is unpublished and unseen by Boris: two hang/boot fixes (`d9c86de`, `d67e26a`) plus about 18 feature commits. The two blockers to fix first are (1) the Mac server losing permission to read published release files, and (2) proving the New game hang fix in a real browser before publishing. Nothing below is "done" until Boris sees it live (confirmed-by-Boris count: 0 for all work after `232190e`).

Boris's rules: finish everything; professional look and feel; "done" = he sees it live; message him only for live releases and blockers; no durations in plans; BLUF not executive summary; era-true colours; no new top-level buttons; every system applies to every society; unlocks by practice, no research resource; show raw command + exit status for any "fixed" claim; never weaken tests; report exact blockers.

Evidence labels: **[verified]** = seen by me with command output or screenshot this session; **[node-only]** = passed in node tests, not seen in a browser; **[unverified]** = a helper's claim or code reading only.

## 1. Current live state

| Item | State |
|---|---|
| Live build | `232190e`, release `2026-12-06T00-31-31-194Z`, shown in start-screen footer [verified, screenshot of start menu] |
| Kept releases on Mac | `2026-12-05T20-48-18-980Z`, `2026-12-06T19-41-59-527Z` (406a54d; hangs on Large/Hard New game; never serve it) |
| main HEAD | `d67e26a` (includes `d9c86de` naming-hang fix and boot-restore guard) |
| Built but not published | cloud build of `d9c86de` succeeded (exit 0); not published, not opened in a browser |
| Server | running after Boris's restart; his Chrome loaded the game and he is playing (screenshot at 16:41 ET shows Dawnfolk, Y2 Autumn) [verified] |

## 2. Blockers (do these first, in order)

### B1. Mac server cannot read published release files (recurring)
- Symptom: Boris's Chrome showed an unstyled page ("Preparing the valley…") or a blank tab; server log has tens of thousands of `EPERM: operation not permitted, open .../.play/releases/<rel>/static/...` from `scripts/play-server.mjs` (readFileSync) [verified, `grep -c EPERM server.log` = 43020 before restart].
- Likely cause [unverified]: releases extracted by the cloud helper's device shell are owned by a different uid with mode `-rw-------` / `drwx------`; I saw those modes on the live release. My `chmod -R` through that shell did not change them. A server restart cleared it once before and again today, so the permission state is intermittent.
- Local patch on Mac, NOT committed: `scripts/play-server.mjs` now wraps `readFileSync` in a 12-try retry for EPERM/EACCES/EBUSY/EAGAIN (backup at `/tmp/play-server.bak` in the device VM). It parsed (`node --check` ok) but was never shown to fix the failure.
- Needed: publish pipeline must produce files the server user can always read (publish from a Mac-side process, or fix modes after extract and verify with `ls -l` as the server user). Then commit the retry patch if still wanted.
- The Mac checkout has uncommitted changes: `git diff --stat` showed 18 files, 1693 insertions, 100725 deletions. Cause not investigated. Review before any pull.

### B2. New game hang at "Placing trees and animals" (build 406a54d)
- Helper report (ad6a876d20c8e23ee) [node-only]: root cause is `cultureGivenName` in `src/game/cultureNaming.ts` (people-phonology naming from `406a54d`). The retry loop never ended once a society used every spelling; seed 222 ran over 100 s before, 6.9 s after. Fixed in `d9c86de`. Gates run by the helper, each exit 0: `tsc --noEmit`, module-load-order, default-on, load-hang, yield-steps, par1-all-teams bit-identical, people-naming, culture-naming, new `naming-saturation.test.mjs`. Name tables diffed identical for existing ids.
- Not verified in headless Chrome with the fix or on the Mac. Required before publishing: build, publish to a NEW release folder, open it, New game on Large + Hard + Surprise map + Classic year, confirm it finishes, check console and page text for errors. Also test Continue and restart.
- Remaining start-speed work from the same report: after the fix `Game.reset` is still about 7 to 13 s in node. Ideas: apply the saved exact lake edge-bucket speed-up (`/tmp/sp-lake.patch` in the cloud box, untested), pre-warm the walk grid at the new sea level during world creation (first `game.step` is 0.9 to 1.7 s), loading-screen elapsed time and heartbeat, Continue boot is fully synchronous (`decodeGame` + `view.rebuild`), measure Continue and restart. Harness: `/tmp/sp/b.mjs` (cloud box, may vanish).

### B3. Boot restore guard (`d67e26a`) [node-only]
- Fixes: a save that cannot be restored no longer throws to the error screen; it is copied to kept slots (`dawn-of-empire-v17:kept:*`, index `dawn-of-empire-v17:kept-index`), verified by read-back, then the start screen shows "Restore failed: <reason>" with Try again. Hang marker in localStorage skips restore after a killed start. Saves over 60M characters are not auto-restored. "Raise the camp again" boots with skip-restore.
- Boris's screenshot (16:07) shows "Your saved village could not be restored… Raise the camp again" looping on the live OLD build. That loop is the old behaviour; `d67e26a` is the fix and is unpublished. Boris says he does not want the saved game. Interim workaround: open `http://localhost:8086` (separate storage).
- Helper gates all exit 0 (tsc, module-load-order, default-on, load-hang, boot-restore 4 tests, par1 bit-identical) but the final rebase onto `d9c86de` was not re-gated. Re-run gates on main.
- Known rough edge: if storage is full the kept copy cannot be written, the original stays, and autosave could overwrite the unreadable save. No guard added.

## 3. Unpublished work on main since `232190e` (none seen by Boris)
Commit list as in `claude/HANDOFF-chatgpt-2026-12-06.md` (406a54d edge/chunked render/names; 870cebe sliced New game/restart/load; af76271/0c2fa07/d52249c animals and megafauna; ab93dcb raiders set fires; 5f4cf5c/3fc7aea fictional peoples; e591f11 music; 12123e4 deeds/standings; b545658 quests; 5c3511d Hunt/Tame/Clear; 6c48ad3 favourite seeds; 3fa3658 town hall preview; dbca3b4 aisled halls; bcc7378 firefighting) plus `d9c86de` and `d67e26a`. Each added behaviour is behind an option in `FULL_HEARTHWILD_FLAGS` (`src/game/startOptions.ts`); seeded defaults stay bit-identical.
- Note: the live OLD build predates `3fc7aea`, so Boris's people on screen still use the old civ appearance mix. The European-type default only appears after a new publish.

## 4. UI audit: "is the left bar or anything outdated?" (from Boris's 16:41 screenshot)
- Left rail (`src/ui/hearth/parts.tsx`, nav "Village commands") is current code: minimise, Auto work, Workload %, Mark trees, Recall, Defense horn, Walk, Explore. It is not stale. Its icons are all 24 px lucide icons; Mark trees shows an axe that reads like a hammer at this size and sits next to the bottom bar's Build hammer (confusable). [verified from screenshot; icon identity from code]
- Defect: bottom-right buttons are clipped ("M…" for Map, "Journe…" for Journeys). Needs width or label fix at this window size.
- Clutter: the identical "minimise" arrows-in icon appears on six panels (top-left chip, left rail, speed bar twice, main bar, hint bar). Per DESIGN-PRINCIPLES a repeated unlabeled icon is a clash; differentiate or hide until hover.
- Top bar shows "Dawnfolk" (people name from the old build); header "Stone" chip is the age chip.
- Alerts 3, Realm badge 6: confirm these counts are meaningful and not stale.
- Run a full pass at 1280x720 and larger with screenshots (Lane 2 item 10).

## 5. Lanes of work (independent; each in its own git worktree; rebase onto `origin/main` before push)
Gates for every change: `npx tsc --noEmit`; `node --import ./scripts/game-loader.mjs --test scripts/<file>.test.mjs` for module-load-order, default-on, load-hang, yield-steps; `par1-all-teams.test.mjs --test-name-pattern=bit-identical`.

- **Lane A (defence, unfinished):** Boris: "people dont defend the village and die immediately." Helper was stopped mid-work. Its uncommitted work is saved on branch `wip/defence-reflex` (commit `49a61ae`, 13 files, 563 insertions; includes new `src/game/defenseReflex.ts` and `scripts/defend-reflex.test.mjs`; touches `defense.ts`, `raiders.ts`, `raidIntent.ts`, `rivalActivity.ts`, `sim.ts`, `hunting.ts`, `megafauna.ts`, option files). State [unverified]: not gated, not rebased, unknown whether it compiles. Review, finish, gate, merge.
- **Lane B (real-Mac game testing, highest value):** the 12-item matrix in `claude/HANDOFF-chatgpt-2026-12-06.md` Lane 2 (start sizes, restart, continue, frame rate, people look, animals, defence/raids, fire, building placement, UI, systems, long play). Each item: pass/fail, build stamp, steps, screenshot.
- **Lane C (sim and AI):** society mind slice 2 (housing, stores, guard, towers, methods, trade); rival wall rings stall; early raid scaling and warnings; rivals using sectional ships.
- **Lane D (ages and economy):** age-up by practice (no resource bill); a new resource each age; ages beyond Electric (Industrial era missing); copper runs out around 7000 s.
- **Lane E (visuals):** tree detail snap; mist shader unseen on a GPU; era-true palette follow-ups (sources Britannica/universities, not Wikipedia); sails, caravans, ruins; civ regions overlay; quest-site map markers; first-person polish.
- **Lane F (audio):** gathering music has never been heard by anyone; tune loudness, duck the score, cue when an instrument unlocks, check worker mode.
- **Lane G (ledger):** merge Nov 14 `claude/requirements-ledger.md` rows (B1-B35, N1-N6, U1-U15, G1-G22, V1-V4) into `claude/LEDGER.md`; 68 rows are marked NOT IN QUEUE.
- **Lane H (failing tests on main, cause unverified):** `ladder-e-industrial` 2, `plot-rendering` 2/3/6/7, `civ-skin` 3, `loaded-save-card`, `people-animation` run cycle, `rival-sea-exploration` 5, `sea-storms` 2, `coastal-trade` 1/5, `coastal-autonomous-profit` 1, `cattle-husbandry` 2-4, `pen-pasture` 2, `camp-animal-processing` 1/5, `wild-craft` 6, `horse-native` 1/3, `auto4-defence-growth` overflow storehouse. Triage each: stale test or real bug. Do not weaken a test to pass.
- **Lane I (Steam friend beta, last):** blocked on Boris: game name, trademark check, outside-business approval, Steamworks account. See `claude/STEAM-RELEASE-CHECKLIST.md`.

## 6. Open questions for Boris
- Does "a way to clear" (animal panel request) mean clearing brush, bushes and stumps from a painted area? Not built.
- Game name (blocks Steam only).
- Deletion approvals (Boris said ChatGPT would do these): `.play/codex-autopilot`, `.play/shipping-integration`, six unverified snapshot folders; leftover `.play/rel-staging/hwrel.part.*` (about 70 MB, undeletable without delete permission).
- Appearance: Boris wants European-featured people by default. Built as a default appearance with other looks selectable and no real-world origin labels (`3fc7aea`). I declined to hard-code excluding any group; ChatGPT should keep that design unless Boris asks otherwise.

## 7. Build and publish procedure
- Cloud build: `NODE_OPTIONS=--max-old-space-size=3200 flock /tmp/hw.lock npm run build:dev`, then `node scripts/play.mjs publish`. After building: `git checkout -- .vercel && git clean -fdq .vercel` (`.vercel/output` is tracked; never commit it).
- Transfer: tar | gzip | split into parts, `device_commit_files` to `.play/rel-staging/`, extract into `.play/releases/<stamp>`, then `ln -sfn <absolute path> next && (mv -T next current || mv -fh next current)` in `.play`. Rollback = repoint `current`.
- Before telling Boris it is live: load `http://127.0.0.1:8086/?t=<n>`, read page text for "Something went wrong", read console errors, take a screenshot of real Chrome, run a Large Hard New game to completion, confirm the footer build stamp equals the commit. If the server logs EPERM: `npm run play:stop`, `npm run play`.
- Chrome storage is per origin: `127.0.0.1:8086` and `localhost:8086` have separate saves.

## 8. Housekeeping
- Cloud box: disk about 92% full; about 50 `/home/claude/wt-*` worktrees (about 545 MB each); ask Boris before deleting any. They are not the source of truth; origin/main and `wip/defence-reflex` are.
- Mac disk was about 97% full (reported earlier).

## 9. Lessons
- Features were invisible because opt-in; everything is core now via `coreStartOptions`.
- Two bad publishes (React error 185; hanging New game). Cloud tests missed the second because it only appears in a real browser at Large scale with the full flag set. Never publish without the real-browser New game check.
- The cloud has no GPU; frame times from it show direction only.
- Cloud sessions can die from server restarts; commit and push often.
