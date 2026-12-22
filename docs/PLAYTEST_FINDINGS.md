# First fire · observed play and limitations

21 December 2026 · Mac · Node 22.15.0 · local production snapshots. [Long runs](PLAYTEST_JOURNAL.md) · [Evidence index](FEATURE_LEDGER.md) · [Reproduction](CURRENT_HANDOFF.md)

## A real journey through the interface

[Title](playtests/first-fire/title.jpg) · [Setup](playtests/first-fire/setup.jpg) · [Camp](playtests/first-fire/coast.jpg) · [Pottery](playtests/first-fire/craft.jpg) · [Reopened journal](playtests/first-fire/journal.jpg)

1. On the new 8126 origin, build decefa0, Return opened New game. Selecting Pine Strait showed Archipelago, Standard and seed 778. The form originally hid Begin below the fold. On c6f1c81 the four selectors fit in two rows and Begin was visible at 1280×720. The title and four first captures are from c6f1c81. The journal capture is from 6f3a1cf.
2. Pressed X in the running settlement. Saw the order for a scout to pack travel food. Opening L displayed the older ledger. Opening Village → Craft instead showed water vessels and two tunics, four missing clay, enough logs, an absent hearth and drying rack. Place cooking hearth and Survey were reachable. Corrected the shortcut description and guide. Did not play a full pottery cycle in-browser.
3. A field note reported that Gregarorn had seen a fishing ground 32 metres from camp. The Look there action appeared. After the release switch and reload, Continue offered seed 778. Journeys → Journal held the same find, distance and Send fisher action. A second ground later appeared. An automatic approval check blocked dispatch from a restored camp because it could autosave. No browser dispatch was made from the restored village. The engine-level worker test uses disposable game state.
4. The right-hand map initially truncated its own tab names. Its journal later overlapped the needs stack. Changed the map label to icon-only on short screens and reserved the open dock's height. In the final 720p capture the alert area ended at y=273.3 and the map tabs began at y=276. There is little spare space and scrolling is still necessary. No recent browser error entries were reported during the final check.
5. Green ground looked almost solid at the old opening distance. Seeded mottling, cooler shaded patches and walker contact appeared on the later build. Shape and lighting are still far from the carved H concept. The new title is a separate original illustration. Browser audio included shore sounds, birds and a faint pitched layer. The focused 12-second offline music check led to softer reed attacks. Long-session balance, comparative live listening and whether the tune is liked remain open.

## The second playable update

The title showed a611ddd and Continue still showed the seed 778 test village. Verified all 14 served PNGs matched the generated files. At 511 × 623, selecting Sandrill initially left the hall behind the sticky Begin action on 56005db. The next release positioned the selected people and resized the preview. On a611ddd the whole image and launch action were simultaneously visible. Right selected Nilemark and changed the picture. Left returned to Sandrill. No new world was created in this check. The [two Sandrill renders](ART_DIRECTION_MASTER.md) use actual building geometry, an offline camera and lighting. The world at era 2 still needs a player review.

A 112-test run covered buildings, ground support, material budgets, setup and early guidance. A 20-test repeat covered the final picker change and overlaps that run. The old baseline reproduced failures for dedicated late industrial geometry and the placement preview assertion after structural tilt was added. Tests now verify six dedicated industrial models and the shared placement path including tilt. The shelter and store guide tests also exercised real Pine Strait UI components. Complete live placement with Enter and cancellation with Escape remain unverified in a browser.

## Three seeded starts, 90 seconds per run

Ran [campaign-openings.mjs](../scripts/diagnostics/campaign-openings.mjs) with the real generation 21 reset, full new-game options, Wild Craft, a single Explore command and 900 steps of 0.1 seconds per seed. Before used 1b4cb7d tracked source over the working tree for missing project files. After used the first gameplay increment. Browser, build and system load varied. The timings below are diagnostic observations, not evidence of an improvement. They exclude rendering, the music mixer and later visual changes.

| Valley | Trees / fish / iron within 80 m | Finds | People left before / after | p50 before → after, ms | p95 before → after, ms | p99 before → after, ms |
| --- | --- | --- | --- | --- | --- | --- |
| Pine Strait 778 | 102 / 2 / 0 | Fish, forage | 5 / 5 | 10.19 → 7.44 | 31.53 → 26.42 | 63.78 → 54.21 |
| Red Fells 134 | 106 / 21 / 5 | Fish, forage | 4 / 4 | 11.62 → 9.76 | 74.42 → 40.23 | 772.39 → 997.83 |
| Sungrass 12345 | 29 / 0 / 0 | None | 5 / 5 | 6.88 → 8.89 | 25.58 → 62.32 | 166.33 → 498.91 |

A radial count can include inaccessible stock. The Red Fells spikes and quiet Sungrass trip merit investigation. In the separate browser run the coast showed 4/5 at the later check, versus five at the 90-second headless sample. The cause was not determined. Do not promise a safe starting route, identical outcomes, or a sustained frame rate.

## Regression evidence

- TypeScript emitted no errors. Six production client and worker chunks evaluated successfully after each local publish.
- 53 focused gameplay, HUD, seed, discovery, production, governance and trade tests passed. A separate 23-test dock and layout run passed after the overlap change. Counts overlap.
- The 67-test audio run passed. Both new score tests passed again after envelope tuning. Terrain checks passed 33 tests and people and animal checks passed 29. A synthetic walker contact test estimated 0.253 ms per update at the 288-instance cap on a flat surface. It omits real terrain lookup cost and GPU work.
- [Ruler and hall probes](PLAYTEST_JOURNAL.md) include 1,492 changes of ruler in 240 modeled societies over 150 ruler years and 22 targeted checks. The simulated village test lasted at least five ruler years. These are different clocks.
- Read the 132-person backup into memory, decoded, encoded, serialized, decoded again and refreshed geographic influence. The same 132 residents, 166 buildings, 10 finished halls, two autonomous and two chartered towns, eight parties, and 192² ownership grid survived. There were 1,879 player, 124 foreign and 379 contested cells, with no open water claimed. Original bytes unchanged. This is a compatibility check, not a live restoration over the player's active slot.

No full 98-item reassessment, formal accessibility audit, all-era playthrough, release-wide stress benchmark or player acceptance is claimed.
