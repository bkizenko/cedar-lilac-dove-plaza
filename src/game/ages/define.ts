/** One row of the later ages' building table. Leaf file: an age keeps its own rows in src/game/eras/<age>/table.ts, builds them with `define`, and table.ts spreads them in with one line. */
export type AgeCategory='Village'|'Food'|'Industry'|'Defense';
export type AgeBuildingDef={name:string;w:number;d:number;food:number;wood:number;stone:number;copper?:number;iron?:number;pop:number;hp:number;age:number;/** at most two short lines */hint:string;
 build:number;/** an existing building whose drawing it borrows */look:string;category:AgeCategory;slots:number;/** wheels, walls and heat: which slope class it stands like */slope:'workshop'|'storage'|'civic'};
/** Footprints of the buildings whose drawings are borrowed (kept equal, so a borrowed drawing always fits). */
export const SIZE:Record<string,readonly [number,number]>={forge:[6.4,6],smokehouse:[4,4],workshop:[5.4,4.8],warehouse:[6.6,6],barracks:[8.8,8.2],fibreWorkshop:[4,4],market:[7.4,7],temple:[8.4,8],university:[10,8.6],watchtower:[4.6,4.6],stables:[8.4,8],greatCistern:[7,7],kiln:[4,4]};
export const define=(name:string,cost:{food?:number;wood:number;stone:number;copper?:number;iron?:number},hp:number,age:number,build:number,look:string,category:AgeCategory,slots:number,slope:AgeBuildingDef['slope'],hint:string):AgeBuildingDef=>
 ({name,w:SIZE[look][0],d:SIZE[look][1],food:0,...cost,pop:0,hp,age,hint,build,look,category,slots,slope});
