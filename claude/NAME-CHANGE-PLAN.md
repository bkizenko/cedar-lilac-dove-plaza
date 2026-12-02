# Name-change checklist (do NOT rename yet)

BLUF: "Hearthwild" appears in about 45 source files. Only three groups hurt if renamed carelessly: browser storage keys (saves and prefs), the IndexedDB database name, and the health endpoint/service id. The main save key is already `dawn-of-empire-v17` and does not contain the name, so renaming does not touch the primary save. Plan: one `src/game/brand.ts` constant module, new-name keys written going forward, old-name keys read as a fallback and copied once.

Grep command: `grep -rniI hearthwild src scripts public server README.md PLAY.txt startup.sh vite.config.ts package.json` (excluding `.vercel`, `node_modules`, `claude/`, `artifacts/`).

## A. Must preserve (data)
| Where | String | Action |
|---|---|---|
| `src/game/constants.ts` | `SAVE_KEY = "dawn-of-empire-v17"` (+ `:bak`, `:protected`, `:test-lab`) | Do not change. |
| `src/game/saveStore.ts` | IndexedDB `hearthwild-saves`, store `slots` | Keep name forever, or open old DB and copy; never silently open a new empty DB. |
| `src/game/storageCodec.ts` | field `hearthwildStorage: 1` in the envelope | Persisted format field; keep readable. Accept both on read. |
| `src/game/worldSeeds.ts` | `hearthwild.world-sequence.v1` | Migrate key. |
| Prefs, `hearthwild.` dotted: `ui.theme`, `ui.palette`, `ui.colourVision`, `ui.helpSeen`, `ui.yearReview`, `ui.councilLayout`, `ui.hintGraphics`, `ui.mapOverlays`, `ui.hudLayout.v1`, `ui.testLabButton.v2`, `ui.oldSaveNote:`, `ui.seenLog:`, `minimap.collapsed`, `audio.v1`, `people`, `animals`, `skins`, `voice`, `proceduralMusic` | many files in `src/ui`, `src/scene`, `src/game` | Migrate keys (prefix swap). |
| Prefs, colon style `hearthwild:`: `detail`, `draw-distance`, `draw-choice-v2`, `graphics-choice-v2`, `graphics-quality`, `render-style-v2`, `tree-detail-v2`, `tree-set`, `map-style`, `first-person-prefs`, `wonder-kit-presets:v1` | `src/game`, `src/scene` | Migrate keys. |
| Exported village files `hearthwild-village-<seed>-<time>.json` | `src/game/save.ts`, `src/ui/VillageFileTransfer.tsx` | Rename filename prefix freely; importer must not depend on the name (verify). |

## B. Safe to rename (display and internal)
- Titles/UI: `src/routes/__root.tsx` (`APP_NAME`), `src/lib/og/site.json` title, `src/ui/StartScreen.tsx` h1, `src/ui/LoadingScreen.tsx` (h1 + aria-label), `src/ui/WorldSetup.tsx` (`fullHearthwild` option label "Full Hearthwild"), comments in `engine.ts`, `LoadingScreen.tsx`.
- Console prefixes `[hearthwild save]` in `src/game/persistence.ts` (3).
- Events: `hearthwild:autosaved` (`engine.ts`, `SavedCue.tsx`); also read by `desktop/lib/save-mirror.cjs` via `desktop/brand.mjs`.
- Language tag `lang="x-hearthwild"` in `src/ui/languages/SpeechLine.tsx`.
- Component `HearthWildPanel` (`src/ui/hearth/wildPanel.tsx`, `screens.tsx`): the hearth/wild UI concept, rename only if wanted.
- Option flag `fullHearthwild` / `FULL_HEARTHWILD_FLAGS` (`src/game/startOptions.ts`, `scripts/soak-all.mjs`, `scripts/autopilot-soak.mjs`, `src/ui/WorldSetup.tsx`): persisted in saved world options? Check before renaming; treat as data until proven otherwise.
- Static: `public/og.jpg`, `public/x-banner.jpg`, `public/favicon.svg` (check pixels for baked-in text), `README.md` h1, `PLAY.txt` line 1, `AGENTS.project.md`.

## C. Health endpoint and local server
- `/__hearthwild_health` and service id `hearthwild-play`: `scripts/play-server.mjs` (3), `scripts/play.mjs` (3), `scripts/prune-play-releases.mjs`, `src/ui/hearth/UpdateReady.tsx`, tests `scripts/play-release.test.mjs`, `scripts/prune-play-releases.test.mjs`, `scripts/retain-release-assets.test.mjs`. A running old server and a new client must still match: serve both paths for one release, then drop the old.
- `scripts/install-play-service.mjs` launchd label `com.hearthwild.play`: renaming leaves the old service running; unload it first.
- `.play/` folder names do not contain the name.

## D. Test and tooling references (mechanical)
- ~35 test and diagnostic scripts in `scripts/` use env vars `HEARTHWILD_*` and storage keys `hearthwild-v*`/`hearthwild.*`; env vars can stay (internal).
- Desktop: `desktop/brand.mjs` (`APP_NAME`, `DATA_FOLDER`, `AUTOSAVE_EVENT`), `desktop/electron-builder.yml` (`productName`, `appId`).
- Steamworks: store name is locked after pre-release review [Store Page](https://partner.steamgames.com/doc/store/page), so finalize the name first.

## E. Single-constant plan
1. Add `src/game/brand.ts`: `GAME_NAME`, `STORAGE_PREFIX` (new), `LEGACY_PREFIXES = ['hearthwild.', 'hearthwild:']`, `HEALTH_PATH`, `HEALTH_SERVICE`, `AUTOSAVED_EVENT`, helper `key('ui.theme')`.
2. Replace every literal in section A/B/C with the helper. Add a lint-style test (grep) that no `hearthwild` literal remains outside brand.ts and tests.
3. Migration module `migrateStorageKeys(storage)` run once at startup, before any reader: for each legacy-prefixed key with no new-name counterpart, copy value to the new key (copy, never move, for one release so a rollback keeps data); set `<prefix>migrated.v1`. Readers fall back to the legacy key if the new one is absent. Prefix swap maps both dotted and colon styles by suffix.
4. Primary saves: keep `dawn-of-empire-v17`. IndexedDB: keep the DB name `hearthwild-saves` (invisible to players), or open-old-and-copy; never create an empty new one.
5. Envelope field `hearthwildStorage`: read both, write the old one until a storage version bump.
6. Tests: extend `scripts/storage-migration.test.mjs` with a fixture of old-named keys and assert new-name reads match and old keys remain.
7. Desktop: `DATA_FOLDER` change needs `LEGACY_DATA_FOLDERS` handling (field exists in `desktop/brand.mjs`, copy-on-first-run still to be written). The Chromium profile lives in that folder, so a folder rename alone would hide all desktop saves.
8. Domain/origin: a changed hostname for any web deployment also strands browser saves (storage is per origin); keep the old host redirecting or provide export/import.
