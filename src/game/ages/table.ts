/** Buildings of the Iron, Classical and Medieval ages: one table for cost, look, card and use. Every one works through the ordinary batch system
 *  (goods in, one worker, then goods out or a timed service), so the player, Auto and every rival use them by the same rules.
 *  This file imports nothing at runtime: constants.ts, the drawing code and the menus all read it. */
import {RENAISSANCE_BUILDINGS,RENAISSANCE_SERVICES} from '../eras/renaissance/table';
import {INDUSTRIAL_BUILDINGS,INDUSTRIAL_SERVICES} from '../eras/industrial/table';
export type AgeCategory='Village'|'Food'|'Industry'|'Defense';
export type AgeBuildingDef={name:string;w:number;d:number;food:number;wood:number;stone:number;copper?:number;iron?:number;pop:number;hp:number;age:number;/** at most two short lines */hint:string;
 build:number;/** an existing building whose drawing it borrows */look:string;category:AgeCategory;slots:number;/** wheels, walls and heat: which slope class it stands like */slope:'workshop'|'storage'|'civic'};
/** Footprints of the buildings whose drawings are borrowed (kept equal, so a borrowed drawing always fits). */
const SIZE:Record<string,readonly [number,number]>={forge:[6.4,6],smokehouse:[4,4],workshop:[5.4,4.8],warehouse:[6.6,6],barracks:[8.8,8.2],fibreWorkshop:[4,4],market:[7.4,7],temple:[8.4,8],university:[10,8.6],watchtower:[4.6,4.6],stables:[8.4,8],greatCistern:[7,7],kiln:[4,4]};
const D=(name:string,cost:{food?:number;wood:number;stone:number;copper?:number;iron?:number},hp:number,age:number,build:number,look:string,category:AgeCategory,slots:number,slope:AgeBuildingDef['slope'],hint:string):AgeBuildingDef=>
 ({name,w:SIZE[look][0],d:SIZE[look][1],food:0,...cost,pop:0,hp,age,hint,build,look,category,slots,slope});
