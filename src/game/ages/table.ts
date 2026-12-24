/** Buildings of the Iron, Classical and Medieval ages: one table for cost, look, card and use. Every one works through the ordinary batch system
 *  (goods in, one worker, then goods out or a timed service), so the player, Auto and every rival use them by the same rules.
 *  This file imports nothing at runtime: constants.ts, the drawing code and the menus all read it. */
export type AgeCategory='Village'|'Food'|'Industry'|'Defense';
export type AgeBuildingDef={name:string;w:number;d:number;food:number;wood:number;stone:number;copper?:number;iron?:number;pop:number;hp:number;age:number;/** at most two short lines */hint:string;
 build:number;/** an existing building whose drawing it borrows */look:string;category:AgeCategory;slots:number;/** wheels, walls and heat: which slope class it stands like */slope:'workshop'|'storage'|'civic'};
/** Footprints of the buildings whose drawings are borrowed (kept equal, so a borrowed drawing always fits). */
const SIZE:Record<string,readonly [number,number]>={forge:[6.4,6],smokehouse:[4,4],workshop:[5.4,4.8],warehouse:[6.6,6],barracks:[8.8,8.2],fibreWorkshop:[4,4],market:[7.4,7],temple:[8.4,8],university:[10,8.6],watchtower:[4.6,4.6],stables:[8.4,8],greatCistern:[7,7],kiln:[4,4]};
const D=(name:string,cost:{food?:number;wood:number;stone:number;copper?:number;iron?:number},hp:number,age:number,build:number,look:string,category:AgeCategory,slots:number,slope:AgeBuildingDef['slope'],hint:string):AgeBuildingDef=>
 ({name,w:SIZE[look][0],d:SIZE[look][1],food:0,...cost,pop:0,hp,age,hint,build,look,category,slots,slope});
export const AGE_BUILDINGS={
 // Iron
 bloomery:D('Bloomery yard',{wood:40,stone:50},340,2,26,'forge','Industry',2,'workshop','Smelts three loads of iron ore in one fire. Takes less charcoal and time than the forge.'),
 smithy:D('Smithy',{wood:50,stone:30},340,2,24,'workshop','Industry',1,'workshop','Forges nails and iron tools. Nails make building work a quarter faster.'),
 saltworks:D('Saltworks',{wood:36,stone:14},260,2,20,'smokehouse','Food',2,'workshop','Boils salt, then salts fish and meat. Salted food keeps, whatever the weather.'),
 wheelwright:D('Wheelwright',{wood:50,stone:8},280,2,22,'workshop','Industry',1,'workshop','Fits iron tyres to carts and sleds. Loaded ones go a quarter faster.'),
 raisedGranary:D('Raised granary',{wood:56,stone:8},260,2,20,'warehouse','Food',1,'storage','Room for 400 food off the damp ground. Grain that is turned here hardly rots.'),
 mootHall:D('Moot hall',{wood:70,stone:20},420,2,26,'barracks','Village',1,'civic','People gather here by the fire and settle quarrels. Calms unrest.'),
 weavingHall:D('Weaving hall',{wood:54,stone:6},280,2,22,'workshop','Industry',2,'workshop','Standing looms weave four times the cloth in one go. Takes plant or wool yarn.'),
 dyeHouse:D('Dye house',{wood:40,stone:16},260,2,20,'fibreWorkshop','Industry',1,'workshop','Dyes cloth blue with berries or woad. Dyed cloth sells for half as much again.'),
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
} as const satisfies Record<string,AgeService>;
export type AgeServiceId=keyof typeof AGE_SERVICES;
export const isAgeService=(r:string):r is AgeServiceId=>Object.hasOwn(AGE_SERVICES,r);
export const AGE_RULES={nailsPerBuilding:8,nailPace:1.25,cartPace:1.25,granaryRoom:400,granaryLoss:.3,mootCalm:5} as const;
