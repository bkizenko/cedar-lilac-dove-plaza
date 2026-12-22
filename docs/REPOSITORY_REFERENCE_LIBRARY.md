# Repository reference library

21 December 2026 · Hearthwild source baseline `decefa0`

The six investigations contain **55 reviews of 53 distinct codebases**. All 33 requested projects are covered, plus 20 independent selections. OpenRA and Unciv each have a second review from a different discipline. The old pmndrs/maath address resolves to pmndrs/math and counts once. Downstream examples cited to check adoption, papers and seven candidate media sources are excluded.

Use the question column to find the appropriate investigation. Each file contains the exact upstream source paths and inspected revisions, along with evidence about tests, licensing, activity or limitations. The files discuss implementation and issues. The team did not run upstream test suites, benchmark candidate libraries inside Hearthwild or play every upstream game. Repository popularity does not establish that an algorithm will improve this simulation.

| Question | Investigation and section | Reviews |
| --- | --- | ---: |
| Can two towns promise the same fish? Who pays when it spoils? | [Logistics · What to borrow](research/logistics.md#what-to-borrow), cases 1–9 | 9 |
| Whose word binds a new ruler? Who replaces a lost crew? | [Societies · Negotiating under uncertainty](research/societies.md#negotiating-under-uncertainty), [generations](research/societies.md#making-generations-matter) and [crisis governance](research/societies.md#governing-a-crisis-without-using-every-frame) | 10 |
| Can a long journey be checked without delaying a village command? | [Navigation · Evidence](research/navigation.md#evidence), cases 1–10 | 10 |
| Why does a nearby tree pop into view? What costs a frame? | [Graphics](research/graphics.md), cases 1–10 and [comparison protocol](research/graphics.md#comparison-protocol) | 10 |
| How can a song recall this civilization? Can a story change real orders? | [Audio and narrative](research/audio.md), five sound and three story sections, followed by [media sources](research/audio.md#free-asset-intake) | 8 |
| Can we reproduce a missing button, slow frame or duplicate delivery? | [Testing](research/testing.md), cases 1–8 and [execution order](research/testing.md#evidence-and-execution-order) | 8 |

## Complete lookup

Lists use each investigation's reading order. A plus sign identifies an independent selection. Search the linked document for the name or case number to reach the evidence.

| File | Source repositories |
| --- | --- |
| [Logistics](research/logistics.md) | 1 widelands/widelands · 2 unknown-horizons/unknown-horizons · 3 FreeCol/freecol · 4 OpenTTD/OpenTTD · 5 endless-sky/endless-sky · 6 +Anuken/Mindustry · 7 OpenRA/OpenRA · 8 +simutrans/simutrans · 9 yairm210/Unciv |
| [Societies](research/societies.md) | +freeciv/freeciv · yairm210/Unciv · +miki151/keeperrl · ShiJbey/neighborly · +ClanGenOfficial/clangen · wesnoth/wesnoth · OpenRA/OpenRA · SFTtech/openage · +DFHack/dfhack · CleverRaven/Cataclysm-DDA |
| [Navigation](research/navigation.md) | 1 Mugen87/yuka · 2 anvaka/ngraph.path · 3 graphology/graphology · 4 mourner/rbush · 5 mourner/flatbush · 6 mourner/tinyqueue · 7 ondras/rot.js · 8 +recastnavigation/recastnavigation · 9 +qiao/PathFinding.js · 10 +mourner/kdbush |
| [Graphics](research/graphics.md) | 1 mrdoob/three.js · 2 gkjohnson/three-mesh-bvh · 3 zeux/meshoptimizer · 4 donmccurdy/glTF-Transform · 5 pmndrs/maath · 6 pmndrs/detect-gpu · 7 Azgaar/Fantasy-Map-Generator · 8 MovingBlocks/Terasology · 9 +mapbox/martini · 10 +agargaro/instanced-mesh |
| [Audio and narrative](research/audio.md) | Tonejs/Tone.js · KilledByAPixel/ZzFX · +goldfire/howler.js · +pixijs/sound · +katspaugh/wavesurfer.js · y-lohse/inkjs · +inkle/ink · +YarnSpinnerTool/YarnSpinner |
| [Testing](research/testing.md) | 1 dubzzz/fast-check · 2 +sinonjs/fake-timers · 3 +microsoft/playwright · 4 +mapbox/pixelmatch · 5 +dequelabs/axe-core · 6 mrdoob/stats.js · 7 BabylonJS/Spector.js · 8 greggman/webgl-lint |

## How to extend this record

Before spending another session investigating the same project, read its local decision in [the integration plan](REUSE_AND_INTEGRATION_PLAN.md). Reopen an entry when a new defect, changed license, version mismatch or measurement challenges that decision. Record the inspected commit, upstream file and line link, failure case or test, license at that commit, relevant Hearthwild path and a test that could change the decision. Preserve old evidence when comparing versions. Record any actual import separately in [third-party licenses](THIRD_PARTY_LICENSES.md).