export const AGE_BUILDINGS={
 // No age of its own: opened by written lists (methods/defs-eras.ts)
 tabletHouse:D('Tablet house',{wood:36,stone:16},300,1,22,'workshop','Village',1,'workshop','Scribes count the stores and write letters here. They are grown people taken from the fields.'),
 // No age of its own: opened by a pump that pays (eras/steam)
 pumpHouse:D('Pump house',{wood:50,stone:60,iron:12},420,1,30,'forge','Industry',1,'workshop','A steam pump beside a flooded pit. It burns the coal seam next to it and smokes.'),
 // Iron
 bloomery:D('Bloomery yard',{wood:40,stone:50},340,2,26,'forge','Industry',2,'workshop','Smelts three loads of iron ore in one fire. Takes less charcoal and time than the forge.'),
 smithy:D('Smithy',{wood:50,stone:30},340,2,24,'workshop','Industry',1,'workshop','Forges nails and iron tools. Nails make building work a quarter faster.'),
 saltworks:D('Saltworks',{wood:36,stone:14},260,2,20,'smokehouse','Food',2,'workshop','Boils salt, then salts fish and meat. Salted food keeps, whatever the weather.'),
 wheelwright:D('Wheelwright',{wood:50,stone:8},280,2,22,'workshop','Industry',1,'workshop','Fits iron tyres to carts and sleds. Loaded ones go a quarter faster.'),
 raisedGranary:D('Raised granary',{wood:56,stone:8},260,2,20,'warehouse','Food',1,'storage','Room for 400 food off the damp ground. Grain that is turned here hardly rots.'),
 mootHall:D('Moot hall',{wood:70,stone:20},420,2,26,'barracks','Village',1,'civic','People gather here by the fire and settle quarrels. Calms unrest.'),
 weavingHall:D('Weaving hall',{wood:54,stone:6},280,2,22,'workshop','Industry',2,'workshop','Standing looms weave four times the cloth in one go. Takes plant or wool yarn.'),
 dyeHouse:D('Dye house',{wood:40,stone:16},260,2,20,'fibreWorkshop','Industry',1,'workshop','Dyes cloth blue with berries or woad. Dyed cloth sells for half as much again.'),
 // Classical
 bathhouse:D('Public baths',{wood:60,stone:140},560,3,34,'temple','Village',1,'civic','Warm baths keep people clean and well: a third less illness. Takes much water and wood.'),
 theatre:D('Theatre',{wood:90,stone:120},560,3,34,'university','Village',1,'civic','Plays rest tired people and lift the mood of the whole town. Costumes take cloth.'),
 fountainHouse:D('Fountain house',{wood:20,stone:90},420,3,28,'greatCistern','Village',1,'storage','Closed clay pipes bring clean water. Helps put out fires close by.'),
 mint:D('Mint',{wood:50,stone:70},380,3,26,'forge','Industry',1,'workshop','Strikes coins from copper or silver. With coins in store, less is lost in every trade.'),
 schoolhouse:D('Schoolhouse',{wood:80,stone:50},360,3,26,'barracks','Village',1,'civic','Lessons on wax and clay. While they last, everyone learns their craft a quarter faster.'),
 hospital:D('Hospital',{wood:80,stone:80},460,3,30,'barracks','Village',1,'civic','Nurses the sick back to work. Wounds heal much faster while it is staffed.'),
 lighthouse:D('Harbour light',{wood:40,stone:110},520,3,30,'watchtower','Village',1,'workshop','A fire on a tower by your dock. Your boats near it take half the harm from storms.'),
 masonYard:D("Mason's yard",{wood:60,stone:40},320,3,24,'workshop','Industry',2,'workshop','Cuts dressed stone, burns lime and saws marble in large lots. Stone walls start here.'),
 // Medieval
 guildHall:D('Guild hall',{wood:110,stone:110},600,4,36,'barracks','Industry',1,'civic','Masters set the rules of each craft. While they meet, every workshop works a tenth faster.'),
 fullingMill:D('Fulling mill',{wood:80,stone:50},360,4,30,'workshop','Industry',2,'workshop','Hammers wool into felt by the load, and fixes wool cloth with alum. Fewer hands, more warm coats.'),
 monastery:D('Monastery',{wood:90,stone:160},640,4,38,'temple','Village',2,'civic','Feeds the hungriest at its gate and copies books on parchment. Books teach every craft.'),
 inn:D('Inn',{wood:100,stone:60},440,4,30,'barracks','Village',1,'civic','A bed and a meal for traders. Offers come more often and partners will trade more.'),
 bellTower:D('Bell tower',{wood:50,stone:110},520,4,30,'watchtower','Defense',1,'workshop','A watchman rings for fire. Neighbours come running, so fires near it burn far slower.'),
 titheBarn:D('Great barn',{wood:130,stone:60},480,4,32,'warehouse','Food',1,'storage','Room for 1200 food under one roof. Well stacked, everything in it keeps longer.'),
 blastForge:D('Blast forge',{wood:80,stone:140,iron:6},460,4,34,'forge','Industry',2,'workshop','Great bellows melt a huge load of ore straight to iron. Also turns iron into steel.'),
 armoury:D('Armoury',{wood:80,stone:90,iron:4},480,4,30,'workshop','Defense',1,'workshop','Forges swords six at a time, in iron or steel. Arms a whole company in one season.'),
 ...RENAISSANCE_BUILDINGS,
 ...INDUSTRIAL_BUILDINGS,
} as const satisfies Record<string,AgeBuildingDef>;
export type AgeBldType=keyof typeof AGE_BUILDINGS;
export const AGE_TYPES=Object.keys(AGE_BUILDINGS) as AgeBldType[];
export const isAgeBuilding=(t:string):t is AgeBldType=>Object.hasOwn(AGE_BUILDINGS,t);
export const ageBuildingDef=(t:string):AgeBuildingDef|undefined=>isAgeBuilding(t)?AGE_BUILDINGS[t]:undefined;
/** The building whose shape is drawn for this one (itself for all others). */
export const buildingLook=(t:string):string=>ageBuildingDef(t)?.look??t;
/** Build-menu tab, or undefined for the older buildings, which keep their own lists. */
export const ageCategory=(t:string):AgeCategory|undefined=>ageBuildingDef(t)?.category;
/** Fields of the ordinary building table. */
export const AGE_BUILDING_ROWS=Object.fromEntries(AGE_TYPES.map(t=>{const {build,look,category,slots,slope,...row}=AGE_BUILDINGS[t] as AgeBuildingDef;void[build,look,category,slots,slope];return[t,row];})) as Record<AgeBldType,Omit<AgeBuildingDef,'build'|'look'|'category'|'slots'|'slope'>>;
export const AGE_BUILD_TIME=Object.fromEntries(AGE_TYPES.map(t=>[t,AGE_BUILDINGS[t].build])) as Record<AgeBldType,number>;

