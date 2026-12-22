# Build this: new look, fewer words, every people different

**BLUF:** Replace the interface with the target screens, swap the first-age buildings for the new models, then give each of the 14 peoples its own set of building parts, buildings and fighters. Speed and broken features come first. Then work top to bottom, one batch at a time. After each step, show Boris a screenshot from the running game. This is the only file you need to read; everything else it names is art or a tool.

Boris's rule for "done": he has seen it in the running game. Do not claim done from reading code. Report failing tests as failing.

## Step 0. Speed first

Nothing visual goes in until this is better. The merge and the build repair are already done on main.

**What Boris's Mac shows** (his performance panel, build `e52e9db9`, M1, 1280x720, 5 people): 33 to 56 frames a second, 261 to 444 draws, and 3 to 10 freezes over 100 ms in every run. The worst was 602 ms, while paused. So part of the problem has nothing to do with crowds.

**What the rules cost with no drawing** (`Game.step(.1)`, seed 123456, main `f015a8fe`, cloud machine, plain test village, most people idle at the larger sizes):

| People | Average | Median | 95th percentile |
|---|---|---|---|
| 100 | 14 ms | 13 ms | 29 ms |
| 300 | 26 ms | 23 ms | 51 ms |
| 1,000 | 65 ms | 54 ms | 132 ms |
| 3,000 | 301 ms | 208 ms | 839 ms |

The game wants 30 steps a second (`frameSimulation.ts`), so a step must stay well under 33 ms. In a profile at 1,000 people, `workerAI` took 40% of step time, including `assign` in `settlement.ts` at 26%; `tickWildlife` took 17%.

Do, in this order, measuring after each:
1. Find the freezes. Start with the paused run: with the rules stopped, whatever takes 600 ms is saving, map or fog work, shader building, memory clean-up or interface refresh. Name the cause before fixing it.
2. Movement stays every step. Choosing a job, a target or a route happens about once a second per person, spread so only a slice of people think in any step. Danger, injury and player orders still act at once.
3. `assign` and `consider`: build the list of open jobs once and share it, instead of every person searching everything.
4. Animals far from people and from the camera update less often.
5. Only then: run the rules in the existing simulation worker by default, so a slow step cannot stop drawing.
6. Far-off settlements run as households, not one person at a time. People keep their identity, skills and ties when they come back into view.

Same seed must still give a believable village: nobody starves, freezes or stops working because they think less often. Never weaken a test to get speed. Report before and after for 100, 300, 1,000 and 3,000 people, and Boris's own panel.

**Then finish the working list before the new look.** Order: speed, broken and unfinished features, fewer words in the current screens, then steps 1 to 4 below, one batch at a time, each approved by Boris.

## Step 1. The interface

Match `docs/ui/target-build.jpg`, `target-stores.jpg` and `target-ages.jpg`. The working version is `docs/ui/prototype.dc.html`. Replace the current interface. No second one, no toggle.

**Layout**
- Top left: goods as picture and number. Nothing else.
- Top right: people and beds, mood, temperature, three speed buttons, a season dial.
- Under it: alerts as icons. Hover says what is wrong.
- Bottom left: round map.
- Bottom centre: seven buttons. Build, People, Stores, Ages, Council, Map, Menu.
- Bottom right: a card for whatever was clicked. Portrait, name, people, two bars, three actions.
- One panel open at a time. The same button or Escape closes it.
- Remove the left rail, the tips bar, all minimise buttons and the music buttons. Music goes in Menu.

**Art, all in `assets/ui`**

| File | Use |
|---|---|
| `frame.png` | Lashed-timber border. CSS `border-image`, slice 92, width 46 px, stretch |
| `medal.png` | Log-slice button |
| `leather.jpg` | Panel background, tiles |
| `icons-atlas.png` + `icons-atlas.json` | 63 carved icons in one 1024 px sheet, 128 px cells. Load this one file, not 63 |
| `icons/` | The same icons one by one |
| `portraits/` | 13 building pictures. Render the rest from the game models with `tools/visual/ui_art.py` |

Icons under 34 px need `filter: brightness(1.85) contrast(.92)`. Fonts are Alegreya SC for names and Alegreya Sans for numbers. Both are free; bundle them, do not load from the web.

**Materials follow the age.** Hide and timber, then clay and bronze, then carved stone, then parchment and iron, then brass and glass. The layout never moves.

**Colour means something.** Each good has one colour everywhere. Red is only for trouble. Amber is only for what the player picked.

### Words

Today there are about 14,400 words in 3,468 pieces of text. Count with `node tools/ui/text-audit.mjs`.

