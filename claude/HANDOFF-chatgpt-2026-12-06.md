# HANDOFF to ChatGPT (Codex): Hearthwild, 2026-12-06 afternoon ET

**BLUF:** Hearthwild is a browser village/RTS sim (repo `bkizenko/cedar-lilac-dove-plaza`, played at `http://127.0.0.1:8086` on Boris's Mac). Main is far ahead of what Boris can run: the live build is `2026-12-06T00-31-31-194Z` from main `232190e` (rolled back). The next build `2026-12-06T19-41-59-527Z` (main `406a54d`) hung his browser during a Large/Hard New game at the "Placing trees and animals" stage. Priority 1 is to find and fix that hang, then publish a build that provably starts. Nothing built since 12-05 evening has been seen working on Boris's screen. Confirmed-by-Boris count: 0. Game testing is the biggest gap and is split into independent lanes below.

Boris is angry about lost time. Rules he set: finish everything; the game must look and feel professional; "done" means he sees it live on his Mac; message him only for live releases and blockers; no time estimates in plans; every claim of "fixed" needs a command and its exit status shown.

## Read first
1. `docs/DESIGN-PRINCIPLES.md` (binding; answer its checklist for every change)
2. `claude/HANDOFF.md`, `claude/CONTEXT.md`, `claude/LEDGER.md`
3. `claude/requests-2026-12-05-*.md` (Boris's own words)

## Do not do
- Do not delete anything on the Mac without Boris's explicit yes (there are folders he has not approved for deletion).
- Do not hard-code that any group of people can never be the player. Boris wants his people to look European-featured by default as an appearance setting, with other looks still selectable and no real-world origin labels. This is already built (`3fc7aea`).
- Do not claim "fixed" from code reading. Reproduce first, then show the gate output.
- Do not publish without reading the page text for "Something went wrong" and the console for errors, and confirming a New game on a Large world finishes loading.

## State
- Main HEAD at time of writing: `bcc7378`. Everything after `232190e` is unpublished except nothing: the live build is `232190e`.
- Live on Mac: release `2026-12-06T00-31-31-194Z`. Kept rollbacks: `2026-12-05T20-48-18-980Z`, `2026-12-06T19-41-59-527Z` (the hanging one; do not serve it).
- Boris's Chrome currently shows "Your saved village could not be restored. Its saved copies have been kept." with a "Raise the camp again" button, probably because the hung New game left a checkpoint the older build cannot read. Workaround given: open `http://localhost:8086` (separate storage from `127.0.0.1:8086`). A helper is making boot robust (never block on a bad save).

## Landed on main since the last live build (all unverified on Boris's screen)
| Commit | What |
|---|---|
| 232190e | Fixes the "barely runs" bug: influence cache rebuilt on every read while no society had a finished building (100 sim s: 380 s to 27 s). Live. |
| 85d0cb3 | Civ territory paints on the map for met societies; tree detail cross-fade |
| 2e243e6 | Build stamp on start screen; gentle player start (`startSiteVersion` 1) |
| 330f1b8, 086f39b | CPU: explore search cached; rival shore scan memo; tide walk-grid warm-up; world memo per seed |
| 870cebe | New game / restart / load run in slices (generators + `runSliced`), texture leak fixed |
| 406a54d | Open-sea world edge (no hill domes), chunked ground/mist drawing, far tree detail, invented name phonologies |
| 5f4cf5c, 3fc7aea | "Your people" collapsed line on setup; default fictional people with European-type features; no origin labels |
| ab93dcb | Raiders set what they strike alight; burning pen animals bolt |
| af76271 | Megafauna: mammoth, woolly rhino, aurochs, giant deer, bear, lion, hyena, dodo; aggressive animals; courage-gated big-game hunting |
| d52249c, 0c2fa07 | Drag-box selects animals; click to hunt; boar taming; extinction ledger |
| e591f11 | Generated gathering music (WebAudio) |
| 12123e4 | Deeds panel (about 50) and Standings board |
| b545658 | Site quests (14 kinds, no monsters), Journal tab in Journeys |
| 5c3511d | Hunt / Tame / Clear controls in the wild-animal panel |
| 6c48ad3 | Favourite seeds |
| 3fa3658 | Town hall preview no longer re-rolls its model |
| dbca3b4 | Aisled halls: wide spans get interior posts instead of refusal |
| bcc7378 | Firefighting: water chain, soak, firebreak, rain |

## Open work, split into independent lanes
Each lane owns different files and can run in parallel in its own git worktree. Rebase onto `origin/main` before pushing. Gates for every change: `npx tsc --noEmit`; `node --import ./scripts/game-loader.mjs --test scripts/module-load-order.test.mjs`; same for `default-on.test.mjs` and `load-hang.test.mjs`; `par1-all-teams.test.mjs --test-name-pattern=bit-identical`. New behaviour goes behind an option in `FULL_HEARTHWILD_FLAGS` (`src/game/startOptions.ts`) so seeded default worlds stay bit-identical.

### Lane 0 (blocking): game start hang
- Symptom: Chrome "Page Unresponsive" at "Placing trees and animals" (about a third of the loading bar) on New game, Large world, Surprise map, Hard, Classic year, build 406a54d, on the real Mac.
- Suspects: `placeWorld`, `initializeMegafauna` (`src/game/megafauna.ts`), gentle-start scoring in `src/game/mapgen/placement.ts`, quest site placement, population ledger init, forest ecology.
- Method: bisect commits between `232190e` and `bcc7378`; time each stage in node and in headless Chrome for several seeds; fix; prove a Large Hard New game finishes.
- A cloud helper may already have a fix on main; check `git log origin/main` first.

### Lane 1: boot and save robustness
Never let a bad, huge or newer-format save block startup. Quarantine rather than delete; show the reason and a Try again button. Document forward/backward compatibility in `claude/HANDOFF.md`.

### Lane 2: game testing on the real Mac (most important, many parallel testers)
The cloud has no GPU and cannot see Boris's screen. A tester with access to the Mac and Chrome should play and record. Test matrix, each item as its own independent task with a pass/fail note and a screenshot:
1. Start: New game at Small, Standard and Large sizes, each difficulty, each map type; time from click to playable; no freeze; progress bar honest.
2. Restart: New game after a long session, after defeat, from the menu; no freeze; no leaked slowdown after three restarts.
3. Continue: loading an older save; a save from the previous build; a very large save.
4. Frame rate: median and 95th percentile at close, mid and far zoom on a Large world (Test lab frame meter); popping at tree detail changes; chunk-switch popping at far zoom; world edge looks like open sea with no domes.
5. People and look: default people have European-type features; names sound invented and consistent; collapsed "Your people" line; no real-world labels anywhere.
6. Animals: drag-box over animals; click to hunt; Hunt and Tame/Pen buttons in the animal panel; Clear orders; boar taming to pigs; aggressive animals charge; extinction banner; prehistoric animals in early ages.
7. Defence and raids: small village on Auto work with no guards; do people raise the alarm and fight; do raiders burn pens; do animals flee burning pens. Owner reports villagers "do not defend and die immediately".
8. Fire: burning building, order a water chain, firebreak, rain, tide-aware sea water, click a burning building.
9. Building: Barracks placement with aisled message; town hall preview stable; no refusal text cut off; other tech-blocked placements (soft ground, storeys, bridges).
10. UI: no overlap or clutter at 1280x720 and larger; docks; Realm menu with Deeds; Standings card in Council; Journal tab in Journeys at 300 px; tutorial minimises; no new top-level buttons.
11. Systems: quests found by exploring, sending people, outcomes; achievements earned; music at campfires in the evening; favourite seeds saved and recreate the same map; territory layer on the map.
12. Long play: one full play of several game years with rivals; record crashes, stalls, and anything that looks wrong.
Report per item: pass/fail, build stamp from the start screen footer, steps, screenshot.

### Lane 3: simulation realism and AI
- Society mind slice 2: move housing, stores, guard, towers, methods and trade under the mind's agenda (`src/game/mind/*`); rival wall rings sometimes stall; raiders excluded so far; run a long survival soak with mind on vs off.
- Early raid scaling: cap raid strength to village size and age; warn the player before raiders arrive.
- Rivals using sectional ships.

### Lane 4: ages and economy
Age-up by practice with no resource bill; a new resource in every age checked live; ages beyond Electric (Industrial era is missing); copper runs out around 7000 s; later ages and first-person polish after the current ages.

### Lane 5: visuals
Tree detail-level snap; mist shader unseen on a GPU; era-true palette follow-ups (pigment history needs Britannica/university sources, no Wikipedia; a real vaulting method; sails, caravans, ruins); civ regions overlay polish; map markers for quest sites.

### Lane 6: audio
Gathering music has not been heard by anyone. Tune loudness and instruments; duck the recorded score; add an on-screen cue when an instrument unlocks; confirm it works in worker mode.

### Lane 7: content and ledger
Merge the Nov 14 `claude/requirements-ledger.md` rows (B1-B35, N1-N6, U1-U15, G1-G22, V1-V4) into `claude/LEDGER.md`; work the 68 rows marked NOT IN QUEUE. Open question for Boris: whether "clear" means clearing brush, bushes and stumps from a painted area (not built).

### Lane 8: tests that fail on main (not from today's work; unverified why)
`ladder-e-industrial` test 2, `plot-rendering` 2/3/6/7, `civ-skin` test 3 (approved presets; era palette changed roofs/walls), `loaded-save-card`, `people-animation` "run is a different cycle", `rival-sea-exploration` 5, `sea-storms` 2, `coastal-trade` 1 and 5, `coastal-autonomous-profit` 1, `cattle-husbandry` 2-4, `pen-pasture` 2, `camp-animal-processing` 1 and 5, `wild-craft` 6, `horse-native` 1 and 3, `auto4-defence-growth` "overflow earns a storehouse". Triage each: stale test or real bug.

### Lane 9: Steam friend beta (last)
Blocked on Boris: game name, trademark check, outside-business approval, Steamworks account. See `claude/STEAM-RELEASE-CHECKLIST.md`.

## How to build and publish
- Game folder on Mac: `/Users/boriskizenko/Documents/Codex/2026-09-26/https-github-com-bkizenko-cedar-lilac-2/work/hearthwild.nosync` (its checkout is old and has uncommitted changes; review before pulling).
- Build: `NODE_OPTIONS=--max-old-space-size=3200 npm run build:dev`, then `node scripts/play.mjs publish` (creates `.play/releases/<stamp>`). After building, run `git checkout -- .vercel && git clean -fdq .vercel` before committing; `.vercel/output` is tracked in git, never commit it.
- Switch the live release: `ln -sfn <absolute path> next && (mv -T next current || mv -fh next current)` inside `.play`. Rollback is repointing `current`. Keep the newest two or three releases.
- If the server logs "Release switch failed ... EPERM": `npm run play:stop`, then `npm run play`.
- After every publish: load `http://127.0.0.1:8086/?t=<n>`, read the page text for "Something went wrong", read console errors, start a New game on a Large world and confirm it finishes, and confirm the start-screen build stamp matches the commit.
- Disk on the Mac is about 97% full.

## Lessons from this week
- Shipped features invisible because opt-in: everything is core now via `coreStartOptions`.
- Two bad publishes (React error 185; a New game that hangs). Cloud tests did not catch the second because it only appears in the real browser with the full flag set on a Large map. Test on the real Mac.
- The cloud box has no GPU; frame-time numbers from it show direction only.
- Cloud sessions can be killed by a server restart; commit and push often.
