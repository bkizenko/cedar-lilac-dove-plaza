# Hearthwild visual master list

**BLUF:** 255 visuals cover every age. 100 have their own model in the game today, 74 are missing, and 81 are partial, object-only, stand-ins or share another building's model. Claude has made new art for 23 of them; none of it is wired into the game yet. Target quality is at least Dawn of Man, with original designs. Batches 1 to 3 follow Codex's critical list; batches 4 to 8 go age by age.

"In the game now" was read from the code, not checked by eye in the running game. New art is on branch `claude/visual-batch-1` under `assets/visual/`; `assets/visual/manifest.json` maps each file to its use.

## 1 Land and water

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| Water | Open sea and lakes | All ages | Has its own model | Not started | Clear shallows, deeper blue offshore, soft wind ripples | Dawn of Man, Civ VI | water |
| Water | River | All ages | Has its own model | Not started | Visible gentle flow, wet banks, foam only at real rapids | Dawn of Man, Civ VI | water |
| Water | Shoreline and banks | All ages | Has its own model | Not started | Wet sand to dry sand to grass, reeds, stones; no hard white edge | Dawn of Man, Civ VI | shoreline |
| Water | Winter ice | All ages | Missing | Not started | Ice grows from the banks in, cracks, dark water in the middle | Dawn of Man |  |
| Water | Waterfall and rapids | All ages | Has its own model | Not started | Broken rock, mist, foam trail |  | waterfall |
| Terrain | Temperate grassland | All ages | Has its own model | Not started | Mixed grass heights, bare patches, flowers by season | Civ VI, Dawn of Man | terrain |
| Terrain | Rocky steppe | All ages | Has its own model | Not started | Dry grass, stone outcrops, long views | Civ VI | terrain |
| Terrain | Desert, dunes and oasis | All ages | Partly there | Not started | Wind-shaped dunes, dry scrub, palms only at water | Civ VI | terrain |
| Terrain | Wetland and marsh | All ages | Partly there | Not started | Standing water, reeds, sedge, dead trees | Civ VI | terrain |
| Terrain | Snow, tundra and alpine | All ages | Partly there | Not started | Snow lies by slope and wind, exposed rock ridges | Civ VI, Dawn of Man | terrain |
| Terrain | Cliffs and rock strata | All ages | Has its own model | Not started | Layered broken faces, scree at the foot | Dawn of Man | painterGeology |
| Terrain | Broadleaf trees: oak, beech, birch, chestnut | All ages | Has its own model | Not started | Grouped in natural stands, four seasons | Dawn of Man | treeSet |
| Terrain | Conifers: pine, spruce, fir | All ages | Has its own model | Not started | Height and age variety, snow load | Dawn of Man | treeSet |
| Terrain | Palms, olives, fruit trees | All ages | Partly there | Not started | Orchard rows and wild strays; blossom and fruit | Dawn of Man, Civ VI | treeSet |
| Terrain | Berry bushes | All ages | Has its own model | Not started | Berries visible only when there is food left | Dawn of Man | wildPlants |
| Terrain | Stone, flint, clay and ore outcrops | All ages | Partly there | Not started | Each ore reads by colour: green copper, rust iron, dark tin | Dawn of Man, Civ VI | resourceSurface |

