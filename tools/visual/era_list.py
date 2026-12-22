"""The whole-game list, one era at a time. Each line: part of the game | kind | who places it | things, separated by ;
Marks after a name: * already in the game code, + made as new concept art, ^ Boris asked for it by name. (many) can combine.
Who: You = the player decides, Town = people build it themselves when they need it, Land = found or worked on the map, Army, Fleet, People, Goods."""
ERAS = {
'Old Stone Age': """
Survive|Building|You|Rock shelter+; Hide tent+; Brush hut*+; Mammoth-bone hut+; Campfire*+; Storage tent+
Survive|Work place|You|Meat drying rack*+; Hide rack*+; Smoking tent*+; Butchering spot*+; Snare line*+; Toolmaking spot*+; Wood pile+; Stone pile+
Survive|Animal|Land|Mammoth+; Woolly rhino; Reindeer+; Red deer*; Giant deer; Wild cattle; Bison; Ibex; Wild sheep; Boar*; Wolf*+; Bear*; Cave lion; Hyena; Dog
Survive|Tool|Goods|Hand axe; Flint knife; Scraper; Digging stick; Bone needle; Torch; Hide bucket+; Eggshell flask+; Cord and nets; Basket+
Fight|Person|Army|Hunter with spear+; Club fighter; Stone thrower
Fight|Weapon|Goods|Flint spear+; Throwing spear; Spear thrower; Club
Explore|Person|People|Scout*; Tracker; Fire keeper
Explore|Boat|Fleet|Log raft*+
Diplomacy|Meeting|You|Gift exchange; Shared hunt; Marriage between bands
Culture|Building|Town|Grave+; Skull pole+; Painted cave; Storytelling fire
""",
'Middle Stone Age': """
Survive|Work place|You|Fishing bank*; Fish trap; Fish weir; Nut roasting pit; Shell heap; Eel trap; Bark and cord place*
Survive|Animal|Land|Elk; Beaver; Waterfowl; Salmon and pike; Seal
Survive|Tool|Goods|Fish hook; Harpoon; Net; Small flint blades; Adze; Birch pitch glue; Skis and snowshoes
Fight|Person|Army|Archer*; Ambush hunter
Fight|Weapon|Goods|Bow; Flint-tipped arrows; Wrist guard
Explore|Boat|Fleet|Dugout canoe*; Hide boat; Paddle
Explore|Vehicle|You|Sledge*; Dog sled
Town|Building|Town|Bark-floored hut; Summer camp; Winter camp
Diplomacy|Meeting|You|Seasonal gathering; Fishing rights deal; Shell and amber trade
Culture|Building|Town|Antler headdress ritual place; Marked trail stones
""",
'New Stone Age': """
Survive|Land work|You|Wheat field*+; Barley field+; Pea and lentil field*+; Flax field+; Fallow field*; Cleared forest; Pasture*; Orchard start
Survive|Work place|You|Threshing floor*; Grinding stone*; Bread oven*; Raised granary*+; Grain pit; Animal pen*+; Hay stack; Well*; Clay pit; Flint mine+
Survive|Animal|Land|Goat*+; Sheep*+; Cattle*+; Pig*; Crop pests; Bees
Town|Building|Town|Round hut*+; Longhouse*; Stilt house; Mudbrick house*; Village hall*+; Refuse heap^; Latrine pit^; Footpaths
Make|Work place|You|Potter's shelter*; Pottery kiln*; Weaving shelter*; Basket maker; Tanning yard*+; Clothing shelter*; Woodcutter camp*; Stone axe grinder; Salt spring
Fight|Building|You|Palisade*+; Timber gate*; Ditch and bank*; Wooden watchtower*
Fight|Person|Army|Village militia; Slinger; Axe fighter; Raider
Explore|Boat|Fleet|Plank rowing boat*; River ferry*
Diplomacy|Building|You|Meeting ground; Boundary stones; Trading place; Hostage guest house
Culture|Building|You|Standing stone; Dolmen; Stone circle*+; Burial mound; Sacred grove*; Cairn*
""",
'Copper Age': """
Make|Work place|You|Copper mine*; Crushing yard; Charcoal clamp*; Copper furnace*; Copper smith; Gold panning
Town|Building|Town|Walled village; Two-room house; Chief's house; Shared storehouse*
Survive|Land work|You|Small irrigation ditch*; Olive grove; Vineyard*; Date palms
Survive|Animal|Land|Donkey*; Wild horse; Milking herd
Explore|Vehicle|You|Handcart*^; Ox sledge; Pack donkey train*
Fight|Person|Army|Copper axe warrior; Chief's guard
Fight|Weapon|Goods|Copper axe; Copper dagger; Hide shield
Diplomacy|Meeting|You|Clan alliance; Copper trade route; Tribute
Culture|Building|You|Chief's tomb; Small shrine; Painted pottery workshop
""",
'Bronze Age': """
Survive|Land work|You|Irrigation canal*; Terraced field; Rice paddy; Olive and fruit orchard*; Reservoir
Survive|Work place|You|Brewery*; Olive press*; Wine press*; Dairy; Salt pans; Cistern*; Great cistern*; State granary; Fish drying yard
Survive|Animal|Land|Horse*; Ox team*; Goose and duck
Town|Building|Town|Courtyard house; Multi-story mudbrick house; Town hall*; Market stalls*; Warehouse*; Covered drain^; Paved lane; Street well; Rubbish cart^; Inn
Make|Work place|You|Tin mine; Bronze smithy*; Mold and casting yard; Brickyard*; Quarry*; Carpenter; Cartwright; Dye works; Jeweler; Glass beads; Stables*
Fight|Building|You|Mudbrick wall; Fortified gate*; Barracks*; Armory; Chariot yard; Border fort
Fight|Person|Army|Bronze spearman*; Bronze swordsman*; Bronze archer*; Shield bearer; War chariot; Commander; Palace guard
Fight|Siege|Army|Battering ram*; Scaling ladder*
Explore|Boat|Fleet|Sailing boat*; Oared war boat*; River cargo boat; Reed boat+
Explore|Building|You|Dock*; Slipway*; Beacon tower*; Desert waystation*
Diplomacy|Building|You|Palace; Envoy house; Treaty stone; Royal gift store; Customs post
Diplomacy|Person|People|Envoy*; Scribe; Royal bride or groom; Tax collector
Culture|Building|You|Temple*+; Shrine; Royal tomb+; Stepped pyramid+; Statue; Scribe school; Music and dance hall
""",
'Iron Age': """
Survive|Land work|You|Iron-ploughed field; Horse pasture; Hop and herb garden; Drained marsh
Survive|Animal|Land|Camel; Chicken; War dog; Mule
Survive|Work place|You|Rotary quern house; Salt mine; Fish sauce works; Beehives
Town|Building|Town|Stone-footed house; Great roundhouse+; Chief's hall+; Timber town house; Public well; Dung and compost yard^; Roadside inn*
Make|Work place|You|Iron mine*; Bloomery*; Iron smithy*; Armorer; Lime kiln*; Stonecutter's yard*; Coin mint*; Shipwright*; Rope maker; Leather workshop
Fight|Building|You|Hillfort; Rampart gate+; Stone wall*; Signal tower; Cavalry stable
Fight|Person|Army|Iron swordsman*; Heavy spearman*; Horseman*; Horse archer; Camel rider; Javelin thrower; Slinger company; Sapper
Fight|Siege|Army|Covered ram*; Siege ladder team*
Explore|Boat|Fleet|Galley*; Trading ship*; Coastal explorer*
Explore|Building|You|Camel caravan stop; Colony outpost; Lighthouse fire*
Diplomacy|Building|You|Assembly ground; Oath stone; Foreign merchants' quarter
Culture|Building|You|Rock-cut tomb+; Hill sanctuary; Bard's hall; Law pillar; Games field
""",
'Classical': """
Survive|Land work|You|Villa estate; Aqueduct*; Dam; Vineyard terraces; Fish ponds
Survive|Work place|You|Public granary; Watermill*; Public bakery; Slaughterhouse; Hospital; Herb garden; Fire watch station^
Town|Building|Town|Atrium house; Apartment block^; Villa; Shops; Fountain; Public baths; Public toilets^; Stone sewer^; Paved road*; Public square; Park and garden; Rubbish pit outside the walls^
Make|Work place|You|Glassworks; Concrete yard; Tile works; Marble quarry; Silver and lead mine*; Dye house*; Arms factory; Paper or papyrus maker; Water-powered saw
Fight|Building|You|City wall and towers+; Marching camp; Frontier fort; Frontier wall; Arsenal^; War harbor*; Gladiator school
Fight|Person|Army|Legion soldier; Phalanx soldier*; Heavy horseman; War elephant; Elite guard; Field engineer; Army medic; Scout rider; Auxiliary archer
Fight|Siege|Army|Catapult*; Bolt thrower; Siege tower*; Siege ramp; Earth mine
Explore|Boat|Fleet|War galley*; Great galley*; Large merchant ship*; Grain ship
Explore|Building|You|Lighthouse*; Large harbor*; Breakwater*; Mapmaker's house; Survey post
Diplomacy|Building|You|Senate or council house; Embassy; Governor's palace; Provincial capital; Courthouse; Treasury; Triumphal arch
Diplomacy|Person|People|Ambassador; Governor*; Spy; Judge; Census taker; Interpreter
Culture|Building|You|Library^; Academy*; Theater; Arena; Chariot racetrack; Grand temple+; Museum; Mausoleum; Public school; Botanical garden
""",
'Medieval': """
Survive|Land work|You|Three-field farm; Fish pond; Royal forest; Drained polder; Tea or spice garden; Terraced rice
Survive|Work place|You|Windmill*+; Watermill with gears; Tithe barn; Bakehouse; Smokehouse and salting shed; Hospital; Plague house; Apothecary
Town|Building|Town|Half-timbered house+; Tower house; Tavern; Bath house; Town well house; Cesspit and night cart^; Cobbled street; Market cross; Guild quarter; Almshouse
Make|Work place|You|Guild workshop; Fulling mill; Sawmill; Blast furnace; Glassworks; Paper mill; Shipyard*; Bell foundry; Silk house; Steel smith*; Coal pit
Fight|Building|You|Castle*+; Moat and drawbridge*; Town wall and gatehouse; Tournament ground; Fletcher; Prison; Knightly order house; Border watchtower
Fight|Person|Army|Knight; Man-at-arms; Longbowman; Crossbowman; Pikeman*; Mounted archer; Samurai-style warrior; Mercenary band; Squire; Holy warrior
Fight|Siege|Army|Trebuchet*; Stone-throwing engine; Siege shield; Fire pots
Explore|Boat|Fleet|Longship*+; Cog*; Junk; Dhow; Ocean canoe
Explore|Building|You|Caravan inn; Stone bridge*; Pilgrim road; Trading post; Mapmaking room; Monastery guest house
Diplomacy|Building|You|Royal court; Parliament hall; Foreign trade enclave; Marriage alliance chapel; Treaty hall; Religious council
Diplomacy|Person|People|Herald; Bishop or high priest; Merchant prince; Spy; Papal-style envoy; Vassal lord*
Culture|Building|You|Church+; Mosque; Pagoda; Synagogue; Monastery; Great cathedral; University*^; Observatory^; Library of manuscripts^; Hall of heroes
""",
'Renaissance': """
Survive|Land work|You|New World crops; Sugar or cotton plantation; Drained fields with windpumps; Botanical garden
Survive|Work place|You|Grain exchange; Public hospital; Quarantine island; Coffee house; Distillery; Fire brigade^
Town|Building|Town|Merchant house; Palazzo; Town square with arcade; Fountain network; Covered market; Row houses; Public clock tower; Sewer canals^; Formal gardens; Street lamps
Make|Work place|You|Print shop*; Cannon foundry; Gunpowder mill*; Clockmaker; Lens maker; Lace and silk works; Porcelain works; Deep mine with pumps; Sugar refinery; Large shipyard*
Fight|Building|You|Star fort; Arsenal^; Powder magazine; Coastal battery; Naval base*; Military engineering school
Fight|Person|Army|Musketeer*; Pike and shot company; Heavy cavalry; Dragoon; Grenadier; Marine; Engineer; Fencing officer; Privateer crew
Fight|Siege|Army|Bombard; Field cannon; Mortar; Mine and countermine
Explore|Boat|Fleet|Caravel; Carrack; Galleon*; Ship of the line; Treasure ship; Privateer; Survey ship
Explore|Building|You|Drydock*; Overseas trading post; Colony town; Mission; Explorers' society; Map and globe house; Lighthouse with lens
Explore|Person|People|Navigator; Naturalist; Ship's captain; Overseas settler; Missionary
Diplomacy|Building|You|Permanent embassy; Chancery and code room; Trading company house; Bank; Stock exchange; Peace congress hall
Diplomacy|Person|People|Resident ambassador; Spymaster; Banker; Trade company agent
Culture|Building|You|Grand theater; Art academy; Printing house library^; Observatory with telescope^; Great dome; Palace gardens; Anatomy theater; Opera house
""",
'Industrial': """
Survive|Land work|You|Mechanized farm; Cotton and wool estate; Cattle ranch; Coal seam*; Oil seep; Commercial forest
Survive|Work place|You|Steam grain mill; Cannery; Cold store; City hospital; Water tower; Pumping station; Fire station^; Clothing shop
Town|Building|Town|Workers' row houses; Tenement; Department store; Gasworks and gas lamps; Sewage pumping station^; Sewer tunnels^; Refuse yard and incinerator^; Public park; Zoo; Public school; Police station; Tram stop; Cemetery; Public swimming baths
Make|Work place|You|Cotton mill+; Factory; Ironworks*; Steelworks; Colliery*; Brickworks*; Machine shop*; Locomotive works; Rubber works; Chemical works; Paper factory; Meat packing plant
Fight|Building|You|Arsenal^; Military academy^; Coastal fort; Rail supply depot; Drill ground; Naval dockyard; Military hospital; Prisoner camp
Fight|Person|Army|Rifleman*; Line infantry; Cavalry trooper; Field gun crew*; Sharpshooter; Combat engineer; Marine; Machine gun crew; Field medic; Colonial soldier
Fight|Vehicle|Army|Armored train; Supply wagon train; Observation balloon; Siege howitzer
Explore|Boat|Fleet|Steam packet*; Paddle steamer; Ironclad; Clipper ship; Gunboat; Steam cargo ship; Polar ship; Torpedo boat
Explore|Building|You|Train station; Railway line*; Rail bridge; Tunnel; Ship canal; Coaling station; Polar base camp; Telegraph office*; Undersea cable station
Explore|Person|People|Polar explorer; Mountain climber; Archaeologist; Railway surveyor; Prospector; Emigrant family
Diplomacy|Building|You|Foreign ministry; Consulate; World's fair ground; Colonial office; Stock exchange; Central bank; Peace conference hall; Newspaper office
Diplomacy|Person|People|Diplomat; Journalist; Industrialist; Union leader; Secret agent
Culture|Building|You|Museum; Public library^; Opera house; University campus; Laboratory; Concert hall; Photography studio; Sports ground; Seaside resort; Golf course^; Department of antiquities
""",
'Electric': """
Survive|Land work|You|Tractor farm; Oil field; Hydroelectric dam; Fertilizer works; Irrigated desert
Survive|Work place|You|Power station*; Water treatment plant^; Modern hospital; Grocery store; Refrigerated warehouse; Vaccine laboratory; Civil defense shelter; Fire station with engines^
Town|Building|Town|Apartment building with elevator^; Tower block+; Suburb house; Office tower; Cinema; Radio station; Bus and car streets; Gas station; Subway station; Sewage treatment plant^; Landfill^; City park; Playground; Garage; Hotel
Make|Work place|You|Assembly line; Car factory; Aircraft factory; Tank factory; Electrical works; Aluminum smelter; Oil refinery; Machine tool plant; Film studio; Plastics plant; Shipyard with cranes
Fight|Building|You|Air force base^; Airstrip; Hangar; Radar station; Anti-aircraft battery; Bunker line; Trench line*; Naval base; Submarine pen; Munitions plant; Ammunition depot; Army training camp; Military airfield tower; Field hospital
Fight|Person|Army|Infantry squad; Machine gunner; Mortar team; Paratrooper; Commando; Tank crew; Pilot; Sniper; Partisan; Combat medic; Anti-tank team; Radio operator; Marine landing force
Fight|Vehicle|Army|Early tank; Medium tank; Heavy tank; Half-track; Artillery gun; Rocket launcher truck; Biplane; Fighter; Dive bomber; Heavy bomber; Transport plane; Jeep; Supply truck; Airship
Explore|Boat|Fleet|Destroyer; Cruiser; Battleship; Submarine; Aircraft carrier; Landing craft; Ocean liner; Oil tanker; Icebreaker; Seaplane
Explore|Building|You|Airport; Highway; Seaport with cranes; Weather station; Deep-sea dive ship; Long bridge
Explore|Person|People|Aviator; Deep-sea diver; Photographer; Geologist
Diplomacy|Building|You|World council hall; Intelligence headquarters; Radio propaganda station; War crimes court; International bank; Red relief agency
Diplomacy|Person|People|Codebreaker; Spy; War correspondent; Peace envoy; Resistance leader
Culture|Building|You|Stadium; Broadcast tower; Modern art museum; Research laboratory; Memorial; National park; Golf course^; Ski resort; Amusement park; Observatory with giant telescope^
""",
'Atomic': """
Survive|Land work|You|Center-pivot farm; Offshore oil rig; Uranium mine; Fish farm; Reforestation area
Survive|Work place|You|Nuclear power plant; Desalination plant; Supermarket; Trauma hospital; Fallout shelter; Seed vault; Emergency command center
Town|Building|Town|High-rise housing; Shopping mall; Suburb with garages; Parking structure; Highway interchange; Advanced sewage plant^; Recycling center^; Convention center; Office park; Sports complex; Motel; TV station
Make|Work place|You|Electronics factory; Jet engine works; Steel mini-mill; Container yard; Chemical complex; Missile plant; Computer center; Uranium enrichment plant
Fight|Building|You|Air force base with jet runways^; Missile silo; Early-warning radar; Command bunker; Naval air station; Special forces camp; Nuclear submarine base; Tank base; Helicopter base; Arsenal and depot^; Weapons test range; Border checkpoint
Fight|Person|Army|Mechanized infantry; Special forces; Air cavalry; Anti-air missile team; Peacekeeper; Guerrilla; Frogman; Drone technician; Military police
Fight|Vehicle|Army|Main battle tank; Infantry fighting vehicle; Self-propelled gun; Attack helicopter; Transport helicopter; Jet fighter; Jet bomber; Spy plane; Tanker plane; Cargo jet; Ballistic missile; Air defense missile truck
Explore|Boat|Fleet|Nuclear submarine; Supercarrier; Missile cruiser; Amphibious assault ship; Container ship; Research ship; Deep-sea submersible; Hydrofoil
Explore|Building|You|Rocket test site; Launch pad^; Mission control; Tracking station; Antarctic station; Undersea lab; International airport
Explore|Vehicle|Fleet|First satellite; Crewed capsule; Moon rocket; Moon lander; Space probe
Explore|Person|People|Astronaut; Test pilot; Rocket engineer; Oceanographer
Diplomacy|Building|You|Summit residence; Arms control office; Alliance headquarters; Foreign aid agency; Embassy compound; Spy station; Refugee center
Diplomacy|Person|People|Arms inspector; Defector; Summit negotiator; Double agent; Aid worker
Culture|Building|You|Olympic park; Space museum; Science center; Rock concert ground; University research park; Theme park; Golf resort^; National archive^
""",
'Information': """
Survive|Land work|You|Solar farm; Wind farm; Offshore wind farm; Vertical farm; Geothermal plant; Restored wetland; Flood barrier
Survive|Work place|You|Water recycling plant^; Biotech lab; Emergency drone base; Medical campus; Battery storage site; Food printing plant
Town|Building|Town|Glass skyscraper; Mixed-use tower; Smart home; Light rail; Bike streets; Data center; Waste-to-energy plant^; Automated sewer control center^; Co-working hall; Megamall; Rooftop gardens; Electric car charging hub
Make|Work place|You|Chip factory; Robot factory; Rare earth mine; Lithium works; Drone works; Automated port; 3D printing works; Aerospace plant; Pharmaceutical plant
Fight|Building|You|Drone airfield; Cyber command; Stealth bomber base^; Missile defense site; Satellite control station; Special operations base; Laser defense site; Automated arsenal^; Naval drone base
Fight|Person|Army|Modern infantry squad; Cyber operator; Drone operator; Special operator; Exosuit trooper; Bomb disposal team; Combat robot handler
Fight|Vehicle|Army|Stealth fighter; Stealth bomber; Attack drone; Drone swarm; Rocket artillery; Modern tank; Robot scout; Armored patrol truck; Tilt-rotor aircraft; Hypersonic missile
Explore|Boat|Fleet|Stealth destroyer; Naval drone; Attack submarine; Drone carrier; Seabed mining ship; Autonomous cargo ship
Explore|Building|You|Commercial spaceport^; Reusable rocket pad; High-speed rail station; Seabed research base; Giant radio telescope; Satellite network
Explore|Vehicle|Fleet|Reusable rocket; Space telescope; Mars rover; Crewed space station; Asteroid probe
Explore|Person|People|Mission scientist; Commercial astronaut; Deep-sea pilot; Climate researcher
Diplomacy|Building|You|Climate summit center; Trade bloc headquarters; World court; Digital embassy; Global health center; Sanctions office
Diplomacy|Person|People|Hacker; Trade negotiator; Activist; Media figure; Tech founder
Culture|Building|You|Digital library^; Contemporary art center; Esports arena; Film campus; World heritage site; Championship golf course^; Nature preserve
""",
'Space': """
Survive|Land work|You|Ice mine; Greenhouse dome; Regolith mine; Asteroid mine; Algae farm
Survive|Work place|You|Air plant; Closed-loop water and waste plant^; Radiation shelter; Fusion plant; Medical bay; Emergency escape pod
Town|Building|Town|Landing habitat; Buried tunnel home; Domed town; Rotating station ring; Floating sea city; Arcology tower; Airlock and suit room
Make|Work place|You|Fuel refinery; Orbital shipyard; Robot foundry; Zero-gravity factory; Nanofabricator; Spare parts printer
Fight|Building|You|Orbital defense platform; Space force base^; Shield generator; Planetary sensor grid; Orbital arsenal^
Fight|Person|Army|Vacuum infantry; Boarding team; Powered armor trooper; Drone commander; Colony militia
Fight|Vehicle|Army|Hover tank; Walker; Orbital drop pod; Space fighter; Missile frigate; Defense satellite; Boarding shuttle
Explore|Boat|Fleet|Cargo shuttle; Mars transfer ship; Mining barge; Colony ship; Long-range survey ship; Generation ship
Explore|Building|You|Spaceport^; Space elevator; Moon base; Mars base; Orbital station; Deep-space relay; Asteroid outpost; Underwater base^
Explore|Person|People|Colonist; Planet surveyor; Ship pilot; Terraforming engineer; Xenobiologist
Diplomacy|Building|You|Planetary council; Colony embassy; Independence hall; Orbital traffic authority; Resource treaty office
Diplomacy|Person|People|Colony governor; Independence leader; Interplanetary envoy
Culture|Building|You|Earth museum; Zero-gravity sports arena; Low-gravity golf course^; Archive of humanity^; First landing monument; Observation dome^
""",
}
GOALS = [
('Old Stone Age','Eat, keep warm, survive winter and predators','A camp that moves with the herds','Hunting big animals, small raids','A few families you know by name','Gifts and marriages with other bands','Follow herds, find caves and flint'),
('Middle Stone Age','Changing seasons and new food from water','Summer and winter camps','Bows and ambushes','Bands that meet once a year','Share fishing grounds','Boats open rivers and coasts'),
('New Stone Age','Harvests, storage, pests, herd sickness','A village that stays put','Raids on stored food, first walls','One village, first daughter villages','Boundaries and land rights','Find good soil and wild animals to tame'),
('Copper Age','Dry years, water sharing','Walled villages under a chief','Fights over ore and herds','Several villages owe one chief','Clans, tribute, copper trade','Find ore and trade paths'),
('Bronze Age','Floods, droughts, feeding a city','First cities with palaces','Chariots, bronze armies, sieges','A kingdom with taxes and scribes','Treaties, royal marriages, envoys','Tin from far away forces long trade'),
('Iron Age','Fuel and forests running low','Hillforts and market towns','Mass infantry and horsemen','Tribes joining or breaking away','Leagues and oaths','Colonies across the sea'),
('Classical','Clean water, disease, grain supply','Big cities with public works','Trained legions, siege engines, fleets','Provinces with governors','Embassies, client kings, spies','Map the known world'),
('Medieval','Plague and famine','Castles, guild towns, monasteries','Knights, castles, crossbows','Lords who must be kept loyal','Marriage, faith, rival claims','Caravans, pilgrims, northern seas'),
('Renaissance','New diseases and crops cross oceans','Banks, print shops, star forts','Gunpowder and ocean fleets','Overseas colonies and companies','Permanent embassies, balance of power','Find and chart new continents'),
('Industrial','Smoke, crowding, fire, sewage','Factories, rail, workers\' rows','Rifles, artillery, ironclads','Rail and telegraph hold it together','Rival blocs, colonies, world fairs','Poles, mountains, river sources'),
('Electric','Blackouts, bombing, fuel','Electric cities and suburbs','Tanks, aircraft, submarines','Total war economy','World council, propaganda, alliances','Skies and deep sea'),
('Atomic','Fallout, oil shocks','High-rises and highways','Nuclear standoff, proxy wars, jets','Superpower with allies','Arms control, aid, spying','Orbit, the Moon, ocean floor'),
('Information','Climate, cyber attacks, supply chains','Smart towers, renewable power','Drones, stealth, cyber','Global networks and trade blocs','Sanctions, summits, media','Mars probes, deep sea bases'),
('Space','Air, water, radiation, distance','Domes and stations','Orbital fights, colony revolts','Several worlds, slow messages','Colonies want independence','Asteroids, moons, other planets'),
]
import re
def rows():
    out=[]
    for era,t in ERAS.items():
        for l in t.strip().split('\n'):
            part,kind,who,things=l.split('|')
            for x in things.split(';'):
                x=x.strip();m=re.search(r'[*+^]+$',x);k=m.group() if m else '';n=x[:len(x)-len(k)] if k else x
                out.append([era,part,kind,n,{'You':'You place it','Town':'Town builds it itself','Land':'On the map','Army':'You command it','Fleet':'You command it','People':'Appears as a person','Goods':'Made in a workshop'}[who],'Yes' if '*' in k else 'No','First version made' if '+' in k else 'Not started','Yes' if '^' in k else None])
    return out
if __name__=='__main__':
    from collections import Counter
    R=rows();print(len(R));d=Counter((r[0],r[3]) for r in R);print([k for k,v in d.items() if v>1])
    for e in ERAS:q=[r for r in R if r[0]==e];print(e,len(q),'code',sum(r[5]=='Yes' for r in q),'art',sum(r[6]!='Not started' for r in q),Counter(r[1] for r in q))