1. If the world can show it, no text.
2. Picture, number, bar, then word. Use the first that works.
3. Names are one or two words.
4. Hover gets one line, six words at most. No paragraphs anywhere.
5. A warning is an icon. Hover: "3 need coats".
6. A locked thing shows its missing piece: dim picture, lock, icon and number.
7. Never explain how the simulation works.
8. Say each thing in one place.
9. Only people talk. Leaders and traders, 20 words at most, kept in their own file.
10. Fit the age. No workflow, logistics or representatives in the Stone Age.

Limits: 15 words on screen while playing, 0 on a button, 2 in a title, 12 on an event card.

Never write semicolons, "real", "actual", "physical", "available", disclaimers, or "this does not". Do not move deleted text into a tooltip or help page. Deleted means gone. If a line hid something the player needs, show it with an icon and tell Boris.

| Now | New |
|---|---|
| "Timber homes grow from a hut: build a finished hut first, then choose Upgrade…" | Dim picture, lock, hut icon |
| "Births require spare housing, eight minutes of reserves and adults…" | Child icon with bed, food and adult icons lit or dim |
| "Illness risk ×1.2 · Crowded homes" | Sick icon over the hut. Hover: "Too crowded" |
| "Make a sled at a hearth… Its owner carries twice as much." | Sled picture, `x2`, basket icon |

Cut the panels in this order: SettlementLedger, Hud, parts, ProductionControls, CraftingAndBuildings, then the rest. Finish when `node tools/ui/text-audit.mjs --max 6 --fail` passes.

Keep every action the player has today. If one has no home in the new layout, list it and ask. Keep `aria-label` on every icon.

## Step 2. The new models

`assets/visual/stone-age` (15 files) and `assets/visual/farm` (34 files). `assets/visual/manifest.json` gives triangles, size and which building each is for.

- GLB, metres, +Y up, ground origin, entrance faces +Z. Three detail levels per file, nodes `<id>_LOD0` to `_LOD2`. Show one.
- They share seven surface maps in `assets/visual/textures`: wood, thatch, hide, daub, rock, earth, grass. **Load each map once** and reuse one material per name (`HW_wood` and so on). The stock loader makes a copy per file, which wastes memory.
- Colour is in the vertex colours and multiplies the texture. Clone nothing per building; use instancing.
- Tested: all 49 load and draw in three.js 0.185. Not tested: speed on Boris's Mac (M1 Air, 8 GB). Measure frame time before and after with 100 people and 60 buildings, and report both.
- Use the earth and grass maps on the ground too. Flat ground is a large part of why the game looks like a cartoon.
- Leave out the fruit trees, vines and flint mine for now. They need another pass from Claude.

Swap first: hut, first-age warehouse, dry rack, tanner, workshop, hearth, then the pen kit.

## Step 3. Every people its own set

The game already has 14 invented peoples in `src/scene/civStyles.ts`, each with walls, roof, plan, colours, dress and emblem. `src/scene/civBuildings.ts` gives them only four building roles: house, civic, granary, market. Everything else looks the same for all. Extend that system. Do not add a second one.

### One recipe, swappable parts

A building is a **recipe** that says what it does, how big it is and which part slots it fills. A people is a **kit** that fills those slots. Function, footprint, door position and work spots come from the recipe, so changing the kit can never break the simulation.

| Slot | What changes between peoples |
|---|---|
| base | Bare earth, stone footing, brick platform, stilts, terrace |
| wall | Wattle, log, brick, rammed earth, fitted stone, felt, turf |
| corner | Post, buttress, quoin, column |
| opening | Door and window shape |
| roof | Cone, gable, hip, vault, flat, dome, saddle |
| crown | Ridge, finial, horns, comb, chimney |
| porch | Awning, columns, veranda, steps |
| yard | Fence, wall, trees, jars, fuel pile |
| work | What shows the job: kiln, loom, vat, anvil. Same for every people |
| sign | Emblem and banner in the people's colours |

Rules
- Every slot has versions for each age. A town keeps its old houses when the age turns.
- Missing part? Use the kit of the nearest climate, then the shared one. Never show nothing.
- Every people gets every ordinary building. The special ones below come on top.
- Any people can be the player.
- Special buildings and fighters are earned by practice and place, not by a menu choice. A people who move to the coast can learn boats. A neighbour who trades with them for long enough can learn theirs.
- Four variants per house so no street looks stamped.
- Parts are instanced, one material per surface.

People work the same way: one body and rig, then slots for clothes, headwear, hair, main hand, off hand, back, mount and banner. Clothes come from `dress` in `civStyles.ts` and from what the village can make.