## 2 Farms and animals

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| Fields | Wheat, four growth stages | Neolithic | Has its own model | Made, not in game | Rows, ears, stubble | Dawn of Man, Civ VI | farm |
| Fields | Barley, four growth stages | Neolithic | Shares another model | Made, not in game | Drooping bearded ears | Dawn of Man | farm |
| Fields | Peas, lentils and beans | Neolithic | Has its own model | Made, not in game | Low bushes and pods | Dawn of Man | farm |
| Fields | Flax | Neolithic | Missing | Made, not in game | Blue flowers, then brown seed heads | Dawn of Man |  |
| Fields | Fallow and tilled soil tiles | Neolithic | Has its own model | Draft | Tiles join with no seam |  | farm |
| Fields | Vineyard | Bronze | Shares another model | Draft | Trellised vine, bare to grapes | Civ VI | vineyard |
| Fields | Olive and apple orchard | Bronze | Shares another model | Draft | Gnarled olives, rounded apple trees, planted in rows | Dawn of Man, Civ VI | vineyard |
| Fields | Rice and terraced fields | Bronze | Partly there | Not started | Flooded paddies; stone terraces as an upgrade | Civ VI | farm |
| Animals | Goat | Neolithic | Has its own model | Made, not in game | Lean, short coat, horns that read from above | Dawn of Man | goat |
| Animals | Sheep, woolly and shorn | Neolithic | Has its own model | Made, not in game | Early hairy sheep first, full wool later | Dawn of Man, Civ VI | sheep |
| Animals | Cattle and ox | Neolithic | Has its own model | Made, not in game | Heavy-boned early cattle, horned, mixed coat colours | Dawn of Man, Civ VI | cattle, ox |
| Animals | Pig | Neolithic | Shares another model | Not started | Lean, bristly early pig, not a pink modern one | Dawn of Man | pig |
| Animals | Donkey | Copper | Has its own model | Not started | Pack load and bare versions | Dawn of Man | donkey |
| Animals | Horse | Bronze | Has its own model | Not started | Small early horse; harness, saddle and war gear added by age | Dawn of Man, Civ VI | horse |
| Animals | Dog | Paleolithic | Missing | Not started | Wolf-like camp dog; herds and guards | Dawn of Man |  |
| Animals | Chicken and geese | Iron | Partly there | Not started | Yard birds for life around houses |  | goose |
| Animals | Camel | Iron | Missing | Not started | Desert trade and riders | Age of Empires II |  |
| Animals | Deer, reindeer and giant deer | Paleolithic | Has its own model | Not started | Antlers drop in winter | Dawn of Man, Civ VI | redDeer |
| Animals | Boar, bear, wolf, lion, hyena | Paleolithic | Has its own model | Not started | Clear threat shapes from above | Dawn of Man | boar, bear, wolf |
| Animals | Mammoth and woolly rhino | Paleolithic | Has its own model | Not started | Shaggy, huge next to people | Dawn of Man | mammoth |
| Animals | Aurochs, bison, ibex, mouflon | Paleolithic | Partly there | Not started | Wild parents of the farm animals | Dawn of Man | aurochs |
| Animals | Elephant | Classical | Missing | Not started | Work and war elephants in warm regions | Civ VI, Age of Empires II |  |
| Pen | Pen fence, wattle fence and gate | Neolithic | Has its own model | Made, not in game | Gate opens | Dawn of Man | pen |
| Pen | Water trough, hay rack, bedding | Neolithic | Partly there | Made, not in game | Fill shows the real stock | Dawn of Man | pen |
| Pen | Animal shelter | Neolithic | Missing | Made, not in game | Thatched, open front | Dawn of Man |  |
| Pen | Haystack | Neolithic | Missing | Not started | Shrinks as fodder is used | Dawn of Man |  |

## 3 People and goods

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| People | Men, women, children and elders | All ages | Has its own model | Not started | Tell age and role apart from game height | Dawn of Man, Civ VI | peopleKit |
| People | Work poses: carry, dig, chop, sow, haul | All ages | Has its own model | Not started | No squatting; loads carried the way people carry them | Dawn of Man | animationClips |
| Clothing | Hide and fur clothes | Paleolithic | Has its own model | Not started | Stitched hide, fur hood in winter | Dawn of Man | peopleGarb |
| Clothing | Plant-fibre and linen clothes | Neolithic | Has its own model | Not started | Undyed at first, dyes earned later | Dawn of Man | peopleGarb |
| Clothing | Wool clothes | Bronze | Partly there | Not started | Cloaks, tunics, felt | Dawn of Man | peopleGarb |
| Clothing | Status dress: chief, priest, merchant | Bronze | Partly there | Not started | Colour and jewellery only when trade allows | Civ VI | peopleLook |
| Clothing | Later dress by age | Medieval on | Partly there | Not started | Hoods and hose, coats and caps, work clothes | Civ VI, Age of Empires II | peopleLook |
| Civilians | Gatherer, hunter, fisher, farmer | All ages | Has its own model | Not started | Same body, different tool and load | Dawn of Man, Civ VI, Age of Empires II | worker |
| Civilians | Builder and settler group | All ages | Has its own model | Not started | Founding party with packs, tent poles and animals | Civ VI, Age of Empires II | worker |
| Civilians | Trader, caravan and pack train | Bronze | Has its own model | Not started | Porters, then donkeys, then carts, then camels | Civ VI, Age of Empires II | caravanModels |
| Civilians | Priest or monk | Bronze | Missing | Not started | Robes follow local tradition | Civ VI, Age of Empires II |  |
| Civilians | Healer | Bronze | Missing | Not started | Herb bag; later an infirmary worker | Civ VI |  |
| Civilians | Scout and explorer | Paleolithic | Has its own model | Not started | Light pack, staff, cloak | Civ VI, Age of Empires II | ranger |
| Civilians | Scribe, teacher, scholar | Iron | Missing | Not started | Tablet or scroll case | Civ VI |  |
| Civilians | Ruler and household | Bronze | Has its own model | Not started | Banner, better cloth, guards | Civ VI | leader |
| Objects | Sledge | Mesolithic | Partly there | Not started | First way to move heavy loads | Dawn of Man | draftCart |
| Objects | Hand cart and wheelbarrow | Copper | Object only | Not started | Needs the wheel | Dawn of Man, Age of Empires II | handcart |
| Objects | Ox cart and horse wagon | Bronze | Has its own model | Not started | Solid wheels first, spokes later | Dawn of Man, Civ VI | draftCart |
| Objects | Hand tools in stone, copper, bronze, iron, steel | All ages | Object only | Not started | Same shapes, metal colour and wear change | Dawn of Man | itemTools |
| Objects | Goods: grain, pots, hides, wool, ingots, wine, salt | All ages | Partly there | Not started | Seen in stores and on backs, matches the real stock | Dawn of Man, Civ VI | goodsVisuals |

