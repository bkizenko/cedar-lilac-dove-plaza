/** What the Atomic Age builds and makes. Rows only. Costs and amounts are game units, not engineering. */
import {define as D} from '../../ages/define';
import {defineRecipe as R} from '../../recipeDefine';
export const ATOMIC_BUILDINGS={
 // Built in the Electric Age: running one is what opens the next age
 reactor:D('Reactor',{wood:60,stone:240,copper:30,iron:80},700,7,50,'university','Industry',1,'storage','As much current as five coal stations from a little uranium. Its cooling must never stop.'),
 uraniumMine:D('Uranium mine',{wood:70,stone:50,iron:20},380,7,30,'forge','Industry',1,'workshop','Digs uranium at a vein. The dust makes miners ill.'),
 enrichmentWorks:D('Enrichment works',{wood:80,stone:160,copper:40,iron:60},560,7,44,'barracks','Industry',1,'workshop','Makes fuel rods with a great deal of current. With far more of it, the heart of a bomb.'),
 weaponsLab:D('Weapons laboratory',{wood:60,stone:160,iron:40},560,8,42,'workshop','Defense',1,'workshop','Makes a warhead: one ends a town. Neighbours who learn of it will want their own.'),
 rocketBase:D('Rocket base',{wood:60,stone:200,iron:60},640,8,44,'watchtower','Defense',1,'workshop','Builds rockets and holds them ready. Once one flies nobody can call it back. Each launch throws stones over what stands close.'),
 radarStation:D('Radar station',{wood:50,stone:70,copper:24,iron:16},400,8,30,'watchtower','Defense',1,'workshop','Sees planes and rockets coming. Neglected or short of current, it sees things that are not there.'),
 hotline:D('Hotline office',{wood:50,stone:40,copper:12},300,8,22,'fibreWorkshop','Village',1,'civic','A line to every ruler who has one too. A false alarm can be asked about instead of answered.'),
 wasteVault:D('Waste vault',{wood:40,stone:220,iron:20},800,8,46,'greatCistern','Industry',1,'storage','Seals spent fuel under rock and lead. It must be left alone longer than anyone remembers.'),
} as const;
export const ATOMIC_ITEMS=['uraniumOre','fuelRod','spentFuel','bombCore','warhead','rocket'] as const;
export const ATOMIC_ITEM_NAMES={uraniumOre:'uranium ore',fuelRod:'fuel rods',spentFuel:'spent fuel',bombCore:'bomb cores',warhead:'warheads',rocket:'rockets'} as const;
export const ATOMIC_RECIPE_SPECS={
 digUranium:R({name:'Dig uranium ore',workplace:'uraniumMine',inputs:{},wood:2,water:4,workSeconds:100,outputs:{uraniumOre:8},food:0}),
 enrichFuel:R({name:'Make fuel rods',workplace:'enrichmentWorks',inputs:{uraniumOre:8,steel:1},wood:0,water:4,workSeconds:140,outputs:{fuelRod:2},food:0}),
 enrichCore:R({name:'Make a bomb core',workplace:'enrichmentWorks',inputs:{uraniumOre:40},wood:0,water:10,workSeconds:420,outputs:{bombCore:1},food:0}),
 tendReactor:R({name:'Tend the reactor',workplace:'reactor',inputs:{fuelRod:1},wood:0,water:40,workSeconds:40,outputs:{spentFuel:1},food:0}),
 buildWarhead:R({name:'Build a warhead',workplace:'weaponsLab',inputs:{bombCore:1,shell:4,copperWire:4},wood:0,water:0,workSeconds:300,outputs:{warhead:1},food:0}),
 buildRocket:R({name:'Build a rocket',workplace:'rocketBase',inputs:{steel:12,motorFuel:10,copperWire:4},wood:0,water:0,workSeconds:280,outputs:{rocket:1},food:0}),
 manRadar:R({name:'Watch the screens',workplace:'radarStation',inputs:{copperWire:1},wood:0,water:0,workSeconds:35,outputs:{},food:0}),
 keepHotline:R({name:'Keep the line open',workplace:'hotline',inputs:{paper:1},wood:0,water:0,workSeconds:30,outputs:{},food:0}),
 sealWaste:R({name:'Seal spent fuel under rock',workplace:'wasteVault',inputs:{spentFuel:3,lead:1},stone:12,wood:0,water:0,workSeconds:160,outputs:{},food:0}),
} as const;
export const ATOMIC_SERVICES={
 tendReactor:{type:'reactor',seconds:900,gives:'current from uranium'},
 manRadar:{type:'radarStation',seconds:400,gives:'planes and rockets are seen on their way'},
 keepHotline:{type:'hotline',seconds:600,gives:'rulers can ask each other before they answer an alarm'},
} as const;
export const ATOMIC_KW={uraniumMine:.6,enrichmentWorks:5,weaponsLab:1.5,rocketBase:1,radarStation:1,hotline:.1} as const;