/** Timed services: the batch has no goods, it keeps something going for a while. `seconds` is in a Classic year and grows with the length of the year. */
export type AgeService={type:AgeBldType;seconds:number;gives:string};
export const AGE_SERVICES={
 shoeCarts:{type:'wheelwright',seconds:600,gives:'loaded carts and sleds go 25% faster'},
 turnGrain:{type:'raisedGranary',seconds:300,gives:'grain and pulses here rot 70% slower'},
 holdMoot:{type:'mootHall',seconds:300,gives:'quarrels are settled, so there is less unrest'},
 fillBaths:{type:'bathhouse',seconds:300,gives:'a third less illness, and people are more content'},
 stagePlays:{type:'theatre',seconds:300,gives:'people are rested and more content'},
 mendPipes:{type:'fountainHouse',seconds:600,gives:'clean water in closed pipes'},
 holdLessons:{type:'schoolhouse',seconds:300,gives:'everyone learns their craft 25% faster'},
 nurseSick:{type:'hospital',seconds:300,gives:'the sick get up again and wounds heal faster'},
 burnLight:{type:'lighthouse',seconds:240,gives:'your boats near the light take half the storm damage'},
 holdGuild:{type:'guildHall',seconds:300,gives:'every workshop works 10% faster'},
 feedPoor:{type:'monastery',seconds:300,gives:'the hungriest are fed and people are more content'},
 hostTraders:{type:'inn',seconds:300,gives:'trade offers come a third more often, and partners trade more'},
 keepWatch:{type:'bellTower',seconds:300,gives:'fires within 70 m burn far slower'},
 stackBarn:{type:'titheBarn',seconds:600,gives:'food kept here rots 40% slower'},
 ...RENAISSANCE_SERVICES,
 ...INDUSTRIAL_SERVICES,
} as const satisfies Record<string,AgeService>;
export type AgeServiceId=keyof typeof AGE_SERVICES;
export const isAgeService=(r:string):r is AgeServiceId=>Object.hasOwn(AGE_SERVICES,r);
export const AGE_RULES={nailsPerBuilding:8,nailPace:1.25,cartPace:1.25,granaryRoom:400,granaryLoss:.3,mootCalm:5,
 bathIllness:.67,bathCalm:3,playCalm:4,playRest:.2,playReach:90,pipedFouling:.3,lessonRate:1.25,hospitalCare:1.8,nursed:4,lightReach:320,lightShelter:.5,mintCoins:24,mintSpread:.04,
 guildPace:1.1,almsFed:8,almsCalm:3,innOften:1.33,innVolume:25,bellReach:70,bellHelp:.5,barnRoom:1200,barnLoss:.6} as const;