## 4 Stone Age village

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| Homes | Rock shelter or cave camp | Paleolithic | Missing | Not started | A starting home under a rock overhang |  |  |
| Homes | Hide tent | Paleolithic | Partly there | Made, not in game | Poles, stitched hides, smoke hole, stones at the hem | Dawn of Man | campShelter |
| Homes | Brush hut | Paleolithic | Partly there | Made, not in game | Bent branches and leaves |  | hut |
| Homes | Mammoth-bone hut | Paleolithic | Missing | Made, not in game | Bone frame with hides, cold regions only |  |  |
| Homes | Round wattle-and-daub hut | Neolithic | Has its own model | Made, not in game | Woven walls, mud, deep thatch | Dawn of Man | hut |
| Homes | Longhouse | Neolithic | Has its own model | Not started | Timber hall, animals at one end | Dawn of Man | house |
| Homes | Stilt house | Neolithic | Missing | Not started | For marsh and lake shores |  |  |
| Homes | Mudbrick house | Neolithic | Has its own model | Not started | Flat roof used as living space | Civ VI | house |
| Homes | Roundhouse | Bronze | Has its own model | Not started | Large conical roof, stone or timber wall | Dawn of Man | hut |
| Food | Campfire and hearth | Paleolithic | Has its own model | Made, not in game | Lit only when burning | Dawn of Man | hearth |
| Food | Food drying rack | Paleolithic | Shares another model | Made, not in game | Meat and fish on it match the stock | Dawn of Man | dryrack |
| Food | Hide drying rack | Paleolithic | Shares another model | Made, not in game | Hides stretched on frames | Dawn of Man | dryrack |
| Food | Smokehouse | Paleolithic | Has its own model | Not started | Smoke leaks through the roof |  | smokehouse |
| Food | Butcher yard | Paleolithic | Shares another model | Not started | Block, hanging frame, bones |  | butcher |
| Food | Snare line | Paleolithic | Shares another model | Not started | Needs its own small model |  | snare |
| Food | Fishing spot and fish trap | Mesolithic | Object only | Not started | Woven trap, drying nets | Dawn of Man, Age of Empires II | fishTrap |
| Food | Threshing floor | Neolithic | Has its own model | Not started | Beaten earth, sheaves, chaff | Dawn of Man | threshingFloor |
| Food | Hand quern shelter | Neolithic | Has its own model | Not started | Grinding stone under a small thatch roof | Dawn of Man | grindingStone |
| Storage | Storage tent | Paleolithic | Missing | Made, not in game | Low hide store with baskets | Dawn of Man |  |
| Storage | Wood pile and stone pile | Paleolithic | Partly there | Not started | Grows and shrinks with the stock | Dawn of Man | groundItem |
| Storage | Storage hut | Neolithic | Shares another model | Not started | Baskets and jars visible inside | Dawn of Man | warehouse |
| Storage | Raised granary | Neolithic | Has its own model | Made, not in game | Stilts with stone caps against rats | Dawn of Man, Civ VI, Civ VII | warehouse |
| Craft | Toolmaking spot | Paleolithic | Shares another model | Made, not in game | Flint chips, log seat, hide windbreak | Dawn of Man | workshop |
| Craft | Tanning yard | Neolithic | Shares another model | Made, not in game | Pits, bark, stretched skins | Dawn of Man | tanner |
| Craft | Clothing shelter | Neolithic | Shares another model | Not started | Hides, loom weights, sewing frame | Dawn of Man | tailor |
| Craft | Weaving and basket shelter | Neolithic | Has its own model | Not started | Upright loom, drying flax, baskets | Dawn of Man | fibreWorkshop |
| Craft | Pottery shelter and kiln | Neolithic | Has its own model | Not started | Clay heap, drying pots, domed kiln | Civ VII | potter, kiln |
| Craft | Flint mine and clay pit | Neolithic | Missing | Draft | Dug hole, ladder, spoil heap | Dawn of Man, Civ VII |  |
| Craft | Lumber camp | Neolithic | Has its own model | Not started | Logs, sawhorse, stumps | Civ VI, Age of Empires II | lumber |
| Water supply | Well | Neolithic | Has its own model | Not started | Stone ring, rope and bucket | Dawn of Man | well |
| Defence | Palisade and timber gate | Neolithic | Has its own model | Not started | Rough logs, lashed joints, real opening | Dawn of Man, Age of Empires II | palisade, gate |
| Defence | Timber watchtower | Neolithic | Has its own model | Not started | Ladder and lookout | Dawn of Man, Age of Empires II | watchtower |
| Defence | Ditch and bank | Neolithic | Has its own model | Not started | Fresh soil weathers to grass |  | trench |
| Belief | Skull pole and totem | Paleolithic | Missing | Made, not in game | Animal skulls; carving unique to each people | Dawn of Man |  |
| Belief | Burial ground and mound | Paleolithic | Missing | Made, not in game | Graves grow with the real dead | Dawn of Man |  |
| Belief | Standing stone and dolmen | Neolithic | Missing | Not started | Raised by people hauling stone | Dawn of Man |  |
| Belief | Stone circle | Neolithic | Has its own model | Not started | Own layout every game | Dawn of Man, Civ VI | wonder: stoneCircle |
| Belief | Stone cairn and sacred grove | Neolithic | Has its own model | Not started | Offerings appear over time | Dawn of Man | cairn, grove |
| Civic | Gathering hall | Neolithic | Shares another model | Not started | Bigger than any home, carved posts | Civ VI, Age of Empires II | townhall |

