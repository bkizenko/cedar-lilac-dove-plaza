# Hearthwild visual plan

**BLUF:** Aim for better-than-Dawn-of-Man buildings, land and people up close, and Civ VII variety across 14 peoples and 8 ages. Do it in small batches. Nothing reaches the game until Boris has seen that batch and said yes. The old look stays switchable until the new one is accepted.

## What is realistic
- **Close:** full clothing, faces, fur, tools. Only a few dozen people ever use this version.
- **Middle:** hundreds of people and buildings in lighter versions. This is the hardest view to draw.
- **Far:** very simple people (about 190 triangles), simple trees, no grass blades.
- **Not realistic in a browser on an 8 GB Mac:** film-style hair, every leaf drawn, reflections everywhere, thousands of close-up bodies at once.
- **Not measured yet:** frame rate on Boris's Mac. The "Hearthwild scale test" page measures it. Set the final budget from that result.
- The test page only draws. The real game also runs the simulation, which was already slow in Codex's 21 December notes. Fix that alongside; art cannot.

## How each batch works
1. One subject only, on its own branch.
2. Boris sees it in a test page or picture first.
3. It goes into the game behind a switch, old look still there.
4. Report frame rate before and after, same save, same view. If it gets slower than agreed, it does not go in.
5. Boris says yes. Then it merges, then the next batch starts.

## Batches, in order
1. **People:** man, woman, child, elder. Walking with real knees and elbows.
2. **Stone Age village:** the finished buildings, plus hall, pottery, weaving, well, palisade and gate.
3. **Land:** ground, paths, trees, grass, river, seasons, light.
4. **Animals:** wild and tame.
5. **Work:** tools, loads, carts, each job recognisable from above.
6. **Three peoples:** Brythen, Aureline, Hanrei, to prove the parts swap cleanly.
7. **Each later age,** one at a time, then the other eleven peoples.

## Dawn of Man, carried through every age
Dawn of Man stops at the Iron Age. Each row takes one of its jobs forward. Each people then changes the walls, roof, openings, colours and ornament, not the job.

| Job | Stone | Bronze | Iron | Classical | Medieval | Renaissance | Industrial | Electric |
|---|---|---|---|---|---|---|---|---|
| Hearth, meeting place | Fire ring | Hearth house | Chief's hall | Forum, agora | Market cross, guildhall | Town hall, arcade | Civic hall, clock | City hall, radio mast |
| Home | Tent, brush hut, round hut | Roundhouse, courtyard house | Longhouse, stone house | Atrium house, flats over shops | Timber house, tower house | Townhouse, palazzo | Terraces, tenements | Apartment block, suburb |
| Food store | Pit, raised store | Granary | Post granary | State granary | Tithe barn | Grain hall | Silo, warehouse | Cold store, elevator |
| Goods store | Wood and stone piles | Storehouse | Warehouse | Harbour warehouse | Cellar, cloth hall | Merchant depot | Rail goods shed | Freight depot |
| Drying, curing | Meat and hide racks | Smokehouse | Salt pans | Fish-sauce works | Smokehouse, salting shed | Curing house | Cannery | Packing plant |
| Grain to bread | Hand stone | Saddle quern, oven | Rotary quern | Animal mill, bakery | Watermill, windmill | Tower mill, bakehouse | Steam mill | Electric mill, bakery |
| Drink | Skins, gourds | Brew jars | Brewery | Wine press, tavern | Alehouse | Distillery | Steam brewery | Bottling plant |
| Tools | Knapping spot | Workshop | Smithy | Workshop row | Guild workshop | Clock and instrument shop | Factory | Assembly plant |
| Metal | None | Copper and tin mine, pit furnace | Bloomery, iron mine | Deep mine, water wheel | Blast furnace | Foundry | Coke furnace, steelworks | Electric furnace |
| Fuel | Wood pile | Charcoal pit | Charcoal pits | Hypocaust stores | Charcoal, peat | Coal pit | Colliery, gasworks | Oil depot, power station |
| Cloth and hide | Tanning yard | Weaver, tanner | Upright loom | Dye works, fuller | Fulling mill, tailor | Silk and lace works | Cotton mill | Garment factory |
| Pots, brick, glass | Clay pit, open firing | Pottery kiln | Wheel pottery | Brick, glass, concrete | Tile kiln, stained glass | Glasshouse, faience | Brickworks | Plate glass works |
| Water | River, skins | Well | Cistern | Aqueduct, baths | Conduit, wells | Fountains | Pumping station | Water tower, mains |
| Animals | Tamed dogs, pen | Stable, fold | Byre | Stud, dovecote | Stable, kennels | Riding school | Dairy, stockyard | Mechanised farm |
| Moving goods | Sledge, dugout | Cart, plank boat | Wagon, sail | Paved road, merchant ship | Packhorse, cog | Coach, caravel | Rail, steamship | Truck, tram, freighter |
| Crossing | Log | Plank bridge | Timber bridge | Stone arch | Fortified bridge | Bridge with shops | Iron truss | Steel, concrete |
| Defence | Brush fence | Palisade | Rampart, gate | Stone wall, towers | Castle, town wall | Star fort | Battery, barracks | Bunker, radar |
| Lookout | Rock, tree platform | Watchtower | Guard tower | Signal tower | Beacon | Spyglass tower | Lighthouse | Radio tower |
| Weapons | Spear, sling, bow | Bronze spear, sword | Iron sword, shield | Drilled ranks, siege engines | Mail, crossbow, longbow | Pike, matchlock, cannon | Rifle, artillery | Machine gun, tank, aircraft |
| Belief, memory | Skull pole, menhir, cairn | Stone circle, barrow | Shrine grove | Temple | Church, mosque, stupa | Domed sanctuary | Revival church, cemetery | Memorial, modern shrine |
| Learning | Storytelling fire | Scribe's house | Bard's hall | Library, academy | Monastery, madrasa | Printing house, university | School, museum | Laboratory, cinema |
| Wonder | Great megalith | Ziggurat, pyramid | Hill sanctuary | Amphitheatre, great library | Cathedral | Great dome | Iron tower, rail terminal | Skyscraper, dam |
| Clothes | Hide, fur, first cloth | Wool, linen | Dyed wool, brooches | Draped cloth, sandals | Hoods, tunics, boots | Doublets, gowns | Coats, shawls, caps | Suits, dresses, overalls |

**Check before building:** the table is a game design guide, not a sourced history. Dates differ by region, so each people takes the version that fits its own history, and each item needs a source check when its batch starts.

**From Civ VII:** the 50-civilisation idea list stays in `docs/BUILD_THIS.md`. Use it for each people's special building, unit and wonder. Inspired by, never copied.

## People in the test (preview only, not approved, do not wire into the game)
- Built on the MakeHuman base body, which its makers release under CC0 (free, commercial use allowed): https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md
- Clothes, hair, fur, textures and the walk were made for Hearthwild.
- Triangles by distance: about 9,400 to 13,000, then 2,300 to 2,900, then 600 to 850, then 190.
- The whole crowd shares one baked walk per body. Current game people have rigid legs with no knees and move seven separate pieces each.
