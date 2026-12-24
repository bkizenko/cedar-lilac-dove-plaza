# Steam desktop wrapper (STEAM1)

BLUF: Use Electron. It is the only option here that ships a single known Chromium on Windows, macOS and Linux, and Valve's overlay doc says browser-based games are unsupported unless Chromium is embedded in a native app. Skeleton is in `desktop/` (separate package, nothing installed). The game runs offline: the Electron main process serves the built Nitro output on `127.0.0.1:38086` using the same request handler as `scripts/play.mjs`.

Source access note: during STEAM1 the fetch tool was denied for new pages (Steamworks Cloud, Rich Presence, Electron `app` API). Facts below come from the sources already read in `claude/STEAM-PUBLISH-PLAN.md`; anything else is flagged.

## 1. Electron vs Tauri

| Factor | Electron | Tauri v2 | Source |
|---|---|---|---|
| Rendering engine | Bundles its own Chromium; same engine on every OS | OS webview: WebView2 (Windows), WKWebView (macOS), webkit2gtk (Linux, version depends on distro) | [Tauri webview versions](https://v2.tauri.app/reference/webview-versions/); Electron bundling per [Application Distribution](https://www.electronjs.org/docs/latest/tutorial/application-distribution) |
| Steam overlay | Valve: browser-based games unsupported; workaround is embedding Chromium in a native app | Not covered by Valve's page | [Overlay](https://partner.steamgames.com/doc/features/overlay) |
| Overlay works in an Electron window | **[UNVERIFIED - Source: Valve overlay page does not mention Electron; test on a real Steam build]** | **[UNVERIFIED - same]** | |
| three.js/WebGL risk | One tested engine | Per-OS engine; Linux/Steam Deck uses whatever WebKitGTK is installed | judgment from the Tauri page above |
| Game server | Node is in the runtime, so the Nitro function and `scripts/play-server.mjs` run in-process | Needs a sidecar Node binary or a rewrite of serving | **[UNVERIFIED - Source: Tauri sidecar docs not read]** |
| Download size | Larger (Chromium) | Smaller | **[UNVERIFIED - Source: no measured numbers]** |

Decision: Electron. Reasons, in order: (1) identical Chromium everywhere means the game behaves as tested today; (2) the build is a Node server (`functions/__server.func/index.mjs`, 6 MB, self-contained) and Electron already ships Node; (3) Valve's only documented path for web content is embedded Chromium. Cost: bigger depots. Revisit Tauri only if depot size becomes a real problem.

## 2. Offline serving and saves

- `desktop/lib/local-server.mjs` imports `createPlayServer` from the staged copy of `scripts/play-server.mjs` and listens on a FIXED port. Browser storage is keyed by origin including port, so a random port would make saves vanish on next launch. If the port is taken the app shows an error and quits (single-instance lock prevents the common cause).
- Saves stay in the Chromium profile (localStorage, with IndexedDB overflow), pinned to `<appData>/<DATA_FOLDER>/profile`. Saves from the web version (origin `127.0.0.1:8086`) are a different origin and do NOT carry over; players use the existing village export/import (`src/ui/VillageFileTransfer.tsx`).
- Steam Auto-Cloud syncs files, not LevelDB. `desktop/lib/save-mirror.cjs` listens for the game's existing `hearthwild:autosaved` event and writes `primary/backup/protected.json` to `<appData>/<DATA_FOLDER>/saves/`. Limits: IndexedDB-overflow saves (`hwidb1:` pointers) are skipped; restore-from-cloud into browser storage is not built.
- Auto-Cloud root and path configuration: **[UNVERIFIED - Source: https://partner.steamgames.com/doc/features/cloud (fetch denied); the plan doc says Auto-Cloud takes root, subdirectory, pattern and OS per file group]**. Confirm which root enum matches Electron's `appData` on each OS before configuring.
- Electron `app.getPath('appData')` and `userData` defaults per OS: **[UNVERIFIED - Source: https://www.electronjs.org/docs/latest/api/app (fetch denied)]**.

## 3. Window and overlay flags (all in `desktop/main.mjs`)

- Fullscreen: `--fullscreen` arg and F11 toggle. Menu removed. Window 1600x900, min 1024x640.
- Background throttling off, renderer backgrounding disabled so the village keeps simulating while the overlay is open.
- Navigation locked to the local origin; new windows denied.
- Windows flags `in-process-gpu` and `disable-direct-composition` for overlay compatibility: **[UNVERIFIED - Source: third-party steamworks.js Electron notes, not Valve; test and remove if the overlay already works]**. Valve states `SteamAPI_Init` must run before the graphics device is created [Overlay](https://partner.steamgames.com/doc/features/overlay); main calls `getPlatformServices` before creating the window for that reason.
- Linux Steam Deck: Chromium sandbox/`--no-sandbox` may be needed in some containers: **[UNVERIFIED - Source: Electron docs not read]**.

## 4. Steamworks stub

`desktop/steam/`: `steam-interface.mjs` (PlatformServices contract), `noop-services.mjs` (frozen fallback), `steamworks-adapter.mjs` (lazy-loads a binding; any failure returns no-op), `index.mjs` (`getPlatformServices` never throws), `achievements.mjs` (placeholder ids). Mapping:

| Feature | Valve API | Source |
|---|---|---|
| Achievements | `SetAchievement` then `StoreStats` on `ISteamUserStats`; defined in App Admin | [Achievements](https://partner.steamgames.com/doc/features/achievements) |
| Cloud saves | Auto-Cloud (no code) or `ISteamRemoteStorage` | [Cloud](https://partner.steamgames.com/doc/features/cloud) |
| Rich presence | `ISteamFriends::SetRichPresence` | **[UNVERIFIED - Source: https://partner.steamgames.com/doc/features/rich_presence (fetch denied)]** |

JS binding: `steamworks.js` is third-party and not installed; **[UNVERIFIED - Source: its repository and license]**. The web build is unaffected: `desktop/` is outside `tsconfig.json` and `vite.config.ts`, and `scripts/desktop-steam.test.mjs` asserts `src/` and `server/` never import it.

## 5. Packaging

`desktop/electron-builder.config.cjs` (reads `desktop/product.json`) produces unpacked dir targets for win-x64, mac-universal, linux-x64 (Steam launches the executable; no installer), plus nsis and portable for Windows testing. Its shape validates against electron-builder 26.18.0 scheme.json. `desktop/steam/depots/` holds SteamPipe templates; depot flow per [Uploading](https://partner.steamgames.com/doc/sdk/uploading). electron-builder keys and the mac universal build are **[UNVERIFIED - Source: https://www.electron.build/ not read]**. macOS notarization/signing needs an Apple developer account: **[UNVERIFIED - Source: Apple/Electron signing docs not read]**.

Run order once Boris approves installs: `cd desktop && npm install`, root `npm run build:dev`, `npm --prefix desktop run start`.