## 5 Bronze Age town

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| Homes | Timber-frame town house | Bronze | Has its own model | Not started | Loft, porch, yard | Civ VII | house |
| Homes | Courtyard house | Bronze | Partly there | Not started | Rooms round an open court, dry regions |  | house |
| Homes | Multi-storey mudbrick house | Bronze | Partly there | Not started | Stacked blocks, ladders, roof life |  | house |
| Civic | Town hall by settlement size | Bronze | Shares another model | Not started | Clear steps from village to town to city | Civ VI, Age of Empires II | townhall |
| Civic | Ruler's house or palace | Bronze | Missing | Not started | Grows wing by wing | Civ VI, Civ VII |  |
| Civic | Statue and banner | Bronze | Object only | Not started | Figure and cloth follow the people's symbols | Dawn of Man, Civ VI | standard |
| Food | Bread oven and bakery | Bronze | Has its own model | Not started | Clay dome, bread trays, smoke | Dawn of Man | oven |
| Food | Brewery | Bronze | Missing | Not started | Mash jars and skins, later barrels | Dawn of Man |  |
| Food | Wine and oil press | Bronze | Shares another model | Not started | Beam press with stone weight |  | press |
| Food | Dairy and cheese store | Bronze | Missing | Not started | Cool stone room, hanging curds |  |  |
| Food | Salt pans and salt works | Bronze | Missing | Not started | White flats on the coast or by a spring |  |  |
| Craft | Quarry | Bronze | Has its own model | Not started | Stepped cuts that deepen with use | Civ VI, Civ VII | quarry |
| Craft | Copper and tin mine | Bronze | Partly there | Not started | Timbered entrance, coloured spoil | Dawn of Man, Civ VI | mining |
| Craft | Charcoal clamp | Bronze | Missing | Not started | Turf mound with slow smoke | Dawn of Man |  |
| Craft | Smelting furnace | Bronze | Missing | Not started | Clay shaft, bellows, slag | Dawn of Man |  |
| Craft | Bronze smithy | Bronze | Has its own model | Not started | Moulds, anvil stone, glow at night | Dawn of Man, Civ VII, Age of Empires II | forge |
| Craft | Jeweller and metalsmith | Bronze | Missing | Not started | Small rich workshop | Dawn of Man |  |
| Craft | Dye works | Bronze | Missing | Not started | Vats and coloured cloth; colours by local plants |  |  |
| Craft | Carpenter and cart shed | Bronze | Shares another model | Not started | Wheels, planks, half-built cart | Dawn of Man | workshop |
| Craft | Brickyard | Bronze | Basic stand-in | Not started | Rows of drying bricks, clamp kiln | Civ VII | brickworks |
| Trade | Market stalls | Bronze | Has its own model | Not started | Goods on show are the goods in stock | Civ VI, Civ VII, Age of Empires II | market |
| Trade | Warehouse | Bronze | Has its own model | Not started | Bays, loading door, jars | Dawn of Man, Civ VII | warehouse |
| Trade | Roadside inn or waystation | Iron | Has its own model | Not started | Yard, stable, lamp | Civ VII | waystation |
| Animals | Stables | Bronze | Has its own model | Not started | Stalls, tack, straw | Dawn of Man, Civ VI, Age of Empires II | stables |
| Water supply | Cistern and great cistern | Bronze | Shares another model | Not started | Steps down to water, level changes |  | cistern |
| Water supply | Irrigation canal and sluice | Bronze | Has its own model | Not started | Water flows, banks grow green | Civ VI | canal |
| Defence | Mudbrick or stone wall | Bronze | Has its own model | Not started | Thick, walkable top, local material | Dawn of Man, Civ VI, Age of Empires II | stonewall |
| Defence | Reinforced gate | Bronze | Shares another model | Not started | Twin towers, heavy doors | Dawn of Man, Age of Empires II | gate |
| Defence | Barracks and drill yard | Bronze | Shares another model | Not started | Racks, posts, worn ground | Civ VI, Civ VII, Age of Empires II | barracks |
| Belief | Shrine | Bronze | Missing | Not started | Small household or roadside shrine | Civ VI, Civ VII |  |
| Belief | Temple | Bronze | Has its own model | Not started | Form follows local tradition | Civ VI, Civ VII | temple |
| Roads | Dirt path to packed road | All ages | Has its own model | Not started | Wears in with use, fades without | Civ VI | routes |
| Roads | Timber bridge | Bronze | Has its own model | Not started | Posts in the water, longer spans | Dawn of Man, Civ VII | bridge |
| Boats | Raft | Paleolithic | Missing | Not started | Lashed logs; first water crossing | Age of Empires II |  |
| Boats | Dugout canoe | Mesolithic | Has its own model | Not started | Paddlers really paddle |  | warCanoe |
| Boats | Reed or hide boat | Neolithic | Missing | Not started | For regions without big trees |  |  |
| Boats | Fishing boat | Bronze | Partly there | Not started | Nets, baskets, small sail | Civ VI, Age of Empires II | riverPatrol |
| Boats | Coastal sailing boat | Bronze | Has its own model | Not started | Square sail, open hold with cargo | Civ VI, Age of Empires II | knarr |
| Boats | Dock and fishing quay | Bronze | Has its own model | Not started | Posts, nets, moored boats | Civ VII, Age of Empires II | dock |

