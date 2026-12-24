# Dec 24 · Release 88578ef

**Live on 8126** as 2026-12-24T07-52-41-724Z, built from [88578ef](https://github.com/bkizenko/cedar-lilac-dove-plaza/commit/88578ef4d824a3deaa2e19124e45549b2a3afe51). Includes the requested 49b34a9 and the slope fix for cutters. The previous c2aa763 release remains available for rollback. An open game can choose Update ready. The owner's tab, village, saves and Lab were left alone.

- [82/82 checks](tests.log) passed across movement, quarry work, farming, combat, walls, raid dispatch and return, save status and update protection. [TypeScript](type.log) and [staging](stage.log) passed, including six evaluated chunks and a bundle size warning.
- [Two strict round trips each](strict.log) for the generated [1,000 residents](thousand.mjs.txt), [323 residents in year 52](strict.mjs.txt) and [300-person combined scenario](../assignment-dec24/combined.mjs.txt). The first two kept seed, population, paused clock, terrain, water and landforms. The combined case kept the two 75-log reservations, six soldiers drilling and six raiders.
- [Disposable Chrome on 8163](switch.log) saw four polls with no automatic navigation. One Update ready click restored the 323-person village at the same paused instant with matching map hashes. Resume advanced time without page or simulation errors. [Live verification](live.log) then checked health, HTML, entry and all 64 previous JavaScript and CSS files byte for byte.
- No change to acceptance counts. The separate [local timber experiment](../banks24-dec24/README.md) came after this build.

![Generated year 52 town continuing after the update](updated.jpg)

## Repeat the checks

Use Node 22 and the named commit for the release tests. The [large fixture](../banks24-dec24/large.mjs.txt) was generated at 07bca49. Use the [earlier year 52 and combined fixture instructions](../overnight52-dec24/README.md) and the two local release directories. The [browser check](switch.mjs.txt) expects separate stage-current and test-current links under .play/ship885, initially pointing to the candidate and predecessor respectively. Run only on an isolated server. Staging uses the local publisher with its current link redirected to stage-current, so browser tests finish before promotion.

```sh
npm run typecheck
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{local-update-guard,update-terrain,update-safety,save-status,play-release,retain-release-assets,workshop-salvage,farmTools,mass-raid,raid-fight,battle,finite-raid-dispatch,town-walls,tree-approach,ore-work-tools,quarry-return-range}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/ship885/thousand.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/ship885/strict.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/ship885/../assignment2/combined.mjs
PLAY_PORT=8163 node scripts/play-server.mjs .play/ship885/test-current >.play/ship885/server.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$server_pid" && node .play/ship885/switch.mjs
```
