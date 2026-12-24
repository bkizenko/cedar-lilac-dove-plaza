/** What the Information Age builds and makes. Rows only. Costs and amounts are game units. */
import {define as D} from '../../ages/define';
import {defineRecipe as R} from '../../recipeDefine';
export const INFORMATION_BUILDINGS={
 // Built in the Atomic Age: working computers are what open the next age
 chipWorks:D('Chip works',{wood:80,stone:180,copper:50,iron:60},560,8,48,'university','Industry',1,'civic','Draws chips on glass sand. The first batches mostly fail; whoever has made most fails least.'),
 dataHall:D('Computer hall',{wood:80,stone:140,copper:40,iron:30},480,8,40,'warehouse','Industry',1,'storage','Plans every workshop, so all craft goes faster. Eats chips, water and current.'),
 cableHouse:D('Cable house',{wood:50,stone:60,copper:40},340,9,28,'fibreWorkshop','Village',1,'workshop','Joins you to every people with a cable. Crafts copy themselves both ways, and so do lies.'),
 newsroom:D('Newsroom',{wood:70,stone:60},360,9,28,'barracks','Village',1,'civic','Checks what is said and answers lies about you before they set hard.'),
 robotWorks:D('Robot works',{wood:80,stone:130,copper:30,iron:50},520,9,42,'workshop','Industry',1,'workshop','Builds machines that work in your shops day and night. The people they replace will ask what is left for them.'),
 windFarm:D('Wind turbines',{wood:60,stone:60,copper:20,iron:40},380,9,34,'watchtower','Industry',0,'workshop','Current from wind, with nothing to burn. On still days there is none.'),
 soilWorks:D('Soil works',{wood:60,stone:40},340,9,28,'stables','Food',1,'storage','Turns dung, straw and sludge into living earth and mends worn fields.'),
} as const;
export const INFORMATION_ITEMS=['microchip','robot','livingSoil'] as const;
export const INFORMATION_ITEM_NAMES={microchip:'chips',robot:'robots',livingSoil:'living soil'} as const;
export const INFORMATION_RECIPE_SPECS={
 drawChips:R({name:'Make chips',workplace:'chipWorks',inputs:{glassSand:4,copperWire:2},wood:0,water:30,workSeconds:200,outputs:{microchip:8},food:0}),
 runMachines:R({name:'Run the computers',workplace:'dataHall',inputs:{microchip:1},wood:0,water:20,workSeconds:40,outputs:{},food:0}),
 tendCable:R({name:'Tend the cable',workplace:'cableHouse',inputs:{copperWire:1},wood:0,water:0,workSeconds:35,outputs:{},food:0}),
 checkNews:R({name:'Check and answer the news',workplace:'newsroom',inputs:{paper:1},wood:0,water:0,workSeconds:40,outputs:{},food:0}),
 buildRobot:R({name:'Build a robot',workplace:'robotWorks',inputs:{microchip:3,steel:4,engineSet:1},wood:0,water:0,workSeconds:240,outputs:{robot:1},food:0}),
 makeSoil:R({name:'Make living soil',workplace:'soilWorks',inputs:{straw:6},wood:0,water:20,workSeconds:90,outputs:{livingSoil:4},food:0}),
 mendFields:R({name:'Mend worn fields',workplace:'soilWorks',inputs:{livingSoil:4},wood:0,water:10,workSeconds:60,outputs:{},food:0}),
} as const;
export const INFORMATION_SERVICES={
 runMachines:{type:'dataHall',seconds:500,gives:'every workshop works 15% faster'},
 tendCable:{type:'cableHouse',seconds:600,gives:'crafts and news pass freely between you and every people on the cable'},
 checkNews:{type:'newsroom',seconds:500,gives:'lies about you fade three times as fast'},
 mendFields:{type:'soilWorks',seconds:900,gives:'worn fields recover, and heat harms them less'},
} as const;
export const INFORMATION_KW={chipWorks:3,dataHall:3,cableHouse:.3,newsroom:.3,robotWorks:1.5} as const;
