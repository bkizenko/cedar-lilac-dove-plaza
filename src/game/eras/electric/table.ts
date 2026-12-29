/** What the Electric Age builds and makes. Rows only: no runtime import but the row makers. Costs and amounts are game units. */
import {define as D} from '../../ages/define';
import {defineRecipe as R} from '../../recipeDefine';
export const ELECTRIC_ERA_BUILDINGS={
 oilWell:D('Oil well',{wood:60,stone:30,iron:16},340,7,28,'workshop','Industry',1,'workshop','Pumps oil at a seep. A seep runs dry one day.'),
 refinery:D('Refinery',{wood:50,stone:90,iron:24},420,7,32,'forge','Industry',2,'workshop','Cooks crude oil into motor fuel. It burns fiercely if it is hit.'),
 substation:D('Switch house',{wood:40,stone:30,copper:16},300,7,20,'fibreWorkshop','Industry',0,'workshop','Carries current another 90 m. Everything past it goes dark if it falls.'),
 waterworks:D('Waterworks',{wood:50,stone:90,iron:14},460,7,30,'greatCistern','Village',1,'storage','Electric pumps bring clean water by the thousand litres. No current, no water.'),
 sewageWorks:D('Sewage works',{wood:50,stone:120,iron:10},460,7,32,'greatCistern','Village',1,'storage','Cleans what a crowded town washes away: far less illness. The sludge feeds fields.'),
 nitrogenWorks:D('Nitrogen works',{wood:60,stone:110,iron:40},460,7,36,'forge','Industry',2,'workshop','Makes fertiliser out of air, coal and current. The same works can make powder instead.'),
 coldStore:D('Cold store',{wood:80,stone:60,iron:12},420,7,28,'warehouse','Food',0,'storage','Food hardly spoils while the current runs. When it stops, everything thaws.'),
 radioStation:D('Radio station',{wood:50,stone:50,copper:14},360,7,26,'watchtower','Village',1,'workshop','News reaches every town at once and voices calm the people. Enemies can listen too.'),
 armourWorks:D('Tank works',{wood:90,stone:110,iron:50},560,7,38,'barracks','Defense',1,'workshop','Builds tanks from steel and engines. A tank without fuel stands still.'),
 airfield:D('Air force base',{wood:120,stone:90,iron:40},560,7,38,'barracks','Defense',2,'civic','Builds planes and flies them: to look, to guard your sky, or to bomb.'),
 airport:{...D('Airport',{wood:120,stone:120,iron:30},480,7,40,'barracks','Village',1,'civic','Planes for people and goods to another airport, yours or a friend\'s. Wants level ground for its runway.'),w:13,d:8.6},
 arsenal:D('Arsenal',{wood:60,stone:120,iron:20},600,7,32,'warehouse','Defense',2,'storage','Fills shells for guns, tanks and planes. Keep it far from homes: it goes up if it burns.'),
 library:D('Public library',{wood:90,stone:110},460,7,32,'university','Village',1,'civic','Lends books to everyone. While it is open, no craft with a book is forgotten.'),
 observatory:D('Observatory',{wood:60,stone:120,copper:10},420,7,32,'watchtower','Village',1,'workshop','People who watch the sky foresee storms, and learn what flying beyond it would take.'),
 golfCourse:D('Golf course',{wood:60,stone:10},260,7,24,'stables','Village',1,'civic','The rich show off here and visitors are impressed. Drinks water that fields could use.'),
} as const;
export const ELECTRIC_ERA_ITEMS=['crudeOil','motorFuel','fertiliser','engineSet','shell','tank','aeroplane','reaper','tractor'] as const;
export const ELECTRIC_ERA_ITEM_NAMES={crudeOil:'crude oil',motorFuel:'motor fuel',fertiliser:'fertiliser',engineSet:'engine sets',shell:'shells',tank:'tanks',aeroplane:'planes',reaper:'reapers',tractor:'tractors'} as const;
export const ELECTRIC_ERA_RECIPE_SPECS={
 pumpOil:R({name:'Pump crude oil',workplace:'oilWell',inputs:{},wood:0,water:0,workSeconds:70,outputs:{crudeOil:12},food:0}),
 refineFuel:R({name:'Refine motor fuel',workplace:'refinery',inputs:{crudeOil:8},wood:0,water:6,workSeconds:80,outputs:{motorFuel:6},food:0}),
 fuelFromCoal:R({name:'Make motor fuel from coal',workplace:'refinery',inputs:{coal:14},wood:0,water:10,workSeconds:170,outputs:{motorFuel:4},food:0}),
 buildEngineSet:R({name:'Build an engine set',workplace:'machineShop',inputs:{pigIron:3,steel:2,copperWire:3},wood:0,water:0,workSeconds:150,outputs:{engineSet:1},food:0}),
 fixNitrogen:R({name:'Make fertiliser from air',workplace:'nitrogenWorks',inputs:{coal:4},wood:0,water:8,workSeconds:90,outputs:{fertiliser:8},food:0}),
 fixPowder:R({name:'Make powder from air',workplace:'nitrogenWorks',inputs:{coal:4,charcoal:2},wood:0,water:8,workSeconds:110,outputs:{gunpowder:8},food:0}),
 drySludge:R({name:'Dry sludge for the fields',workplace:'sewageWorks',inputs:{},wood:0,water:0,workSeconds:80,outputs:{fertiliser:2},food:0}),
 runPumps:R({name:'Run the pumps',workplace:'waterworks',inputs:{},wood:0,water:0,workSeconds:30,outputs:{},food:0}),
 cleanSewage:R({name:'Clean the sewage',workplace:'sewageWorks',inputs:{},wood:0,water:10,workSeconds:35,outputs:{},food:0}),
 broadcast:R({name:'Speak on the radio',workplace:'radioStation',inputs:{},wood:0,water:0,workSeconds:30,outputs:{},food:0}),
 fillShells:R({name:'Fill shells',workplace:'arsenal',inputs:{gunpowder:3,steel:1},wood:0,water:0,workSeconds:60,outputs:{shell:4},food:0}),
 buildReaper:R({name:'Build a reaper',workplace:'ironworks',inputs:{pigIron:3,steel:1},wood:8,water:0,workSeconds:120,outputs:{reaper:1},food:0}),
 buildTractor:R({name:'Build a tractor and thresher',workplace:'machineShop',inputs:{engineSet:1,steel:5,pigIron:2},wood:0,water:0,workSeconds:200,outputs:{tractor:1},food:0}),
 buildTank:R({name:'Build a tank',workplace:'armourWorks',inputs:{steel:10,engineSet:1,copperWire:2},wood:0,water:0,workSeconds:260,outputs:{tank:1},food:0}),
 buildPlane:R({name:'Build a plane',workplace:'airfield',inputs:{steel:3,cloth:4,engineSet:1,copperWire:1},wood:14,water:0,workSeconds:220,outputs:{aeroplane:1},food:0}),
 lendBooks:R({name:'Lend books',workplace:'library',inputs:{},wood:1,water:0,workSeconds:35,outputs:{},food:0}),
 watchSky:R({name:'Watch the night sky',workplace:'observatory',inputs:{paper:1},wood:0,water:0,workSeconds:60,outputs:{},food:0}),
 keepGreens:R({name:'Mow and water the greens',workplace:'golfCourse',inputs:{},wood:0,water:80,workSeconds:40,outputs:{},food:0}),
} as const;
/** Timed services of these buildings: seconds are in a Classic year. */
export const ELECTRIC_ERA_SERVICES={
 runPumps:{type:'waterworks',seconds:400,gives:'clean water at every door: a third less illness'},
 cleanSewage:{type:'sewageWorks',seconds:400,gives:'waste is cleaned: illness from crowding is cut by half'},
 broadcast:{type:'radioStation',seconds:300,gives:'news travels at once and people are calmer'},
 lendBooks:{type:'library',seconds:500,gives:'crafts written in books are not forgotten, and new ones come easier'},
 watchSky:{type:'observatory',seconds:600,gives:'storms are seen coming, and your boats keep out of them'},
 keepGreens:{type:'golfCourse',seconds:400,gives:'your people show their wealth, and rich families are content'},
} as const;
/** Current each draws, in the same kW as the power station gives. */
export const ELECTRIC_ERA_KW={refinery:.6,waterworks:1,sewageWorks:.8,nitrogenWorks:2.5,coldStore:.8,radioStation:.4,armourWorks:1.2,airfield:.8,arsenal:.3} as const;