### The 14 kits

Names are ours. Each people adds two buildings, one kind of land work, one fighter, one special person, one way to travel and one great work.

| People | Buildings | Land work | Fighter | Person | Travel | Great work |
|---|---|---|---|---|---|---|
| Sandrill, cliff caravan city | Carved Tomb, Rock Cistern | Runoff Garden | Camel Archer | Desert Guide | Camel train | Cliff Palace |
| Nilemark, white mudbrick river kingdom | Pylon Court, Scribe House | Flood Basin | Chariot Archer | River Pilot | Reed barge | Twin Obelisks |
| Tigrane, brick temple cities | Tablet House, Brewhouse | Canal Garden | War Wagon | Seal Merchant | Round reed boat | Stepped Mountain |
| Hanrei, timber and tile river realm | Tea House, Paper Mill | Rice Terrace | Crossbow Guard | Magistrate | River junk | Nine-Roof Tower |
| Vedara, monsoon temple realm | Step Well, Dye Court | Water Tank | War Elephant | Pilgrim | Monsoon ship | Lotus Tower |
| Aureline, columned sea republics | Theatre, Wrestling Ground | Olive Terrace | Shield Line | Envoy | Ram galley | Sea Temple |
| Sahelan, rammed-earth traders | Book House, Salt Market | Planting Pits | Quilted Rider | Praise Singer | River canoe | Earth Tower |
| Quillan, high mountain stonefitters | Rope Bridge, Store Row | Stone Terrace | Sling Guard | Knot Runner | Llama train | Sun Steps |
| Kaaltun, jungle pyramid cities | Ball Court, Star Tower | Raised Field | Dart Thrower | Day Keeper | Trade canoe | Great Stair |
| Mekhari, stilt-house river folk | Floating Market, Boat Shed | Fish Weir | Blowpipe Hunter | Pearl Diver | Outrigger | Saddle Hall |
| Brythen, hillfort roundhouses | Hill Fort, Chariot Shed | Hedged Field | Charioteer | Grove Elder | Hide boat | Stone Ring |
| Rusvolt, log-cabin forest realm | Steam Bath, Fur Post | Bee Forest | Axe Guard | Trapper | Sleigh | Wooden Minster |
| Steppan, felt-tent horse people | Horse Market, Felt Works | Far Pasture | Horse Archer | Relay Rider | Tent wagon | Great Tent |
| Skoldar, turf-house seafarers | Boat House, Feast Hall | Turf Fold | Axe Raider | Saga Teller | Longship | Stave Hall |

Build order: finish the slot system with **Brythen, Aureline and Hanrei** first, because they are the most different from each other. Show Boris the same six buildings (home, hall, granary, workshop, wall, temple) in all three, side by side. Do not start the other eleven until he says the three look different enough.

### What each people needs in the end

- Home in three sizes and three wealth levels
- Hall, ruler's house, temple, granary, market, workshop, barracks, wall, gate, tower, bridge, dock
- Its two buildings, land work and great work from the table
- Worker, fighter, special person, leader and banner
- Construction stages, damage and ruin for each

## Step 4. The rest of the ages

`docs/VISUAL_MASTER_LIST.md` has 255 visuals with what the game has today. Claude makes the art in batches and pushes to `claude/visual-batch-1`. Build the function when the art lands.

## Never

- Copy a model, texture, icon, layout or name set from Civilization or Dawn of Man. The list below is for ideas about **what kinds of things** to have. History belongs to everyone; their art and invented effects do not.
- Change the simulation to fit the art.
- Delete old visuals. Move them to `archive/`.
- Weaken a test to make it pass.

## Credit line the game must show

The icons are carved versions of drawings from https://game-icons.net, licence CC BY 3.0. Restyling them does not remove the need for credit. Put this on the credits screen: **"Icons based on work by Lorc, Delapouite and contributors, game-icons.net, CC BY 3.0."** `assets/ui/icon-names.json` lists the originals.

---

# Idea list: everything in Civilization VII

Taken from a fan reference, not the publisher, so treat details as [UNVERIFIED - Source: well-of-souls.com]. The people table is from https://www.well-of-souls.com/civ/civ7_overview.html, last updated 15 September 2026. "Ours" is the closest of our 14.

## Every people: 50

### First age

