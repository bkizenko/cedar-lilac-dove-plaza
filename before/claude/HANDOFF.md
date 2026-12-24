# HANDOFF (kept current; any model or person can pick up from here)

BLUF (updated 2026-12-05 5:15 PM ET): The game is live on Boris's Mac from published builds. Live release `2026-12-05T22-08-15-623Z`, built from main `f6e93b1`. The four lanes cut off by the usage limit were resumed and all landed on main: seven bug fixes, HUD docks, society mind slice 1, era-true palette. The `wip/*` branches are now obsolete. None of it has been seen on screen by anyone; Boris has confirmed 0 items. Next: get his reactions, fix what he reports, then the queue below. Weekly usage limit was hit once (resets Dec 8, 9 AM ET) and may stop work again.

Lesson from today: release `21-44-42` crashed on load (React error 185 from an inline ref callback in `HandleDock.tsx`) and was live for about 25 minutes. After every publish, load the game in the browser pane and read `get_page_text` for "Something went wrong" plus console errors, before telling Boris.

## Read first
1. `docs/DESIGN-PRINCIPLES.md` (binding; answer its checklist for every change)
2. `claude/CONTEXT.md` (router) and `claude/LEDGER.md` (every ask, one row each)
3. `claude/requests-*.md` and the Project docs `requests-2026-12-05-*.md` (Boris's words)

## State
- Repo: `bkizenko/cedar-lilac-dove-plaza`, branch `main`.
- Live build on the Mac: release `2026-12-05T22-08-15-623Z`, built from `f6e93b1`. Check: `http://127.0.0.1:8086/__hearthwild_health`.
- Everything on main up to `f6e93b1` is published.
- Rollback if the live build is broken: repoint `.play/current` to `releases/2026-12-05T20-48-18-980Z` (before the HUD, mind and palette work; kept on the Mac).

## Landed today, unverified on screen (follow-ups known)
| Lane | Follow-ups |
|---|---|
| Bug batch (all seven on main) | Camera still loses focus on 2.4% of frames at closest zoom on steep ground; feet slide at 4x/8x |
| HUD docks (`47a7e1d`, crash fix `f6e93b1`) | Bar may wrap between 1100 and 1280 px; top-centre toasts still float; old CSS rules left in place; `loaded-save-card` test failing (origin unknown) |
| Society mind slice 1 (`d711d98`..`198419c`) | Only wall ring and field blocks are driven by the mind; housing, stores, guard, methods, trade, settle still run on old planners; rival ring sometimes stalls at 96%; no long survival run with mind on; raiders excluded; outer ring when town outgrows wall |
| Era palette (`8f2b4e0`) | Pigment history unsourced (Britannica/universities owed); no dome/vault method exists (stand-in rule); sails, caravans, ruins, armour stitch not restricted; rivals may never earn dyes |
| Render (`733b62d`, `82c7613`) | Tree detail levels still snap at 70 m and 200 m; mist shader unseen on a GPU; no frame numbers from Boris's Mac yet |

## Queue after those (Boris's order)
1. Tree detail-level cross-fade (remaining pop-in); civ regions overlay on the map; mountain-start bias; build stamp on the start screen.
2. Age-up by practice with no resource bill; a new resource in every age, checked live; rivals use sectional ships.
3. Standings board (race for foremost people); quests in the Fallout/Skyrim spirit, no monsters; buildings that visibly burn; generated music from campfires and gatherings; achievements panel.
4. First-person polish; later ages beyond Electric.
5. Merge the Nov 14 `requirements-ledger.md` rows into the ledger; work the 68 rows marked NOT IN QUEUE.
6. Steam friend beta last (name, Steamworks account and approvals are Boris's).

## How to build, test, publish
- Tests: `node --import ./scripts/game-loader.mjs --test scripts/<file>.test.mjs`; typecheck `npx tsc --noEmit`. On a small box run one at a time. Always run `module-load-order`, `default-on`, and `par1-all-teams --test-name-pattern=bit-identical` for sim changes.
- Build: `NODE_OPTIONS=--max-old-space-size=3200 npm run build:dev`, then `node scripts/play.mjs publish` (creates `.play/releases/<stamp>`).
- On the Mac itself (simplest): in the game folder `git pull`, `npm install`, `npm run play:publish`; the running server switches by itself. Game folder: `/Users/boriskizenko/Documents/Codex/2026-09-26/https-github-com-bkizenko-cedar-lilac-2/work/hearthwild.nosync` (its checkout is at a Nov 14 commit with 32 uncommitted changes: review before pulling).
- From a cloud session: copy the release folder into the Mac's `.play/releases/`, repoint `.play/current` to it, keep the newest three releases.
- If the server logs "Release switch failed ... EPERM", restart it from Terminal: `npm run play:stop` then `npm run play`.

## Rules that were broken before (do not repeat)
- Do not tune survival numbers; do not report tests as progress; do not add options or plans; publish after every visible change and read the health endpoint; say what is unverified.

## Update 2026-12-05 evening (after 22-08 hang)
- LIVE release: 2026-12-06T00-31-31-194Z from main 232190e. Rollback: 2026-12-05T20-48-18-980Z. (22-08 deleted.)
- Cause of 'barely runs' and loading hang: terrainInfluenceRuntime cacheFor rebuilt all layers on every read while no society had a finished building (fixed 232190e, test scripts/load-hang.test.mjs). 100 sim s: 380 s -> 27 s.
- Also landed: 85d0cb3 civ territory on map + tree tier cross-fade; 2e243e6 build stamp on start screen + gentle player start (startSiteVersion 1).
- Next CPU hog: findExploreTarget in sim.ts (scans fog grid per idle auto worker); needs per-cell walkable cache or throttle, not pruning (breaks par1 Math.random sequence).
- Verified live: page text shows HUD, no 'Something went wrong'. Boris has not confirmed on his screen.

## Update 2026-12-06 site quests
- Site quests landed (QST-4): ~16 sites per world placed by province and age, found only on explored ground (rumours give a bearing), answered by sending named people (skills, courage, arms, goods set the odds; outcome fixed by site+answer), branching effects on standing, goods, crafts copied (insight only) and people. Rival societies take sites on from their own gaps. UI: Journal tab in Journeys. Unseen on screen; no map markers or 3D site props yet; tab strip at 300 px wraps to two rows.

## Save compatibility and restore failure (2026-12-06, boot-restore)
Why an older build rejects a newer build's save: `validateGameSave` (src/game/persistence.ts) is a strict whitelist. `raw.version` must equal `SAVE_VERSION`, and every optional `*Version` / `worldOptions` flag must be one of the values that build knows; an unknown flag or value calls `fail(...)`. So a save with a flag the running build has never heard of is refused on purpose, not repaired.
Rules:
1. Forward (old save, new build): must load. New saved fields are optional and absent = old behaviour (design principle 18).
2. Backward (new save, old build): NOT supported by the validator. Never roll the live build back to an older release without checking the player's save; if you must, the old build now quarantines the save (below) instead of crashing, and the player can restore it by publishing the newer build again and pressing Try again.
3. A new saved flag must be added to the validator in the same commit that writes it, and a fixture/test must cover absent and present.
4. Never delete a save the build cannot read. `src/game/bootRestore.ts`: unreadable slots are copied to `<slot>:kept:<len>-<hash>` (listed in `<SAVE_KEY>:kept-index`), verified by read-back, then cleared from the active slots. Never overwrite an active slot that was not verified quarantined.
5. Boot never throws for a stored village. `Engine.begin` returns a fresh start with `engine.restoreFailure`; the start screen shows `Restore failed: <reason>. Your saved copies have been kept.` with Try again (puts the newest kept copies back and boots once more). The error screen button `Raise the camp again` boots with skipRestore (quarantine, fresh start screen); it cannot loop.
6. Hang guard: localStorage marker `hearthwild:boot-restore-attempt` is set before restore and cleared 2 s after the village is running. If the page died mid-restore, the next start sees the marker and skips restore (start screen, reason "the last start did not finish"). Saves over 60M chars are not restored automatically. A synchronous decode cannot be interrupted, so the marker is the guard.
Test: scripts/boot-restore.test.mjs (pure decision, marker, quarantine, retry).