## 6 Iron and Classical city

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| Homes | Stone and tile town house | Classical | Has its own model | Not started | Tile roof, shutters, shared walls | Civ VII | house |
| Homes | Apartment block | Classical | Missing | Not started | Three to five floors, shops below | Civ VII |  |
| Homes | Villa | Classical | Missing | Not started | Country estate with fields | Civ VII |  |
| Civic | City hall and council house | Classical | Shares another model | Not started | Steps, columns or arches by tradition | Civ VII | townhall |
| Civic | Forum or public square | Classical | Missing | Not started | Paving, benches, statues, crowds |  |  |
| Civic | Courthouse | Classical | Missing | Not started | Formal front, open hearing hall |  |  |
| Civic | Treasury and mint | Classical | Missing | Not started | Small, thick-walled, guarded |  |  |
| Civic | Library and archive | Classical | Partly there | Not started | Scroll shelves behind open arches | Civ VI, Civ VII | wonder: library |
| Civic | School or academy | Classical | Has its own model | Not started | Court with teaching porch | Civ VI, Civ VII | university |
| Civic | Theatre | Classical | Partly there | Not started | Seats cut into a hillside | Civ VI, Civ VII | wonder: amphitheatre |
| Civic | Arena or stadium | Classical | Missing | Not started | Oval stands | Civ VI, Civ VII |  |
| Civic | Garden and park | Classical | Missing | Not started | Walks, pools, shade trees | Civ VII |  |
| Health | Bathhouse | Classical | Partly there | Not started | Domes or vaults, steam, furnace room | Civ VI, Civ VII | wonder: bathhouse |
| Health | Infirmary | Classical | Missing | Not started | Quiet court, herb beds | Civ VII |  |
| Health | Latrine and sewer | Classical | Missing | Not started | Drain outlets at the river | Civ VI |  |
| Water supply | Aqueduct and fountain | Classical | Has its own model | Not started | Arches only where the ground drops | Civ VI | aqueduct |
| Food | Public granary | Classical | Shares another model | Not started | Long vents, raised floor | Civ VI, Civ VII | warehouse |
| Food | Watermill | Classical | Has its own model | Not started | Wheel turns with the real water | Dawn of Man, Civ VI, Civ VII, Age of Empires II | watermill |
| Craft | Iron mine | Iron | Partly there | Not started | Deep shaft, windlass, red spoil | Dawn of Man, Civ VI | mining |
| Craft | Bloomery and iron smithy | Iron | Shares another model | Not started | Tall furnace, bloom on the anvil | Dawn of Man, Age of Empires II | forge |
| Craft | Armourer | Iron | Missing | Not started | Mail, shields and helmets on racks | Dawn of Man, Civ VI, Civ VII |  |
| Craft | Lime kiln and stonecutter's yard | Classical | Missing | Not started | Blocks, dust, crane | Civ VII |  |
| Trade | Harbour and warehouse row | Classical | Partly there | Not started | Stone quay, cranes, amphorae | Civ VI | dock |
| Trade | Lighthouse | Classical | Partly there | Not started | Fire at the top, seen from sea | Civ VI, Civ VII | wonder: lighthouse |
| Trade | Shipyard | Classical | Missing | Not started | Hull on the slip shows real progress | Civ VI, Civ VII |  |
| Roads | Paved road | Classical | Has its own model | Not started | Local stone, wheel ruts, kerb | Civ VI | routes |
| Roads | Stone bridge | Classical | Partly there | Not started | Arches, damage and repair states | Civ VII | bridge |
| Defence | Stone city wall and towers | Classical | Has its own model | Not started | Joined runs, no gaps on slopes | Civ VI, Civ VII, Age of Empires II | stonewall |
| Defence | Fort and guard tower | Classical | Partly there | Not started | Square fort for borders | Dawn of Man, Civ VI, Age of Empires II | watchtower |
| Defence | Siege workshop | Classical | Missing | Not started | Half-built engines in the yard | Age of Empires II |  |
| Belief | Large temple precinct | Classical | Partly there | Not started | Court, altar, storehouses | Civ VI | temple |
| Soldiers | Club and stone-spear fighter | Paleolithic | Has its own model | Not started | Hides, no uniform | Dawn of Man, Civ VI | worker |
| Soldiers | Slinger | Neolithic | Partly there | Not started | Pouch of stones | Dawn of Man, Civ VI, Age of Empires II | itemRanged |
| Soldiers | Spearman and shield bearer | Bronze | Has its own model | Not started | Hide shield first, then painted wood | Dawn of Man, Civ VI, Age of Empires II | spearman |
| Soldiers | Archer | Mesolithic | Has its own model | Not started | Bow shape by region | Dawn of Man, Civ VI, Age of Empires II | archer |
| Soldiers | Javelin skirmisher | Bronze | Partly there | Not started | Light and fast | Age of Empires II | itemRanged |
| Soldiers | Axe and mace warrior | Bronze | Partly there | Not started | Metal shows the age | Civ VI | itemMelee |
| Soldiers | Swordsman | Iron | Has its own model | Not started | Bronze, iron and steel blades | Dawn of Man, Civ VI, Age of Empires II | swordsman |
| Soldiers | Heavy spear line | Classical | Has its own model | Not started | Large shields that overlap | Civ VI | hoplite |
| Soldiers | War chariot | Bronze | Missing | Not started | Two horses, driver and archer | Civ VI |  |
| Soldiers | Light horseman | Iron | Has its own model | Not started | No stirrups early on | Civ VI, Age of Empires II | cavalry |
| Soldiers | Horse archer | Iron | Missing | Not started | Steppe peoples first | Civ VI, Age of Empires II |  |
| Soldiers | Heavy horseman | Classical | Shares another model | Not started | Armoured rider, then armoured horse | Civ VI, Age of Empires II | cavalry |
| Soldiers | Camel rider | Iron | Missing | Not started | Desert peoples | Age of Empires II |  |
| Soldiers | War elephant | Classical | Missing | Not started | Warm regions only | Civ VI, Age of Empires II |  |
| Soldiers | Commander and standard bearer | Bronze | Has its own model | Not started | Banner you can find in a crowd | Civ VI | warden |
| Siege | Ram | Bronze | Has its own model | Not started | Bare log first, roofed later | Civ VI, Age of Empires II | siegeRams |
| Siege | Ladder and shield wall | Iron | Object only | Not started | Carried by crews |  | scalingLadder |
| Siege | Siege tower | Classical | Object only | Not started | Hide-covered, pushed by people | Civ VI, Age of Empires II | siegeTower |
| Siege | Catapult and bolt thrower | Classical | Object only | Not started | Crew loads and winds it | Civ VI, Age of Empires II | catapult, ballista |
| Boats | War galley | Classical | Has its own model | Not started | Oars move together, ram at the bow | Civ VI, Age of Empires II | galley |
| Boats | Merchant ship | Classical | Has its own model | Not started | Fat hull; sits lower when full | Age of Empires II | sunCog |
| Boats | Large oared warship | Classical | Has its own model | Not started | Decks of rowers, tower | Civ VI | greatGalley |

