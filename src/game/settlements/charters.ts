/**
 * Charters: how a hall is set up (DESIGN-languages-civs-settlements.md section 5.3). Pure data and small rules.
 * Colony: Roman garrison colony. Town: self-governing town under the mother city. Outpost: trading post (the cornerstone).
 * Daughter city: independent from the founding day, so never tracked, never counted.
 */
import type {Charter} from './schema';

export type CharterDef={id:Charter;label:string;model:string;control:string;
 /** Highest levy setting the charter allows (0 none .. 3 heavy). */maxLevy:0|1|2|3;
 /** Flat Allegiance points. */bonus:number;
 /** Multiplier on the overstretch pull this hall feels, and on how much it adds to the realm's count. */overstretchWeight:number;
 /** False: the hall has no Allegiance record at all. */tracked:boolean;
 drift:string};
export const CHARTER_DEFS:Record<Charter,CharterDef>={
 colony:{id:'colony',label:'Colony',model:'Roman garrison colony',control:'full direct orders',maxLevy:3,bonus:0,overstretchWeight:1,tracked:true,drift:'leaves angry if it leaves'},
 town:{id:'town',label:'Chartered town',model:'self-governing town under the mother city',control:'runs itself under a steward policy; you set stance and exports and place major buildings',maxLevy:1,bonus:10,overstretchWeight:.5,tracked:true,drift:'at autonomous it keeps running itself and pays tribute'},
 outpost:{id:'outpost',label:'Outpost',model:'trading post, merchant quarter',control:'the cornerstone post; few residents',maxLevy:0,bonus:0,overstretchWeight:1,tracked:true,drift:'can be bought or courted by a trade partner'},
 daughter:{id:'daughter',label:'Daughter city',model:'independent daughter city',control:'none: independent from the founding day',maxLevy:0,bonus:0,overstretchWeight:0,tracked:false,drift:'already left, on good terms'},
};
/** An outpost under this many residents has no politics (no Allegiance, no stage, not counted); at this many it behaves as a town. */
export const OUTPOST_POLITICS_RESIDENTS=6;

export const charterDef=(c:Charter):CharterDef=>CHARTER_DEFS[c];
/** Whether the hall carries Allegiance at all. A daughter city never does; an outpost only from 6 residents. */
export function isTracked(charter:Charter,residents:number):boolean{
 if(!CHARTER_DEFS[charter].tracked)return false;
 return charter!=='outpost'||residents>=OUTPOST_POLITICS_RESIDENTS;
}
/** The levy setting that actually applies: the chosen one, held to the charter's limit. */
export const effectiveLevy=(charter:Charter,levy:number):0|1|2|3=>Math.max(0,Math.min(CHARTER_DEFS[charter].maxLevy,Math.floor(levy||0))) as 0|1|2|3;
/** Flat Allegiance points of the charter. */
export const charterBonus=(charter:Charter):number=>CHARTER_DEFS[charter].bonus;
