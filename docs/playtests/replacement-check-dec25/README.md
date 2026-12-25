# Replacement release checks, December 25

**Hold for clock performance review.** On the M1 the new version drew more frames but the same village advanced about 14% more slowly at 1×. The production and axe compatibility fixes passed the local checks. 8126 still serves 73021bda. No release switch, restart, or interaction with the owner's game.

## Save and update checks

The [49 Node 22 checks](tests.txt) and [local build and browser checks](checks.txt) passed on c3cd0e9c790d7bb095dae7341df7f8e736554a03. This includes both legacy fixes, frame scheduling, storage, recovery, the server, the update guard and the battle notice tests. The [hosted build and type checks](../legacy-production-links-dec25/README.md) were run separately on the same source by the cloud team.

- Each of five previously copied save slots passed two strict round trips. The world seed, clock and unit and building IDs matched on each pass. The campaign, previous copy, protected checkpoint and both Lab slots were tested through the loader.
- In a disposable browser, New game, save and Continue worked. A separate copy of the latest campaign in the recovery export opened, saved and reopened with no simulation errors. Neither Lab slot changed during that operation. This test used the earlier recovery export. It says nothing about later changes in the live browser.
- A generated 323-person village remained paused through four checks for an update. All 184 old scripts and styles still matched byte for byte. The test clicked Update ready. The page reloaded once with the same population, terrain, water, landforms, clock and pause state. Resume advanced time without errors.

## Paired clock check

Same copied scene, camera, Apple M1 Metal and 1280×720 viewport, fresh isolated Chrome per run. The first four runs were in the order shown. Old means 73021bda and new means c3cd0e9c. The remaining runs are single observations on c3cd0e9c. Auto graphics chose different render scales. Each run warmed up for 15 seconds before about 10 seconds of measurement. Frame gaps are browser callbacks. FPS counts rendered frames.

| Run | Graphics | Speed | FPS | Sim seconds / second | Median gap ms | p95 gap ms | Render scale | Dropped wall seconds |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| old-1 | Auto | 1 | 25.66 | 0.855 | 33.4 | 66.7 | 0.6 | 1.450 |
| new-1 | Auto | 1 | 39.04 | 0.764 | 16.7 | 50.0 | 1 | 2.400 |
| new-2 | Auto | 1 | 35.00 | 0.703 | 33.3 | 50.0 | 1 | 2.983 |
| old-2 | Auto | 1 | 25.49 | 0.846 | 33.3 | 66.7 | 0.6 | 1.550 |
| low-1 | Low | 1 | 48.24 | 0.695 | 16.7 | 33.4 | 1 | 3.066 |
| low-16 | Low | 16 | 16.63 | 8.665 | 50.1 | 83.4 | 1 | 4.566 |
| repl16 | Auto | 16 | 17.53 | 8.045 | 50.1 | 99.9 | 1 | 4.999 |

The Auto averages moved from 25.57 to 37.02 FPS, while simulated seconds per real second fell from 0.850 to 0.733. The scheduler discarded 1.50 versus 2.69 seconds of wall time per sample. That accounts for the clock difference within the frame interval. This is lost pacing, not evidence of missing saved events. Changing to Low alone did not recover 1× in this sample. At 16× the effective clock was around 8×. The runs do not isolate one cause or establish sustained performance.

The [aggregate timing data](timings.json) include the simulation, scene, draw and UI costs. The new simulation samples may be parts of steps. Comparing their duration directly with older whole steps would give a misleading result.

## Reproduction

Run the checks in a disposable checkout with Node 22 and dependencies available. The comparison uses only the included aggregate data.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{legacy-axe-wear,legacy-production-links,save-roundtrip-defaults,save-roundtrip-legacy,save-recovery-presence,play-server,play-release,local-update-guard,battle-field-notices,engine-frame-clock,frame-simulation,frame-observability}.test.mjs
node docs/playtests/replacement-check-dec25/compare.mjs
```

The [sampler](measure.mjs) takes a Playwright page with an already opened, paused village in an isolated profile. Use the same generated late village on both builds. For the Low rows choose Low in the disposable profile before invoking the sampler. Original saves, storage and camera coordinates are omitted.

## Next and design review

Check whether the cost of drawing an extra frame midway through a step outweighs splitting that step. Compare the clock, frame gaps and completed steps on the same village before changing any scheduling rules. Continue the separate two-town defense study while waiting for a replacement pin.

This check covers normal New game and saves for all societies. No player rules, AI goals, materials or controls changed. A player would see smoother motion but a slower village clock in this scene. Owner review remains pending.
