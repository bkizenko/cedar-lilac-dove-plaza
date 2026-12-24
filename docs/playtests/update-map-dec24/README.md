# Lower-left updates and village geography

[Main 58ea50a](https://github.com/bkizenko/cedar-lilac-dove-plaza/commit/58ea50a94b8fe935e851e33b7fede9b8da4e0e77) is live on 8126 as `2026-12-24T03-09-25-169Z`. [Release build](stage.log) and [live verification](live.log) include the entry, HTML and 44 retained assets. The previous release remains available for rollback. No browser playtest on 8126. No interaction with personal saves or the owner’s tab.

**If the old game is still open**, choose Menu → Game → Save & update once. On this build, **Update ready** appears in the lower left when a newer release is available. Checking the server alone cannot start an update. The existing menu action is also available.

[Ready](ready.jpg) · [Selected town](selected.jpg) · [1024×680](compact.jpg) · [Map refused](refusal.jpg)

## What was verified

- [Actual previous-to-current switch](switch.log) on a separate 8159 server in disposable Chrome. A synthetic three-town fixture had 323 people and its clock set to year 52. Three health checks caused no automatic navigation. All 44 older assets matched. After the explicit click, independent SHA-256 comparisons of the height grid, water grid and combined rivers, landforms, water bodies and bank mesh matched. Seed, clock, population and paused state matched before resuming.
- [New button](actual.log) on the exact release with a simulated later health ID. Enter saved and reloaded the running village. The same seed, height, water, landforms, river courses, population, camera target, rotation, pitch, distance and 2× speed returned. Time advanced. No overlap with the measured controls at 1280×720 or 1024×680, including a selected hall. No console or simulation errors.
- [Changed terrain](wrong.log) in the isolated development build. Changing one height at the same seed stopped the automatic resume. The title showed the warning and no Continue shortcut. [Campaign and Lab](safety.log) also exercised blocked bookmark storage, retry, paused 8× Lab, return to campaign, incorrect seed and stale Lab URL. A Lab mismatch is checked before installing the replacement test world.
- [36 focused tests, typecheck, build and lint](checked.log). The initial two dock failures were an inline end-screen style and a raw toolbar item in the HUD root. Moved the style to the shared CSS and rendering of World tools into the clock dock. Existing test assertions remain unchanged. Scoped lint reported 36 warnings and no errors. No full-suite or throughput result is claimed.

## Limits and design review

The update uses a small same-tab bookmark without changing the save format. New bookmarks include the terrain digest and camera height and pitch. Older clients never recorded these fields, so their first transition relies on their existing save checks. The isolated predecessor comparison above verifies the tested world independently. It cannot certify a personal campaign. The map check runs after loading and before automatic play resumes. It cannot reverse an incompatible generator change. The mismatch path keeps the game paused.

All societies in the loaded world are preserved together. No change to resources, goals, balance, new-game options or unlocks. The existing save action uses the main dock’s left area and Hearth controls. Owner review and the frozen gates remain open. Next measure frame time at 265 residents and 16× and separate rendering from simulation.

## Reproduction

Use Node 22 in an isolated checkout. The Chrome checks used a separate server, never the live port. [Fixture generator](large.mjs.txt), [server switch](switch.mjs.txt) and [corner check](release-browser.mjs.txt) record the exact inputs. The switch expects both named immutable builds in the local release folder and a disposable test-current link. The corner check accepts `wrong` to exercise mismatched geography.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/update-terrain.test.mjs scripts/update-safety.test.mjs scripts/save-status.test.mjs scripts/hud-docks-layout.test.mjs scripts/local-update-guard.test.mjs scripts/sim-speed.test.mjs scripts/boot-restore.test.mjs
npm run typecheck
HW_LOCAL_RELEASE=2026-12-24T03-00-00-000Z HW_LOCAL_STATIC=.play/mapguard/static node scripts/with-app-env.mjs ./node_modules/.bin/vite build --config vite.local.config.mjs && cp .play/mapguard/static/local-play.html .play/mapguard/static/index.html && node scripts/bundle-smoke.mjs .play/mapguard
./node_modules/.bin/eslint src/game/{engine,updateResume,updateTerrain}.ts src/ui/GameApp.tsx src/ui/hearth/{HudHearth,UpdateReady,parts}.tsx scripts/update-terrain.test.mjs
```
