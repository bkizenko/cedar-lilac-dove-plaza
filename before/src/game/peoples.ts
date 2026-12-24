/** Choose your people (New game setup). A people is one approved civ preset seen from the player's side: its name, its look (skin, and with it the
 * era-true palette rules, which read the skin and what the society has earned), its sound inventory for given names and its language stock.
 * Every people is invented: none is labelled as, or modelled on, a real-world nation, region or ethnicity. What the player sees is the people's name,
 * how its folk look (skin, hair, eyes; from their look in scene/peopleLook.ts) and how they live. The default people's look has European-type features
 * (fair to light-olive skin, light or dark hair, light or dark eyes) as an appearance default only; every other look stays available and none is excluded.
 * Applies to the player's team only; rivals and civs keep their own. Pure data over existing systems: no new look, colour or word list is made here. */
import {CIVS,CIV_IDS,type CivId} from '../scene/civStyles';
import {APPROVED_CIVS} from '../scene/civSkin';
import {LOOKS,HAIR_COLOURS,EYE_COLOURS} from '../scene/peopleLook';

export type People={id:CivId;name:string;skinId:string;/** one line: how the folk look, then how they live (no real-world place or people named) */line:string;/** cultureNaming.ts inventory id for given names */naming:string;/** languages/phonology.ts STOCK_NAMES index (same order as the naming inventories) */stock:number};
/** Sound inventory id and way of life for each civ id. Naming ids are the seven cultureNaming inventories; the stock is that inventory's index. */
const TABLE:Record<CivId,{naming:string;way:string}>={
 skoldar:{naming:'upland',way:'longhouse builders and coast sailors'},brythen:{naming:'forest',way:'hillfort roundhouse herders'},aureline:{naming:'coast',way:'columned harbour-town traders'},rusvolt:{naming:'forest',way:'log-hall woodland farmers'},
 sandrill:{naming:'desert',way:'cliff-cut caravan people'},tigrane:{naming:'river',way:'brick-city river farmers'},
 nilemark:{naming:'river',way:'whitewashed mudbrick river farmers'},sahelan:{naming:'desert',way:'earthen-tower grassland traders'},
 hanrei:{naming:'river',way:'timber-frame valley people'},vedara:{naming:'coast',way:'courtyard monsoon farmers'},steppan:{naming:'steppe',way:'felt-tent horse herders'},mekhari:{naming:'island',way:'stilt-house river and sea folk'},
 quillan:{naming:'upland',way:'terrace builders of the high peaks'},kaaltun:{naming:'forest',way:'stepped-city jungle farmers'},
};
/** Display order: the default people's kind of look first (fairest bands), then by deepening skin band. A pure sort of existing looks; nothing is hidden. */
const bandMean=(id:CivId)=>LOOKS[id].skin.reduce((a,b)=>a+b,0)/3;
/** How a people's folk look, in plain words from their look: skin band, hair colours, eye colours. */
export function appearanceOf(id:CivId):string{
 const l=LOOKS[id],m=bandMean(id),skin=id===DEFAULT_PEOPLE?'white':m<=1.5?'fair-skinned':m<=2.5?'light-olive skinned':m<=3.5?'tawny-skinned':m<=5?'brown-skinned':'deep-brown skinned';
 const lightHair=[HAIR_COLOURS.blond,HAIR_COLOURS.sandy,HAIR_COLOURS.ginger,HAIR_COLOURS.auburn,HAIR_COLOURS.ash,HAIR_COLOURS.grey] as string[];
 const hasLight=l.hair.colors.some(c=>lightHair.includes(c)),hasDark=l.hair.colors.some(c=>!lightHair.includes(c)),hair=hasLight&&hasDark?'light or dark hair':hasLight?'light hair':'dark hair';
 const eyes=l.eyes&&l.eyes.some(c=>c!==EYE_COLOURS.darkBrown)?'light or dark eyes':'dark eyes';
 return `${skin}, ${hair}, ${eyes}`;
}
const STOCKS=['river','upland','coast','steppe','forest','desert','island'];
/** The default people for a plain New game: an approved people whose houses are turf, earth and wood, so the era-true start reads honestly, and whose look has European-type features. */
export const DEFAULT_PEOPLE:CivId='skoldar';
export const PEOPLES:People[]=CIV_IDS.filter(id=>(APPROVED_CIVS as string[]).includes(id)).map(id=>{
 const t=TABLE[id];return {id,name:CIVS[id].name,skinId:`civ:${id}`,line:`${appearanceOf(id)}; ${t.way}`,naming:t.naming,stock:STOCKS.indexOf(t.naming)};
}).sort((a,b)=>(a.id===DEFAULT_PEOPLE?-1:b.id===DEFAULT_PEOPLE?1:0)||bandMean(a.id as CivId)-bandMean(b.id as CivId)||CIV_IDS.indexOf(a.id)-CIV_IDS.indexOf(b.id));
/** The language stock and naming inventory of any civ, approved for the player to choose or not (rivals may wear any of them). */
export const civSpeech=(id:string):{naming:string;stock:number}|undefined=>{const t=(TABLE as Record<string,{naming:string}>)[id];return t?{naming:t.naming,stock:STOCKS.indexOf(t.naming)}:undefined;};
export const DEFAULT_PEOPLE_SKIN_ID=`civ:${DEFAULT_PEOPLE}`;
export const peopleBySkinId=(skinId:string|undefined):People|undefined=>PEOPLES.find(p=>p.skinId===skinId);
export const peopleById=(id:string):People|undefined=>PEOPLES.find(p=>p.id===id);
