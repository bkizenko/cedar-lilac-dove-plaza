# Visual assets, batch 1

**BLUF:** Nine animals (cattle, goat, sheep; female, male, young) are ready as GLB files. They are not wired into the game. Crops, soil, orchard, vine and pen pieces exist only as draft code in `tools/visual/farm.py` and are not exported.

| File | Game species / sex | LOD0 / 1 / 2 / 3 triangles |
|---|---|---|
| `animals/cattle_female_a`, `cattle_male_b`, `cattle_young_a` | `cattle` f, m, juvenile | 11.6k / 2.8k / 780 / 200 (young 6.6k) |
| `animals/goat_female_a`, `goat_male_b`, `goat_young_a` | `goat` f, m, juvenile | 12.1k / 2.8k / 760 / 180 (young 6.0k) |
| `animals/sheep_female_a`, `sheep_male_b`, `sheep_young_a` | `sheep` f, m, juvenile | 11.2k / 2.7k / 760 / 180 (young 5.8k) |

## Integration notes
- Metres, +Y up, faces +X, origin on the ground. The live rig's torso origin is mid-barrel, so the torso joint carries the height offset.
- Joints have the same ids, order, parents and pivots as `buildSkeleton` in `src/scene/animalModels.ts`, so existing poses apply. Juveniles have their own joint positions: drive them by rotation, not by copying adult pivots.
- One skinned mesh per LOD, nodes `<id>_LOD0..3`. The current animal layer instances rigid parts, so it needs either skinned drawing for near animals or a split by strongest joint.
- LOD0: one hide material with a 1024 base colour and normal map, plus `HW_Gloss` for eyes. LOD1 to 3: vertex colour only, shared `HW_Palette`, no textures.
- Suggested switch distances are in the root node's `extras.lodDistances`. Not measured in the game. LOD0 is heavy: cap how many are drawn.

## Checked
Files reload in Blender; joint ids and adult pivots match the rig; hooves sit within 5 mm of the ground. Not checked: three.js loading, animation deformation, frame rate.

## Rebuild
`pip install bpy scikit-image scipy pillow`, then `python3 tools/visual/build_animals.py [id ...]`. `export-skeletons.mjs` refreshes rig data if the skeleton changes.

Original work made for this game. No third-party models or textures.

## Stone Age and farm sets

`stone-age/` (15 files) and `farm/` (34 files). `manifest.json` lists triangles per LOD, size in metres and which building type each file is for.

- Metres, +Y up, ground origin, entrance faces +Z. Pen pieces run along +X from post to post, 2 m apart.
- Two shared materials: `HW_Palette` (solid) and `HW_Foliage` (double sided). Colour is in `COLOR_0`; there are no textures.
- Node names `<id>_LOD0`, `_LOD1`, `_LOD2`. Show one at a time.
- Rebuild with `python3 tools/visual/build_sets.py`. Check with `node tools/visual/check_glb.mjs`, which loads every file in three.js.
- Not wired into the game and not measured on the target Mac.
- Drafts that need more work: orchard trees, vines, flint mine.

## Surface textures

`textures/` holds seven tiling maps (straw, wood, hide, mud wall, rock, earth, grass), each with a colour and a normal map, made by `tools/visual/textures.py`. `tools/visual/scene_real.py` renders the models with them. The GLB files do not use them yet: they still carry vertex colour only.
