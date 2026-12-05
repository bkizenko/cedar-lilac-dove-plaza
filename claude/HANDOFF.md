# HANDOFF (kept current; any model or person can pick up from here)

BLUF: The game is live on Boris's Mac from published builds. Four work lanes were cut off mid-task by the weekly usage limit on 2026-12-05 about 4:25 PM ET (limit resets Dec 8, 9 AM ET). Their unfinished code is saved on GitHub branches `wip/mind`, `wip/hud`, `wip/palette`; the bug batch is partly on main. Finish those four, publish, then work the queue below in order. Nothing counts as done until Boris sees it in the live build. Confirmed by Boris so far: 0.

## Read first
1. `docs/DESIGN-PRINCIPLES.md` (binding; answer its checklist for every change)
2. `claude/CONTEXT.md` (router) and `claude/LEDGER.md` (every ask, one row each)
3. `claude/requests-*.md` and the Project docs `requests-2026-12-05-*.md` (Boris's words)

## State
- Repo: `bkizenko/cedar-lilac-dove-plaza`, branch `main`.
- Live build on the Mac: release `2026-12-05T20-48-18-980Z`, built from `82c7613`. Check: `http://127.0.0.1:8086/__hearthwild_health`.
- On main, not yet published: `3de2ae1` (earth pad foundations, door size), `6c27ccc` (docs).
- Unverified in a browser: everything in the live build's render changes (mist, unexplored-not-drawn, adaptive resolution). If visuals are broken, roll back: repoint `.play/current` to `releases/2026-12-05T19-49-41-098Z`.

## Unfinished lanes (do these first, in this order)
| Lane | Where | What is left |
|---|---|---|
| Bug batch | main + worktree `wt-bugbatch1` (gait edits uncommitted there if the box survives) | Legacy panel Close (`src/ui/victory/VictoryCard.tsx` calls only `dismissVictory`, must also call the dock slot's `shut`); Test lab Age select must grant that age's methods/buildings (`src/ui/TestPanel.tsx`); walking gait (no hop; cycle scaled to ground speed at 4x/8x); hill camera (`src/scene/cameraClearance.ts`) |
| HUD dock pass | branch `wip/hud` (26 files, untested) | Four fixed docks, Tools cluster into one main-bar entry, Explorers+Expeditions merged, Tips/Test lab off the play area, tutorial minimise chip, no-overlap layout test, new game after defeat goes to the setup screen |
| Society mind (real AI) | branch `wip/mind` (14 files, core only, untested) | `src/game/mind/`: standing vs known societies, goals, projects, report; wall ring around the town; full-size farm blocks; aim shown in Council/Realm; all societies; behind optional `mindVersion` that New game sets |
| Era-true palette | branch `wip/palette` (17 files, untested) | No blue/purple/bright green/domes until earned (woad, murex, copper pigment, dome method); identity by pattern; pigments feed prestige; all societies; history to be sourced from Britannica/universities |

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
