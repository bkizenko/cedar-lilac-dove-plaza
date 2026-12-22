# Hearthwild visual direction

21 December 2026 · Reference, implementation boundaries and next visual test

**A traveler should know whose village this is before reading its name.** From the ridge, a stream bends around a crowded landing. Down by the water, a rope dries on a peg. One porter brings a pot with the same rim pattern seen in a village across the strait. The landing, porter and pot should tell a true story about trade.

## What Boris chose

[Original conversation](parallel/chat-context/scenic-map-and-full-game.md) entries 574 and 612 identify the preferred styles and six landmarks. Entry 772 asks for the level of detail while questioning glossy mobile styling and obvious copies of historical cultures. Read the later [natural terrain correction](parallel/handoffs/claude-experience.md) alongside the [earlier visual brief](parallel/CLAUDE_VISUAL_FEEDBACK.md).

![Original six directions with H below E in the middle column](art-reference/style-options-D-I.png)

**Latest direction, 21 December.** E and G are the landscape references. Retire the environment in H. Keep useful building details from prior studies where they agree with plausible construction. Use the best detailed buildings already in the playable game as a quality floor. Show the span, bearing, opening and actual use of a structure. Keep palette and materials grounded in local resources and tools. Avoid fantasy silhouettes. The current work focuses on gameplay and architecture. A new environment pass can wait.

![The six approved landmark families](art-reference/approved-wonder-concepts.png)

The approved families are Ring Observatory, Crescent Harbor, Cascade Garden, Canyon Cistern, Assembly Court and Mill Market. Approval covers the concepts. Model fidelity, playable access, construction and performance need separate evidence.

## Reopen the work

[Open the offline model room](Hearthwild-Model-Room.html) for the original Option H study, three orbitable GLBs and thirteen comparison images. [Rebuild script](../scripts/diagnostics/art-review.mjs).

| Material | What it establishes |
|---|---|
| [All retained concepts](art-reference/INDEX.md) · [Gallery](art-reference/archive/index.html) · [Provenance](art-reference/VISUAL_TRANSFER_MANIFEST.json) | Original sheets, including alternatives, people, flags and armor. Keep outside the runtime bundle. |
| [Option H model study](art-reference/prototypes/option-h/option-h-model-proof.html) · [Geometry test](art-reference/prototypes/option-h/option-h-model-proof-check.mjs) | Seeded architecture and a waterwheel. The interactive study needs WebGL and Three.js from jsDelivr. The geometry check exercises construction, independent of lighting. |
| [Ring Observatory](art-reference/archive/3d-prototypes/ring-observatory.glb) · [Crescent Harbor](art-reference/archive/3d-prototypes/crescent-harbor.glb) · [Cascade Gardens](art-reference/archive/3d-prototypes/cascade-gardens.glb) | Actual 3D blockouts. [Model preview](art-reference/archive/3d-prototypes/wonder-blockouts-preview.png) and [integration gaps](art-reference/archive/3d-prototypes/README.md). |
| [Ten building traditions](renders/skins/approved-ten.png) · [Hanrei wonder models](renders/wonders/wonders-finished-hanrei.png) · [Watermill](renders/buildings/live-watermill-after.png) | Earlier renderer captures. Compare silhouette and construction. These frames do not carry final player sign-off. |

Entry 482 praises a map shown in `Screenshot 2026-11-10 at 18.44.56.png`. The transcript retains its filename. The original screenshot was absent from the project mirrors during this review. Do not substitute a similar seed or a concept image as that frame.

## First built example

| Original Sandrill forms | Dry terraces and shaded entrances |
| --- | --- |
| ![Former Sandrill](playtests/first-fire/sandrill-before.png) | ![Revised Sandrill](../public/peoples/sandrill.png) |

These stills use the game's near meshes and material tables with a separate offline camera and lighting rig. The [bake](../scripts/diagnostics/people-portraits.mjs) reads the actual generator. Housing and halls built from era 2 use the new shape. Huts in the first two eras keep the earlier low-cost local forms. All fourteen base peoples have one image each. Use the same camera and seed to compare later revisions. The old scale studies remain in the gallery only.

## First scene to earn the look

Build a working landing, two houses and a potter's yard on the same slope. Follow one real vessel through shaping, drying, firing and departure. Use [material culture](CULTURE_AND_MATERIAL_CIVILIZATION.md) for the distinction between a local object and an imported one.

- **Regional view.** Read the coast, tree masses, roof clusters, paths and a working harbor at a glance. Reserve saturated color for sails, banners and selected jobs. Let the far ridge lose contrast first. Keep unseen activity hidden even when shadows are on.
- **Village view.** Use roof pitch, wall course, entrance direction and shared courtyards to express one building tradition. A wet slope favors drainage and raised floors. A dry yard needs shade, a cistern and a sheltered firing area. Change floor plans within each tradition. Set steps and footings into the slope. A generic plinth hides bad contact.
- **Close view.** Show pegged joints, chipped rims, soot above the working hearth and damp stone near water. Use shared material masks. Put wear where use explains it. A half-built room exposes real frames. Empty shelves stay empty.
- **People.** At ordinary zoom distinguish carrying, hauling and waiting by posture and gait. Nearby, plant the feet, align hands to handles, shift weight under load and release the object at the actual handoff. Preserve identity through clothing, age and movement. Time sounds to the moment of contact. If a job stops, both motion and sound stop.
- **Weather and time.** Compare morning, noon, rain and winter from the same camera. Let wet paths darken and cloth dry according to local state. Protect silhouettes at night without making unlit buildings glow. Avoid orange tint across the whole scene.

## Current work and review procedure

The first browser check at 1280 × 720 showed a flat green opening and weak contact beneath villagers. The new dawn title scene and illustrated household orders are interface work. Two separate renderer changes are under review.

| Source | Scope | Check in the game |
|---|---|---|
| [Painterly terrain](../src/scene/painterTerrainShader.ts) | Reuse a seeded mipmapped texture for vegetation variation visible from the opening camera, around 58 m. | Sweep from water to hillside and back. Check tiling, flicker, shore edges and differences between wet and dry regions. Compare classic separately. |
| [Walker contacts](../src/scene/walkerContacts.ts) | A bounded, shared instance batch grounds feet and hooves, with shorter contacts when real shadows are present. | Follow a group up a slope, across a bridge and into fog. Reject double shadows, floating marks and visible contacts for hidden units. Verify selection still reaches the intended target. |

Repeat on the M1 MacBook Air with 8 GB shared memory. Start with Pine Strait 778, Red Fells 134 and Sungrass 12345, standard 1040 m. Then use an isolated copy of the 132-person village. Match camera, seed, graphics preset, season and speed across builds. Check the near slope under the camera during zoom, terrain clearance, smooth transitions between detail levels and selection visibility. Measure frame-time median and p95, draw calls, simulation time and memory trend separately. A headless simulation timing cannot establish rendering speed.

Use shared geometry, texture atlases and a bounded pool of nearby animated figures. Simplify distant joints, vegetation density and shadow reach before altering building identity. See [graphics research](research/graphics.md) for candidate techniques and version constraints. Retain a matched pair of screenshots and the performance record before promoting a visual change. Record player approval independently.