## 7 Medieval and Renaissance

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| Homes | Half-timbered house | Medieval | Partly there | Not started | Jettied upper floor, crowded street |  | house |
| Homes | Merchant house | Renaissance | Missing | Not started | Shop below, store in the loft |  |  |
| Civic | Guild hall | Medieval | Partly there | Not started | Signs show the trade | Civ VII | wonder: guildHall |
| Civic | University | Medieval | Has its own model | Not started | Courts, hall, tower | Civ VI, Civ VII, Age of Empires II | university |
| Civic | Observatory | Medieval | Partly there | Not started | Instruments on the roof | Civ VII | wonder: observatory |
| Civic | Hospital | Medieval | Missing | Not started | Long ward, chapel or garden court | Civ VII |  |
| Civic | Bank and exchange | Renaissance | Missing | Not started | Strong doors, arcade | Civ VI, Civ VII |  |
| Civic | Print shop | Renaissance | Missing | Not started | Press, drying sheets |  |  |
| Civic | Prison | Medieval | Missing | Not started | Thick walls, few windows | Civ VII |  |
| Belief | Monastery | Medieval | Missing | Not started | Cloister, gardens, brewery | Age of Empires II |  |
| Belief | Cathedral, mosque, pagoda and other great sanctuaries | Medieval | Partly there | Not started | One form per local tradition, never mixed at random | Civ VI | wonder: cathedral |
| Food | Windmill | Medieval | Has its own model | Not started | Turns to face the wind | Age of Empires II | windmill |
| Food | Tavern and inn | Medieval | Missing | Not started | Lamplight and noise at night | Civ VII |  |
| Craft | Sawmill | Medieval | Missing | Not started | Water-driven blade | Civ VI, Civ VII |  |
| Craft | Blast furnace | Medieval | Missing | Not started | Tall stack, water bellows |  |  |
| Craft | Glassworks and paper mill | Medieval | Missing | Not started | Glow by night; vats and screens |  |  |
| Defence | Castle and keep | Medieval | Has its own model | Not started | Grows from timber mound to stone | Civ VI, Age of Empires II | keep |
| Defence | Moat and drawbridge | Medieval | Has its own model | Not started | Bridge really lifts |  | moat |
| Defence | Star fort | Renaissance | Partly there | Not started | Low angled banks for cannon | Civ VI | wonder: starFort |
| Soldiers | Knight | Medieval | Shares another model | Not started | Cloth over mail, then plate | Civ VI, Age of Empires II | cavalry |
| Soldiers | Pikeman | Medieval | Has its own model | Not started | Long pikes in a block | Civ VI, Age of Empires II | pikeman |
| Soldiers | Crossbowman | Medieval | Missing | Not started | Big shield to reload behind | Civ VI, Age of Empires II |  |
| Soldiers | Early gunner | Renaissance | Has its own model | Not started | Matchlock and rest | Civ VI, Age of Empires II | arquebusier |
| Siege | Trebuchet | Medieval | Missing | Not started | Built on the spot | Age of Empires II |  |
| Siege | Early cannon | Renaissance | Missing | Not started | Banded barrel on a sled, then wheels | Civ VI, Age of Empires II |  |
| Boats | Longship | Medieval | Has its own model | Not started | Beaches itself | Age of Empires II | longship |
| Boats | Cog | Medieval | Missing | Not started | High sides, single mast | Age of Empires II |  |
| Boats | Caravel and galleon | Renaissance | Missing | Not started | Ocean ships, built in sections | Civ VI, Age of Empires II |  |
| Boats | Drydock | Renaissance | Missing | Not started | Hull on props, gates hold back water |  |  |

