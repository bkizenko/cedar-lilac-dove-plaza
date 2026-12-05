# Steam packaging

BLUF: The code scaffold is done: an Electron wrapper in `desktop/` that serves the built game from a local server and a Steamworks stub that does nothing until an app id exists. What is left is all on the owner: the outside-business approval (unverified), a Steamworks account and app id, a final name, a trademark search, store assets, age ratings, then build and upload with steamcmd. No Electron binary was downloaded and no installer was built yet; the config was only checked against electron-builder's own schema.

## What exists

| Piece | Where |
|---|---|
| Product name, appId, version, copyright, data folder, local port, Steam app id | `desktop/product.json` (the only place the name lives; a rename is one line here) |
| Electron main process, preload, window state, F11, single instance, no menu when packaged | `desktop/main.mjs`, `desktop/preload.cjs`, `desktop/lib/` |
| Builder config: Windows dir + nsis + portable, macOS dir (universal), Linux dir | `desktop/electron-builder.config.cjs` |
| Steamworks stub, loads `steamworks.js` lazily and no-ops if absent or if no app id | `desktop/steam/` |
| Ten starter achievements as data, each tied to a token in `src/game` | `desktop/steam/achievements.mjs` |
| SteamPipe templates | `desktop/steam/depots/` |
| Tests | `scripts/desktop-packaging.test.mjs`, `scripts/desktop-steam.test.mjs` |

How it behaves:
- The game is served on `127.0.0.1:38086` (fixed, set in `product.json`). Saves live in the browser storage of the Electron profile under the OS app-data folder named by `dataFolder`. The port is fixed on purpose: browser storage is keyed by origin including port, so an ephemeral port would lose every save on the next launch.
- Saves from the web build do not carry over (different origin). Players use the existing village export and import.
- Achievements are not yet triggered by the game. The game side must call `window.hwDesktop?.unlockAchievement('ACH_...')` when the matching event happens; that wiring touches sim code and was deliberately left out.
- Not yet run: `npm install` in `desktop/`, `electron .`, any `electron-builder` build. Overlay flags and Steam Deck behaviour are unverified until tested through Steam.

## What remains for the owner

1. Outside-business approval. UNVERIFIED by the owner: whether a federal employee may run a game business, publish on Steam and take income, and whether prior approval or a disclosure is required. Ask the agency ethics office and get the answer in writing. Do not create the Steamworks account, sign the distribution agreement or pay the fee before this is settled. Details in `claude/STEAM-RELEASE-CHECKLIST.md` Phase 0.
2. Name decision. Candidates: Cairnfire, Firetongue, Kindlemark, Thousand Hearths. Then edit `name` (and, deliberately, `dataFolder` plus `legacyDataFolders`, which affect saves) in `desktop/product.json` and follow `claude/NAME-CHANGE-PLAN.md` for the web game. Do not use Legatum.
3. Trademark search on the chosen name (USPTO and other offices); see `claude/STEAM-RELEASE-CHECKLIST.md` Phase 1.
4. Steamworks account: identity, tax, bank, distribution agreement, the per-app fee. Then create the app and record the numeric app id.
5. Put the app id in `steamAppId` and the reverse-DNS id in `appId` in `desktop/product.json`; fill `copyright` and the `author` in `desktop/package.json`. Create the achievements in Steamworks App Admin with the exact api names from `desktop/steam/achievements.mjs`, plus art for each.
6. Store assets: capsules, screenshots, trailer, description. Sizes are in the checklist Phase 3.
7. Age ratings: complete the content survey in the store checklist; check whether regional ratings apply (UNVERIFIED, see checklist Phase 3).
8. Code signing: Windows and macOS (Apple developer account, notarization). UNVERIFIED, not researched.
9. Test through Steam on all three platforms: overlay, fullscreen, controller, Steam Deck.

## Build steps

1. Install the desktop dependencies: `npm --prefix desktop install`. This is the first step that downloads Electron.
2. Build the game in the repo root: `npm run build:dev`. The stage script reads `.vercel/output`.
3. Quick local run: `npm --prefix desktop run start`.
4. Make the unpacked folders: `npm --prefix desktop run pack` for the current OS, or `dist:win`, `dist:mac`, `dist:linux`. Each platform is most reliably built on its own OS (UNVERIFIED for cross-building). Output is `desktop/dist/`.
5. Copy each unpacked folder into the content root for its depot (`win`, `mac`, `linux`).
6. In Steamworks, define the depots, launch options per OS and the package. Fill the app id and depot ids into `desktop/steam/depots/app_build.vdf`. Note the template's inline FileMapping is unverified; Valve's doc uses separate depot scripts.
7. Upload with steamcmd from the SDK's ContentBuilder folder: `steamcmd +login <build-account> +run_app_build ..\scripts\app_build_APPID.vdf +quit`. Never commit credentials.
8. Set the build live on a beta branch first; the default branch is set in App Admin. A build must be a full release build and have been played through Steam before store review.