| People | Fighter | Own buildings or land work | Own person | Wonder | Ours |
|---|---|---|---|---|---|
| Aksum | Dhow | Hawilt | Tankwa trade ship | Great Stele | Sahelan |
| Assyria | Magarru | Ekallu, Royal Library, Citadel | Turtanu | Dur-Sharrukin | Tigrane |
| Babylon | Qašti | Kirimāḫu | Tamkāru merchant | Hanging Gardens | Tigrane |
| Carthage | Numidian Cavalry | Cothon, Dockyard | Colonist | Byrsa | Aureline |
| Egypt | Medjay | Mastaba, Mortuary Temple | Tjaty | Pyramids | Nilemark |
| Gauls | Gaisatai | Nemeton, Goben | Druid | Vix | Brythen |
| Greece | Hoplite | Odeon, Parthenon | Logios | Oracle | Aureline |
| Han | Chu-Ko-Nu | Great Wall | Shì Dàfū | Weiyang Palace | Hanrei |
| Heian Japan | Yumi | Jinja | Shijin | Hoo-do Hall | Hanrei |
| Khmer | Yuthahathi | Baray | Vaishya merchant | Angkor Wat | Vedara |
| Maurya | Purabhettarah | Dharamshala, Vihara | Nagarika | Sanchi Stupa | Vedara |
| Maya | Hul'che | Jalaw, K'uh Nah | Jaguar Slayer | Mundo Perdido | Kaaltun |
| Mississippian | Burning Arrow | Potkop | Watonathi merchant | Monk's Mound | Brythen |
| Persia | Immortal | Pairidaeza | Hazarapatis | Gate of All Nations | Tigrane |
| Rome | Legion | Basilica, Temple of Jupiter | Legatus | Colosseum | Aureline |
| Silla | Hwarang | Lecture Hall, Pagoda | Sangdae-deung merchant | Emile Bell | Hanrei |
| Tonga | Kalia | Langi, Vaikaukau | Tehina scout | Ha'amonga 'a Maui | Mekhari |

### Second age

| People | Fighter | Own buildings or land work | Own person | Wonder | Ours |
|---|---|---|---|---|---|
| Abbasids | Mamluk | Madrasa, Mosque | Ālim | House of Wisdom | Sandrill |
| Bulgaria | Bolyar | Hidden Fortress | Tarkhan | Rila Monastery | Rusvolt |
| Chola | Kalam | Manigramam, Anjuvannam | Ottru admiral | Brihadeeswarar Temple | Vedara |
| Dai Viet | Voi Chiến | Water Puppet Theater | Quận Vương | Thành Huế | Hanrei |
| England (age not confirmed) | Longbow | Chapter House, Chapel | Merchant Adventurer | Globe Theater | Brythen |
| Goryeo | Hwacha, Tobang | Gama | none | Buseoksa | Hanrei |
| Hawai'i | Leiomano | Lo'i Kalo | Kahuna | Hale o Keawe | Mekhari |
| Iceland | Vikingr | Þingstaðr | Saga Hero | Reykjaholt | Skoldar |
| Inca | Warak'aq | Terrace Farm | Chasqui scout | Machu Pikchu | Quillan |
| Majapahit | Cetbang | Candi Bentar, Meru | Pedanda | Borobudur | Mekhari |
| Ming | Xunleichong | Great Wall | Mandarin | Forbidden City | Hanrei |
| Mongolia | Keshig | Ortöö | Noyan | Erdene Zuu | Steppan |
| Normans | Chevaler | Motte, Bailey | Sokeman | White Tower | Brythen |
| Republic of Pirates | Sloop | Naval Arsenal, Naval Station | Buccaneer | Havana Harbor | Aureline |
| Sengoku Japan | Samurai | Tea House | Shinobi | Himeji Castle | Hanrei |
| Shawnee | Kispoko Nena'to | Mawaskawe Skote | Hoceepkileni | Serpent Mound | Brythen |
| Songhai | Gold Bangles Infantry | Caravanserai | Tajiro merchant | Tomb of Askia | Sahelan |
| Spain | Tercio | Casa Consistorial, Casa de Contratación | Conquistador | El Escorial | Aureline |

### Third age