## 8 Industrial and later

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| Homes | Terraced workers' housing | Industrial | Missing | Not started | Rows, chimneys, washing lines | Civ VII |  |
| Homes | Apartment building with lift | Electric | Missing | Not started | Lit windows at night | Civ VI, Civ VII |  |
| Craft | Colliery | Industrial | Basic stand-in | Not started | Headframe, tubs, black spoil | Civ VI | colliery |
| Craft | Ironworks and steelworks | Industrial | Basic stand-in | Not started | Furnaces glow, rail sidings | Civ VII | ironworks |
| Craft | Factory | Industrial | Missing | Not started | Saw-tooth roof, stack, yard | Civ VI, Civ VII |  |
| Craft | Machine shop | Industrial | Basic stand-in | Not started | Belts and lathes seen through windows |  | machineShop |
| Craft | Cannery | Industrial | Missing | Not started | By the dock | Civ VII |  |
| Craft | Power station | Electric | Basic stand-in | Not started | Turbine hall, pylons, wires | Civ VI | powerStation |
| Civic | Telegraph office and poles | Industrial | Basic stand-in | Not started | Wires link real towns |  | telegraphOffice |
| Civic | Railway track, train and station | Industrial | Missing | Not started | Track follows the ground | Civ VII |  |
| Civic | School, museum, opera house | Industrial | Missing | Not started | Brick and iron, big windows | Civ VI, Civ VII |  |
| Civic | Department store and exchange | Electric | Missing | Not started | Street-corner landmark | Civ VII |  |
| Civic | Radio station | Electric | Missing | Not started | Mast and small hall | Civ VII |  |
| Boats | Paddle steamer and ironclad | Industrial | Partly there | Not started | Smoke, side wheels, plated hull | Civ VI | steam packets |
| Boats | Modern port | Electric | Missing | Not started | Cranes, sheds, rail | Civ VI, Civ VII |  |
| Soldiers | Rifleman | Industrial | Has its own model | Not started | Plain coat, pack | Civ VI | rifleman |
| Soldiers | Field gun and artillery | Industrial | Has its own model | Not started | Crew and horse team | Civ VI | fieldGun |
| Soldiers | Machine gun, tank, aircraft | Later | Missing | Not started | Hold until those ages exist | Civ VI |  |
| Soldiers | Battleship, submarine, carrier | Later | Missing | Not started | Hold until those ages exist | Civ VI |  |
| Civic | Airfield, stadium, launch site | Later | Missing | Not started | Hold until those ages exist | Civ VI, Civ VII |  |

