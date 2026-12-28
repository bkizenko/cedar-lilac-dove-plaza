/** What can be carried off depends on where one breaks in: food from a granary, metal from a forge, coin and fine things from a market or a temple, a little of everything from a hall. And on how much that people really has. One table for raiders by day and thieves by night, the same for every people. */
import type {Game} from './sim';
import type {Building,ResKind} from './types';
import type {ItemKind} from './production';
import {PARCEL_ITEMS} from './stolenCargo';
type Place={kinds:readonly ResKind[];/** share of all they have that lies in one such place for one pair of arms */share:number;fine?:true};
const ALL:readonly ResKind[]=['food','iron','copper','wood','stone'],FOOD:readonly ResKind[]=['food'],METAL:readonly ResKind[]=['iron','copper'];
export const LOOT_PLACES:Partial<Record<Building['type'],Place>>={
 warehouse:{kinds:ALL,share:.25},raisedGranary:{kinds:FOOD,share:.35},titheBarn:{kinds:FOOD,share:.35},coldStore:{kinds:FOOD,share:.35},smokehouse:{kinds:FOOD,share:.2},dock:{kinds:FOOD,share:.1},inn:{kinds:FOOD,share:.06},
 forge:{kinds:METAL,share:.3},smithy:{kinds:METAL,share:.3},armoury:{kinds:METAL,share:.3},workshop:{kinds:['copper','iron','wood'],share:.12},lumber:{kinds:['wood'],share:.25},quarry:{kinds:['stone'],share:.25},
 townhall:{kinds:ALL,share:.15,fine:true},market:{kinds:FOOD,share:.1,fine:true},temple:{kinds:[],share:0,fine:true},monastery:{kinds:FOOD,share:.05,fine:true},mint:{kinds:[],share:0,fine:true},countingHouse:{kinds:[],share:0,fine:true},silverYard:{kinds:[],share:0,fine:true},guildHall:{kinds:[],share:0,fine:true},weavingHall:{kinds:[],share:0,fine:true},dyeHouse:{kinds:[],share:0,fine:true}};
const DEAR=['gold','silver','coins','purpleCloth','blueCloth','bronze','ironMetal','copperMetal','saltLoaf'],rank=(k:string)=>{const i=DEAR.indexOf(k);return i<0?99:i;};
const WORTH:Record<ResKind,number>={food:2,iron:4,copper:3,wood:1,stone:1} as Record<ResKind,number>;
export type PlaceLoad={kind:ResKind;amount:number;fine?:undefined;worth:number}|{kind:ItemKind;amount:number;fine:true;worth:number};
/** The best one pair of arms can take there. `hungry` people take food where there is any. */
export function loadAt(g:Game,b:Building,carry:number,hungry:boolean,least=1):PlaceLoad|null{
 const p=LOOT_PLACES[b.type];if(!p)return null;const t=g.tribe(b.team),items=(t.items??{}) as Partial<Record<ItemKind,number>>,out:PlaceLoad[]=[];
 // of the plain goods, whatever they are richest in; the hungry look for food first
 const k=[...p.kinds].filter(k=>(t[k]??0)>=8).sort((a,c)=>(hungry?+(c==='food')-+(a==='food'):0)||(t[c]??0)*WORTH[c]-(t[a]??0)*WORTH[a])[0];
 if(k){const n=Math.floor(Math.min(carry,(t[k]??0)*p.share));if(n>=least)out.push({kind:k,amount:n,worth:n*WORTH[k]*(k==='food'&&hungry?4:1)});}
 if(p.fine){const k=PARCEL_ITEMS.filter(k=>(items[k]??0)>=1).sort((a,c)=>rank(a)-rank(c)||(items[c]??0)-(items[a]??0))[0];if(k){const n=Math.min(8,Math.floor(items[k]!));out.push({kind:k,amount:n,fine:true,worth:n*(rank(k)<99?14:6)});}}
 return out.sort((a,c)=>c.worth-a.worth)[0]??null;
}
