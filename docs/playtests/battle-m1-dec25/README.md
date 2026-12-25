# Apple M1 battle check, December 25

Both character renderers delivered about 60 frames per second at 1280×720 in a disposable Chrome profile. With 200 against 200 the new people reduced the mean time inside the game frame from 7.60 to 5.72 ms during combat. Both versions drew all 400 soldiers during setup. Neither fell back to the old block figures. The GPU query times were similar.

## Character branch

Tested the tip 751a4ce1482f269e3fcef186445799a7c27c82cd of claude/team-life3d, a descendant of the requested 4544d39b7. This was an isolated build. It is separate from main and the live game. The new characters are called human here. Rig is the earlier renderer selected with the people and animals URL options.

| Per side | People | Phase | FPS | Main ms | Main p95 | GPU ms | Gap p95 | People draws | People triangles | All draws | Samples |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 50 | rig | ready | 59.99 | 3.52 | 4.20 | 16.73 | 18.50 | 194 | 89000 | 243 | 360 |
| 50 | rig | fight | 59.98 | 3.70 | 5.40 | 15.73 | 18.50 | 195 | 88408 | 245 | 600 |
| 50 | human | ready | 59.99 | 2.78 | 4.60 | 16.40 | 18.70 | 27 | 67184 | 76 | 360 |
| 50 | human | fight | 59.99 | 3.08 | 5.00 | 15.85 | 18.60 | 26 | 60154 | 76 | 600 |
| 200 | rig | ready | 60.00 | 4.59 | 5.60 | 15.94 | 18.40 | 302 | 237518 | 351 | 360 |
| 200 | rig | fight | 59.99 | 7.60 | 12.50 | 15.50 | 19.60 | 377 | 250310 | 427 | 600 |
| 200 | human | ready | 59.99 | 3.87 | 5.50 | 15.70 | 17.00 | 27 | 268574 | 76 | 360 |
| 200 | human | fight | 60.00 | 5.72 | 10.40 | 15.34 | 18.80 | 30 | 242126 | 80 | 601 |

All four runs used Chrome on Metal, medium quality, a 1.0 render scale, a 1.0 pixel ratio, speed 1× and the same fixed camera 138 m from its focus. Each side fielded 26 spearmen, 14 archers and 10 swordsmen or four times those counts. Each run warmed up for 5.5 seconds, measured six seconds before Attack and ten seconds from the first damage. These are single samples. Combat and casualties vary between runs.

- Main measures elapsed time inside the game frame on the browser main thread, including any waits. It excludes unrelated browser work. Gap is the interval between frame starts in milliseconds.
- GPU measures elapsed time around the whole scene render using EXT_disjoint_timer_query_webgl2. All queries returned and none were disjoint. These are elapsed intervals that may include waiting. They cannot establish GPU utilization or be added to main time.
- Draw calls and triangles are snapshots at the end of each interval. No page or simulation errors occurred. The isolated browser blocked an external stylesheet. The raw files retain the resulting console warning.

[Earlier 50](rig-50.json) · [New 50](human-50.json) · [Earlier 200](rig-200.json) · [New 200](human-200.json)

![Close view of the new fighters after measurement](close.png)

The close view shows red and blue clothing and several overlapping spears. Gold selection rings remain visible. Battle overlaps the left toolbar on this branch. The village needs strip also appears above the field. A 200-a-side fight triggered a modal raid warning with both renderers. Both first attempts timed out on Attack. Dismissing the warning through its button allowed the measured fights to proceed.

## Repeat

Use Node 22, Playwright and an empty local build directory in a separate checkout of 751a4ce1 with dependencies available. Run the build only inside that disposable checkout. Copy the two scripts there from this folder and run from the checkout root. The local test server binds an ephemeral port. The harness only opens the battle sandbox and blocks nonlocal requests.

```sh
node scripts/local-publish.mjs
node bench.mjs .play/current ./results human:50 rig:50 rig:200 human:200
node compare.mjs ./results
```

## Main integration

ee6fe503 passed [type checking, local and hosted bundles and both workers](build.txt).

On 98f3ea99 the regression test detected 140 raiders in a practice fight. The field has no village to defend. A separate run exposed a prisoner who had accumulated 74.8 seconds of hunger. The [two failing checks before the fixes](regressions.txt) cover the warning and the escort rule.

- Integrated the field-only alert and basic needs guards from c25c87d3. Actual village raids still raise urgent notices in manual play. Captives on either side now follow the same food and water rules as the other fighters in this sandbox. Escort, release and survival in a village are unchanged.
- The first camera adjustment still left most soldiers behind the panels. The opening camera now uses the formation width, rear rank and available space between the selection panel and the map. At 1280×720 all 48 friendly centers in the opening formation and all 200 after setup projected onto unobstructed canvas. The default view prioritizes the friendly army. The enemy may be off screen until the camera moves or zooms out.
- Battle now occupies the unused village stores position. The intermediate top-center placement overlapped More stores. At the final position it intersected no other button in the three measured views. The Deeds toast and selection rings are still visible.

[Opening](opening.jpg) · [200 against 200](deployed.jpg) · [First contact](contact.jpg) · [Browser checks](browser.txt)

[96 focused checks](tests.txt) passed after the alert and captive changes. The final framing adjustment was verified separately in Chrome using [verify.mjs](verify.mjs) on the main build. Setup accepted both armies, Attack worked without dismissal and the fight reached first damage with no page or simulation errors. Neither the campaign nor the Lab was opened.

```sh
export NODE_OPTIONS=--experimental-strip-types; node --experimental-strip-types --import ./scripts/game-loader.mjs --test --test-concurrency=2 scripts/{battle-field-notices,critical-notice,hearth-first-needs,hearth-glance-reads,hearth-glance,hearth-glance-ui,battle-field,captivity,prisoner-guard-queries,custody-guard-query}.test.mjs
node verify.mjs .play/current ./screens
```

## Design review and next step

The field rules apply equally to both armies. Ordinary New game survival, work and raids are unchanged. No materials, AI goals, campaign controls or new buttons were added. A player can start a large battle without clearing a village alarm first. Owner review pending. Retest the replacement release with the save fix and the village clock checks before changing 8126. Recheck the camera when the full UI and character branches meet.