## 9 Shared across all ages

| Type | Visual | Age | In the game now | New art | How ours should look | Also seen in | Name in code |
|---|---|---|---|---|---|---|---|
| States | Building stages: outline, frame, walls, roof, done | All ages | Partly there | Not started | Same footprint all the way through | Dawn of Man | buildings |
| States | Damaged, burning, ruined, overgrown | All ages | Partly there | Not started | Fire must be visible on the building | Civ VI | ruins, fires |
| States | Wealth levels and wear | All ages | Has its own model | Not started | Rich and poor versions of one building |  | wealthTiers |
| States | Night lighting | All ages | Partly there | Not started | Only homes with fuel are lit | Dawn of Man | daylightArt |
| States | Snow on roofs and seasons | All ages | Has its own model | Not started | Melts from the ridge down | Dawn of Man | roofSnow |
| Culture | Temperate timber style | All ages | Has its own model | Not started | Shared parts, own roof and carving |  | civStyles |
| Culture | Dry-land mudbrick style | All ages | Has its own model | Not started | Thick walls, small openings |  | civStyles |
| Culture | Mediterranean stone style | All ages | Has its own model | Not started | Plaster, tile, courtyards |  | civStyles |
| Culture | Steppe herding style | All ages | Partly there | Not started | Portable round tents and carts | Civ VI, Age of Empires II | civStyles |
| Culture | River-valley style | All ages | Has its own model | Not started | Reed, brick and boats |  | civStyles |
| Culture | Coastal style | All ages | Partly there | Not started | Stilts, shingles, boat sheds |  | civStyles |
| Culture | Banners and emblems | All ages | Has its own model | Not started | Each people keeps its own symbol | Dawn of Man, Civ VI | villageIdentity |
| Wonders | Wonders that differ every game | All ages | Has its own model | Not started | 34 types exist; each needs a detail pass | Civ VI | wonderDefs |

## Sources

| Used for | Source | Kind |
|---|---|---|
| Order of the first batches | docs/CLAUDE_VISUAL_HANDOFF.md in the game repo | Codex brief (original) |
| Building families still to come | docs/ERA_CAPABILITY_COVERAGE.md in the game repo | Codex document (original) |
| "In the game now" column | src/game/types.ts, src/scene/buildingStyleMap.ts, src/game/wonderDefs.ts and the model files | Read from the code. Not checked by eye in the running game |
| Dawn of Man buildings, animals, tools | https://www.madrugaworks.com/dawnofman/reference_entities.php | Developer site |
| Dawn of Man entity list | https://steamcommunity.com/app/858810/discussions/1/1835685838066265708/ | Steam discussion |
| Civ VI buildings | https://civfanatics.com/?p=1930 | Fan site [UNVERIFIED against the publisher] |
| Civ VI units | https://mail.well-of-souls.com/civ/civ6_units.html | Fan site [UNVERIFIED against the publisher] |
| Civ VI improvements | https://civfanatics.com/?p=2223 | Fan site [UNVERIFIED against the publisher] |
| Civ VII buildings | https://game8.co/games/Civ-7/archives/495149 | Guide site [UNVERIFIED against the publisher] |
| Civ VII improvements | https://well-of-souls.com/civ/civ7_improvements.html | Fan site [UNVERIFIED against the publisher] |
| Age of Empires II units | https://ageofempires.fandom.com/wiki/File:Siegeunitscastle.png | Fan wiki [UNVERIFIED against the publisher] |
| Terrain, water, people, clothing and AoE II building rows in "Also seen in" | No list page opened for these | General knowledge [UNVERIFIED] |
| "How ours should look" column | Design suggestions by Claude | Not sourced. Change anything you like |
