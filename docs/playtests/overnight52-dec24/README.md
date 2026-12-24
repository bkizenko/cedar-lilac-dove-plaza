# Dec 24 · Year 52 release and 323-person performance

**Live on 8126** as 2026-12-24T05-28-05-742Z, built from [c2aa763](https://github.com/bkizenko/cedar-lilac-dove-plaza/commit/c2aa7637a816585b09426f9c0a6a3b95997950bf). Includes the 4a04e43 integration and 6834ccf workshop salvage. The prior release a1d3ad3 is retained. The owner's browser, saves and Lab were left alone. An open game can opt in through Update ready.

- [71/71 checks](tests.log) passed, including farm tools, battle, raid dispatch and return, town walls, salvage, save status and update safety. [TypeScript](type.log) and the [staged production build](stage.log) passed with five evaluated chunks and a size warning. Staging used local-publish.mjs with an isolated stage-current link. The live link only changed after the independent switch test.
- [Two strict write and reload cycles](strict.log) retained 323 home residents, clock, seed, pause, height, water and landform hashes. A separate 300-person save retained two 75-wood reservations, six drilling soldiers and six raiders through two cycles.
- [Disposable Chrome update](switch.log) from a1d3ad3 on port 8163 saw four health polls without a reload. A single Update ready click restored all 323 people at the same paused instant, with matching terrain and water. [Resume advanced the clock](updated.jpg) without page or simulation errors. The Node and browser checks compare hashes within each test, at their respective game times.
- [Live verification](live.log) checked the server release, HTML, entry script and all 58 previous JavaScript and CSS assets byte for byte. Rollback was available. No owner review or gate count change.

## V04 remains open

[Headless Chrome](measure.log) on the [staged release](release.jpg), 1280×720 and SwiftShader, ran the same generated village with Auto work enabled and 16× requested. Six seconds of warm-up and 15 seconds measured. It averaged **10.73 FPS and 5.72×** with 52 stalls, 137.4 ms p95 frame time and 67.0 ms mean simulation time. [Stage timings](release-stages.json) are from a single run. The fixture is a generated three-town settlement with its clock advanced to year 52 and food removed. It did not grow naturally for 52 years.

In a separate [CPU profile](profile.log) with 35 warm-up and 205 measured steps, exploration took 21.3% of inclusive samples, steering 18.0%, work assignment 18.0% and shared path search 8.8%. These overlap. The profile ended with 323 people and another strict reload. Next measure assignment retries by exploring workers and steering path searches separately. Compare full unit orders and saves before changing navigation. The Pause tooltip also covers stock figures in the post-update screenshot.

No new gameplay rules in this release check. All societies retain their integrated behaviour, Auto work starts off in plain New and the existing update control remains opt-in. No new costs, art, controls or saved fields. The visible outcome is a village that resumes at the same spot after the requested update.

## Reproduction

Use Node 22.15.0, Chrome and Playwright in a disposable checkout at c2aa763. Use the [generated year 52 fixture](../update-map-dec24/large.mjs.txt) as .play/trade-dec24/late52.json and the [300-person script](../assignment-dec24/combined.mjs.txt) at .play/assignment2/combined.mjs. The tested synthetic JSON had SHA-256 69a96ed2dd071661b7c80b747c0a52a54a7d11ffb1e935e65f4d42beca34c4de. No save is included. Replaying the update also requires both local release folders and separate stage-current and test-current symlinks under .play/overnight52 pointing to the new and old releases respectively. Never use the player's port for a browser test.

```sh
mkdir -p .play/overnight52
for f in docs/playtests/overnight52-dec24/*.mjs.txt; do
  cp "$f" ".play/overnight52/$(basename "$f" .txt)"
done
npm run typecheck
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/local-update-guard.test.mjs scripts/update-terrain.test.mjs scripts/update-safety.test.mjs scripts/save-status.test.mjs scripts/play-release.test.mjs scripts/retain-release-assets.test.mjs scripts/workshop-salvage.test.mjs scripts/farmTools.test.mjs scripts/mass-raid.test.mjs scripts/raid-fight.test.mjs scripts/battle.test.mjs scripts/finite-raid-dispatch.test.mjs scripts/town-walls.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/overnight52/strict.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/assignment2/combined.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/overnight52/profile.mjs speed
node .play/overnight52/measure.mjs release
PLAY_PORT=8163 node scripts/play-server.mjs .play/overnight52/test-current >.play/overnight52/server.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$server_pid" && node .play/overnight52/switch.mjs
```
