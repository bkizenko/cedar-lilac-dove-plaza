/** Choose your people (New game setup). A people is one approved civ preset seen from the player's side: its name, its look (skin, and with it the
 * era-true palette rules, which read the skin and what the society has earned), its sound inventory for given names and its language stock.
 * Applies to the player's team only; rivals and civs keep their own. Pure data over existing systems: no new look, colour or word list is made here.
 * Nothing is excluded: every approved civ is a people, grouped by where its inspiration lies, European-origin peoples first. */
import {CIVS,CIV_IDS,type CivId} from '../scene/civStyles';
import {APPROVED_CIVS} from '../scene/civSkin';

export type PeopleOrigin='Europe'|'Mediterranean and Near East'|'Africa'|'Asia'|'The Americas';
export type People={id:CivId;name:string;skinId:string;origin:PeopleOrigin;/** one line: how the people live */line:string;/** cultureNaming.ts inventory id for given names */naming:string;/** languages/phonology.ts STOCK_NAMES index (same order as the naming inventories) */stock:number};
/** Origin and sound for each civ id. Naming ids are the seven cultureNaming inventories; the stock is that inventory's index. */
const TABLE:Record<CivId,{origin:PeopleOrigin;naming:string}>={
 brythen:{origin:'Europe',naming:'forest'},aureline:{origin:'Europe',naming:'coast'},skoldar:{origin:'Europe',naming:'upland'},rusvolt:{origin:'Europe',naming:'forest'},
 sandrill:{origin:'Mediterranean and Near East',naming:'desert'},tigrane:{origin:'Mediterranean and Near East',naming:'river'},
 nilemark:{origin:'Africa',naming:'river'},sahelan:{origin:'Africa',naming:'desert'},
 hanrei:{origin:'Asia',naming:'river'},vedara:{origin:'Asia',naming:'coast'},steppan:{origin:'Asia',naming:'steppe'},mekhari:{origin:'Asia',naming:'island'},
 quillan:{origin:'The Americas',naming:'upland'},kaaltun:{origin:'The Americas',naming:'forest'},
};
const ORIGIN_ORDER:PeopleOrigin[]=['Europe','Mediterranean and Near East','Africa','Asia','The Americas'];
const STOCKS=['river','upland','coast','steppe','forest','desert','island'];
/** The default people for a plain New game: a European-origin approved people whose houses are turf, earth and wood, so the era-true start reads honestly. */
export const DEFAULT_PEOPLE:CivId='skoldar';
export const PEOPLES:People[]=CIV_IDS.filter(id=>(APPROVED_CIVS as string[]).includes(id)).map(id=>{
 const t=TABLE[id];return {id,name:CIVS[id].name,skinId:`civ:${id}`,origin:t.origin,line:CIVS[id].inspiration,naming:t.naming,stock:STOCKS.indexOf(t.naming)};
}).sort((a,b)=>ORIGIN_ORDER.indexOf(a.origin)-ORIGIN_ORDER.indexOf(b.origin));
/** The language stock and naming inventory of any civ, approved for the player to choose or not (rivals may wear any of them). */
export const civSpeech=(id:string):{naming:string;stock:number}|undefined=>{const t=(TABLE as Record<string,{origin:PeopleOrigin;naming:string}>)[id];return t?{naming:t.naming,stock:STOCKS.indexOf(t.naming)}:undefined;};
export const DEFAULT_PEOPLE_SKIN_ID=`civ:${DEFAULT_PEOPLE}`;
export const peopleBySkinId=(skinId:string|undefined):People|undefined=>PEOPLES.find(p=>p.skinId===skinId);
export const peopleById=(id:string):People|undefined=>PEOPLES.find(p=>p.id===id);
