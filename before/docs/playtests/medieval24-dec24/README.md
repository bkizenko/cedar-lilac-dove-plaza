# Dec 24 · Medieval release on 8126

Release 2026-12-24T10-37-01-885Z is live on the Mac. Commit 8a1fbd5ef4691d232b2cb103368496973b9817f1 adds only tests and notes to requested d69869f49141b54e7bf774dcdde9cec98e11a026. [Live verification](live.log) matched health, HTML and entry bytes and served all 91 prior JS and CSS files byte for byte. Rollback release 2026-12-24T10-00-29-859Z remains intact. No owner screen, campaign save or Lab checkpoint was opened.

## What changed

The Medieval age adds eight working buildings across the existing Build tabs. [Industry](Industry.jpg) includes the guild hall, fulling mill and blast forge. [Village](Village.jpg) has the monastery and inn. [Food](Food.jpg) adds the great barn and [Defense](Defense.jpg) adds the bell tower and armoury. Automatic hut planning checks [real site costs](../fire24-dec24/README.md). [Village reports](../window24-dec24/README.md) leave room for alerts. The two experimental kitchen changes were excluded.

**Design check.** Normal worlds with methods use the same progression rules for all tracked societies. The required number of knowledgeable workers grows more slowly for large towns. [Checked](masters.log) both player and rival for the Iron Age at 8, 50, 100, 300 and 1,000 eligible workers. At 300 the requirement is 15 and at 1,000 it is 23. Population alone did not grant an age. Building availability follows age, materials and actual work. Both player Auto and rival construction were tested against need. Auto remains off by default. No new top-level controls.

## Checks

- [84 release tests](tests.log) and [18 layout and news tests](focused.log) passed. [Typecheck](type.log) and [all six bundle checks](stage.log) passed before activation.
- [Strict saves](strict.log) passed two rounds each at 1,000, 323 and 300 people. [Disposable Chrome update](switch.log) kept the old page through four polls. One click restored the paused 323-person world with unchanged time, height, water and landform fingerprints. The simulation then advanced.
- [Medieval Chrome checks](final.log) in a synthetic late game set the age and resources directly to inspect the interface. Tested 62 tiles at 1280×720, all eight additions enabled and reachable by scrolling. No sampled tray overlaps or horizontal clipping. Checked 42 quantity rows, one smithy order, six hens and eight eggs. No browser errors.
- These checks do not close the [two-town and paid-production raid cases](../c00-engagement-dec24/README.md) or confirm long-run age progression. The next V04 check traces time spent walking to a new hearth while a local cook waits.

## Reproduction

Use Node 22 at the release commit. [Master threshold script](masters.mjs.txt), [1,000](thousand.mjs.txt) and [323](strict.mjs.txt) checks use the local scratch directory .play/shipmed. [Layout](layout.mjs.txt) and [update](switch.mjs.txt) use a separate test server on 8163, disposable generated fixtures and independent release links. Keep the staged and test links separate from the live server.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{age-medieval-buildings,post-defense-reload,defense-civilian-alarm,auto-hut-cost,age-classical-buildings,age-iron-buildings,henhouse,bronze-batch-orders,iron-batch-orders,local-update-guard,play-release,play-server,retain-release-assets,conflict-stand-down,defense-horn,demobilization-full-cache}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=1 scripts/{hearth-layout-contract,ui4-glance-layout,moment-feed}.test.mjs
npm run typecheck
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/shipmed/masters.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/shipmed/thousand.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/shipmed/strict.mjs && node --experimental-strip-types --import ./scripts/game-loader.mjs .play/assignment2/combined.mjs
```
