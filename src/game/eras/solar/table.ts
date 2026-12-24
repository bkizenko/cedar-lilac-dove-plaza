/** What the Solar Age builds and makes. Rows only. Costs and amounts are game units. */
import {define as D} from '../../ages/define';
import {defineRecipe as R} from '../../recipeDefine';
export const SOLAR_BUILDINGS={
 // Built in the Information Age: the port is what opens the last age
 spaceport:D('Spaceport',{wood:120,stone:260,copper:50,iron:120},760,9,60,'barracks','Village',2,'civic','Builds ships that leave the world, loads them, and speaks with those who went.'),
 solarField:D('Solar field',{wood:40,stone:30,copper:20},280,9,28,'stables','Industry',0,'civic','Current from daylight with nothing to burn. It wants open ground that could grow bread.'),
 batteryHouse:D('Battery house',{wood:50,stone:60,copper:40,iron:20},380,9,28,'warehouse','Industry',0,'storage','Keeps the day\'s spare current for the night. Needs batteries in store.'),
 panelWorks:D('Panel works',{wood:60,stone:100,copper:30,iron:30},440,9,36,'forge','Industry',2,'workshop','Makes solar panels and batteries. Both want chips or metals that others also want.'),
 closedGarden:D('Closed garden',{wood:70,stone:110,iron:30},440,10,40,'temple','Village',1,'civic','People live sealed in with plants, water and air, and learn why such places fail.'),
} as const;
export const SOLAR_ITEMS=['solarPanel','battery','starship','airTank'] as const;
export const SOLAR_ITEM_NAMES={solarPanel:'solar panels',battery:'batteries',starship:'colony ships',airTank:'nitrogen tanks'} as const;
export const SOLAR_RECIPE_SPECS={
 makePanels:R({name:'Make solar panels',workplace:'panelWorks',inputs:{glassPane:2,microchip:1,copperWire:2},wood:0,water:0,workSeconds:120,outputs:{solarPanel:2},food:0}),
 makeBatteries:R({name:'Make batteries',workplace:'panelWorks',inputs:{lead:2,copperWire:2},wood:0,water:4,workSeconds:110,outputs:{battery:2},food:0}),
 fillAirTanks:R({name:'Fill nitrogen tanks',workplace:'spaceport',inputs:{fertiliser:2,steel:1},wood:0,water:0,workSeconds:70,outputs:{airTank:2},food:0}),
 buildShip:R({name:'Build a colony ship',workplace:'spaceport',inputs:{rocket:4,microchip:8,solarPanel:4,steel:16},wood:0,water:0,workSeconds:520,outputs:{starship:1},food:0}),
 liveSealed:R({name:'Live sealed in for a season',workplace:'closedGarden',inputs:{airTank:1},wood:0,water:40,workSeconds:120,outputs:{},food:0}),
} as const;
export const SOLAR_SERVICES={
 liveSealed:{type:'closedGarden',seconds:900,gives:'settlers learn to keep air, water and soil going round'},
} as const;
export const SOLAR_KW={spaceport:2,panelWorks:1.5,closedGarden:.8} as const;