| People | Fighter | Own buildings or land work | Own person | Wonder | Ours |
|---|---|---|---|---|---|
| America | Marine | Railyard, Steel Mill | Prospector | Statue of Liberty | any |
| Buganda | Abambowa | Kabaka's Lake | Mwami | Muzibu Azaala Mpanga | Sahelan |
| France | Garde Impériale | Jardin à la Française, Salon | Jacobin | Eiffel Tower | Aureline |
| Great Britain | Revenge | Royal Exchange, Manufactory | Antiquarian | Battersea Power Station | Brythen |
| Joseon | Turtle Ship | Confucian Academy, Printing House | Jangyong-young | Hwaseong | Hanrei |
| Meiji Japan | Mikasa, Zero | Ginkō, Jukogyo | none | Dogo Onsen | Hanrei |
| Mexico | Soldaderas | Catedral, Portal de Mercaderes | Revolucionario | Palacio de Bellas Artes | Kaaltun |
| Mughal | Sepoy | Stepwell | Zamindar | Red Fort | Vedara |
| Nepal | Gurkha | Highland Power Station | Sherpa | Boudhanath | Quillan |
| Ottomans | Barbary Corsair, Janissary | Hammam, Cami | none | Sultanahmet Camii | Sandrill |
| Prussia | Hussar, Stuka | Staatseisenbahn | none | Brandenburg Gate | Rusvolt |
| Qajar | Gholām | Takyeh, Ghahve Khaneh | Sardār | Eram Garden | Tigrane |
| Qing | Gusa | Shiguan, Qianzhuang | Hangshang merchant | Chengde Mountain Resort | Hanrei |
| Russia | Cossack, Katyusha | Obshchina | none | Hermitage | Rusvolt |
| Siam | Chang Beun | Bang | Uparat | Doi Suthep | Mekhari |

Two of a people's own buildings side by side make a special quarter, for example Forum (Rome), Acropolis (Greece), Necropolis (Egypt), Plaza (Spain) and Donjon (Normans). Worth having: our two special buildings built touching could share a courtyard.

Palace and city hall each change shape per people. That is where the difference shows most, so do halls and rulers' houses first.

## Buildings everyone gets

From https://game8.co/games/Civ-7/archives/495149 and https://well-of-souls.com/civ/civ7_cities.html.

- **First age:** Academy, Altar, Amphitheater, Ancient Bridge, Ancient Walls, Arena, Barracks, Bath, Blacksmith, Brickyard, Fishing Quay, Garden, Granary, Library, Lighthouse, Market, Monument, Saw Pit, Stonecutter, Villa
- **Second age:** Armorer, Bank, Bazaar, Dungeon, Gristmill, Guildhall, Hospital, Inn, Kiln, Medieval Bridge, Medieval Walls, Menagerie, Observatory, Palace, Pavilion, Sawmill, Shipyard, Temple, University, Wharf
- **Third age:** Aerodrome, Cannery, City Hall, City Park, Defensive Fortifications, Department Store, Factory, Grocer, Ironworks, Laboratory, Launch Pad, Military Academy, Modern Bridge, Museum, Opera House, Port, Radio Station, Rail Station, Schoolhouse, Stock Exchange, Tenement

The age split for Gristmill, Sawmill and Observatory is [UNVERIFIED].

## Land work everyone gets

From https://well-of-souls.com/civ/civ7_improvements.html.

- Farm, Woodcutter, Mine, Fishing Boats, Clay Pit, Plantation, Camp, Pasture, Quarry, Oil Rig, Expedition Base
- From friendly small towns: Stone Head, Hillfort, Megalith, Step Pyramid, Company Post, Monastery, Kasbah, Emporium, Institute, Open-Air Museum

## Units everyone gets

From https://well-of-souls.com/civ/civ7_units.html.

| Kind | First age | Second age | Third age |
|---|---|---|---|
| On foot | Warrior, Spearman, Phalanx | Swordsman, Man-at-Arms, Pikeman | Line Infantry, Rifle Infantry, Infantry Company, Partisan |
| Ranged | Slinger, Archer | Heavy Archer, Crossbowman, Arquebusier | Field Cannon, Field Gun, AT Gun |
| Mounted | Chariot | Courser, Knight, Lancer | Cuirassier, Landship, Tank |
| Siege | Ballista | Catapult, Trebuchet, Bombard | Mortar, Howitzer, Assault Gun |
| Sea | Galley, Quadrireme | Cog, Carrack, Galleon | Ship of the Line, Ironclad, Cruiser, Dreadnought, Destroyer, Battleship, Submarine, Aircraft Carrier |
| Air | none | none | Biplane, Trench Fighter, Fighter, Dive Bomber, Bomber, Heavy Bomber |
| Leaders | Army Commander | Fleet Commander | Squadron Commander |
| Civilians | Founder, Settler, Migrant, Scout, Merchant, Trade Caravan, Trade Ship | Missionary, Physician, Treasure Fleet | Explorer, Great Banker |
| Small towns | Foederati | Corsair | none |

## Wonders not tied to a people

From https://well-of-souls.com/civ/civ7_wonders.html: Colossus, Pyramid of the Sun, Nalanda, Terracotta Army, Petra, Mausoleum of Theodoric, Shwedagon Zedi Daw, Notre Dame, Oxford University, Taj Mahal.
