# Buildings of the first four ages

**BLUF.** Every building from the first camps to the end of the classical age is drawn new, in code, for all fourteen peoples. A whole town is one draw call where it was one per building.

## How it is made

`src/scene/build3d/`: `shell.ts` (triangles with shared corners, smooth normals, true texture sizes), `walls.ts`, `roofs.ts`, `props.ts`, `materials.ts`, and `early/`: `plans.ts` (ways of building), `peoples.ts` (which people uses which, age by age), `shelters.ts`, `works.ts`, `civic.ts`, `halls.ts`, `yard.ts`.

- One generator draws near, middle and far. All random numbers have names, so the three show the same house.
- The drawing follows people, age, plot and building number. Floors, wear, wealth and building work change that house, never into another.
- Work in progress: pegs and line, posts, walls, rafters, cover, door and yard. Nothing is squashed.
- Plots, doors and footings that the simulation uses are unchanged. Everything stays inside the plot, so a house is 4 to 5 m wide where many real ones were 8 to 15 m. Doors are 2 m because people are drawn 1.9 m tall.

## What each people builds, and why

The peoples are invented. Each borrows the building logic of a climate.

| People | Stone | Bronze | Iron | Classical | Comes from |
|---|---|---|---|---|---|
| Skoldar | tent, pole house, sunken house | turf or stave longhouse | turf and stone longhouse | stave house, plank roof | Outer stone walls, wooden inner walls, two rows of posts, probably turf roofs: Ullandhaug farm, about 350 to 550 AD [1] |
| Brythen | wattle hut, brush dome | roundhouse with porch | large roundhouse, stone tower | limewashed roundhouse | Earth-fast posts, wattle and daub, reed and straw: Butser Ancient Farm [2] |
| Aureline | porch house on a stone foot | flat white house, upper room | porch and apse houses | tiled court house | Houses of about 15 by 15 m round a court, sun-dried brick, plastered; street windows few and high: Olynthus [3] |
| Hanrei | sunken huts | hipped thatch on a terrace | framed walls, veranda | tiled roofs with raised corners | Floors about 1 m down, clay on wattle, thatch reaching over the entrance: Banpo [4] |
| Sahelan | round hut | round hut, first square house | walls with horns | buttressed house | Town of mud houses inside a mud-brick wall 3.3 m thick and 2 km round: Jenne-jeno [5] |
| Kaaltun | pole and thatch | on a low platform | on a plaster platform | painted hall, stepped temple | Small houses on platforms of 6 to 10 by 3 to 4 m, wattle and daub on a low stone or adobe wall, pole and thatch roof, set round a yard: Maya highlands [6] |
| Camps in the cold | tents, bone huts | | | | Shelters built almost wholly of mammoth bone about 18,000 years ago: Mezhyrich [7] |

[UNVERIFIED] The choices for Rusvolt (logs), Sandrill (field stone, dressed blocks), Tigrane (reed and mud brick, niched halls), Nilemark (battered mud walls, roof life, grain bins), Vedara (brick courts, barrel thatch, ringed mound), Steppan (sunken winter house, felt tent), Mekhari (stilts, saddle roof) and Quillan (fitted stone, steep grass roof), and all roof angles, follow general knowledge of such regions and were not checked against a source in this work.

1. University of Stavanger, uis.no/en/visit-iron-age-farm-ullandhaug
2. Current Archaeology 377, the-past.com, Butser Ancient Farm
3. MIT 21H.405, web.mit.edu/21h.405/www/olynthos/thehome.html
4. World History Encyclopedia, worldhistory.org/Banpo_Village (it calls every house round; the square ones here are [UNVERIFIED])
5. Penn Museum, Expedition, "Forgotten Tells of Mali"
6. R. M. Hill II, "Ancient Maya Houses", Expedition, Penn Museum, 1982 (late sites, used for the way of building)
7. Leiden University, November 2025, "Ice Age architecture"

## Cost

340 buildings, medium quality, average of eight towns (four peoples, two ages):

| Camera | Draw calls, before / now | Shadow draws | Triangles, before / now |
|---|---|---|---|
| 26 m | 125 / 3 | 72 / 1 | 77,200 / 58,000 |
| 70 m | 123 / 3 | 54 / 1 | 36,700 / 37,000 |
| 140 m | 82 / 3 | 3 / 1 | 11,900 / 15,100 |

Average building: 1,023 triangles near, 414 middle, 92 far, 18 as a far card. Buildings out of view are not sent to the graphics chip. `scripts/build3d.test.mjs` keeps these limits.

## Add or change

A people's list is in `peoples.ts`; the first number after a plan is its share. Contact sheets: `node tools/render-preview/revamp.mjs jobs.mjs out/`.
