# Dec 24 · Gates, village saves and hen keepers

The 8126 build includes 7de7a0c0203741a3a8fa0a46a651f2c12d49671d and a follow-up for flock formation. The earlier [kitchen ingredient checks](../review24-dec24/README.md) are included. The subsequent food range optimization is separate.

## What changed

- An automatic gate remembers the last nearby armed threat for 15 simulation seconds. In a controlled case an archer paced across the 16 m boundary every 0.2 seconds. The gate changed once in 40 steps and reopened after the delay. An ordinary unarmed neighbour and an envoy did not trigger it. The timer lasts for the current session. People whose route crosses the new barrier must find a new way. A distant unobstructed route continued, and a previously failed route was eligible for retry on reopening.
- Pots and baskets can leave the store before their maker records are updated. On save and load, excess counts are reduced to actual inventory. Tests cover old snapshots, both societies, zero stock, retained provenance, invalid sites and unpaid or corrupted production. No new goods were issued.
- [The first candidate](initial-tests.log) failed the unchanged seeded player flock test. [Before](henprev.log) and [candidate](hencurrent.log) reproduced the difference. [Tracing](why.log) showed eight interruptions by building, crop gathering and production orders, including a builder taken 11.9 seconds into a 14-second catch. The trip now reserves its keeper with the other planners. Direct movement and emergencies still release the person. The reservation is temporary and does not enter saves.
- [Initial focused checks](first.log) exposed two test setup problems [also present before the patch](previous.log). The bare renderer now has its team and mourning maps. The second preview requests immediate refresh to bypass the normal 65 ms pointer throttle. The old pottery test now checks that raw surplus notes fail validation, old notes repair on decode, and malformed provenance is still refused. The placement, cost, firing, gate orientation and route assertions remain.

## Checks

[Live verification](live.log) matched health, HTML and entry bytes for 2026-12-24T11-22-11-541Z from 13667f53c39445a3021c1b438b06a481d312d2b0. All 100 prior JS and CSS files still served byte for byte. Rollback 2026-12-24T10-37-01-885Z remains available. No owner session, campaign or Lab checkpoint was opened.

- [84 release checks](tests.log) and [25 focused checks](focused.log) passed, including the original player and rival flock cases. [Types](type.log) and [six evaluated bundles](stage.log) passed.
- [Strict saves](strict.log) passed two rounds each at 1,000, 323 and 300 people. [Disposable Chrome](switch.log) kept the old page paused through four polls. One Update ready click preserved time, terrain, water, landforms and population. The [323-person village](updated.jpg) resumed and advanced.
- [Chrome sample](final.log) on the generated [1,000-person map](final.jpg) at 1280×720, Auto enabled, requested 16×, 14.93 seconds measured after warmup. Observed 6.63 FPS, 3.54× actual, 150.8 ms mean frame, 258.9 ms p95, 569.3 ms worst. No browser or simulation errors. The map starts without gates. The [preceding sample](../review24-dec24/README.md) recorded 7.29 FPS and 3.89×. A single pair cannot establish a general speed change. Hunger and losses remain visible. Next check fixed food searches separately from moving prey.

## Design check

Gates, route retention, inventory and flock reservations apply to every society under the same conditions in ordinary games. Auto starts off. Gate decisions follow nearby danger, inventory notes follow stock, and a short flock sends a keeper. No new resources, appearances or controls. No control overlap seen in the sampled 1280×720 screens. A distant gate can close while villagers continue their work, and spent pots no longer block saving for excess maker notes.

## Reproduction

Use Node 22 and the repository root. Disposable probes used generated villages. Restore the attached script copies under .play/shipgate without the .txt suffix. The switch probe needs an isolated server on 8165 with test-current initially pointing at the predecessor and stage-current pointing at the candidate. Do not target the live link. The interruption trace used the original 7de7a0c tree and henhook.mjs.

```sh
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=3 scripts/{age-medieval-buildings,post-defense-reload,defense-civilian-alarm,auto-hut-cost,age-classical-buildings,age-iron-buildings,henhouse,bronze-batch-orders,iron-batch-orders,local-update-guard,play-release,play-server,retain-release-assets,conflict-stand-down,defense-horn,demobilization-full-cache}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{gate-pottery-release,hen-trip-commitment}.test.mjs scripts/{gate-geometry,gate-routing,gate-integration,pottery,pottery-workload,annexation-shape-catalogue}.test.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/shipgate/thousand.mjs
node --experimental-strip-types --import ./scripts/game-loader.mjs .play/shipgate/strict.mjs
node .play/shipgate/switch.mjs
node .play/shipgate/measure.mjs final
```
