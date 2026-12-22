import {mulberry32} from './rng';
import {harvestWildPlant,wildPlantsEnabled,applyForagePressure} from './ecology';
import {consumeFishStock} from './fishing';
import type {Game} from './sim';
import type {ResourceNode} from './types';
import {noteWildlifeLoss} from './population';

/** Living off the land, shared by exploration parties, single explorers and boat crews: one foraging attempt picks
 * berries first, then game, then fish. Plants and surveyed fish grounds are finite wild stocks (the same harvest and
 * fish-stock rules as ordinary gatherers and dock fishers); open water away from any surveyed ground gives a small,
 * seeded catch. Amounts are food units. */
export const WILD_FORAGE_RULES={forageRadius:30,huntRadius:36,shoreMeters:14,fishGroundMeters:30,gameMeat:10,fishBase:1.5,fishPerHand:.8} as const;
type At={x:number;z:number};
const dist=(a:At,b:At)=>Math.hypot(a.x-b.x,a.z-b.z);
export const isOpenWater=(g:Game,x:number,z:number)=>g.height(x,z)<g.waterAt(x,z)-.05;
/** On the water, or within shoreMeters of it. */
export function nearOpenWater(g:Game,at:At,meters:number=WILD_FORAGE_RULES.shoreMeters){
 if(isOpenWater(g,at.x,at.z))return true;
 for(let a=0;a<8;a++){const x=at.x+Math.cos(a/8*Math.PI*2)*meters,z=at.z+Math.sin(a/8*Math.PI*2)*meters;if(g.withinWorld(x,z,2)&&isOpenWater(g,x,z))return true;}
 return false;
}
/** Deterministic roll for one attempt (same seed, actor and time slot give the same answer). */
export function forageRoll(g:Game,salt:number,id:number,slot:number){return mulberry32((g.state.seed^salt)+id*7919+slot*2654435761>>>0)();}
/** Pick from the nearest standing wild plant within reach. */
export function gatherBerries(g:Game,at:At,room:number,hands:number,radius:number=WILD_FORAGE_RULES.forageRadius):{amount:number;node:ResourceNode}|null{
 if(room<=0)return null;
 let patch:ResourceNode|undefined,nearest=radius;
 for(const n of g.state.forage){const d=dist(n,at);if(n.amount>=1&&d<nearest){nearest=d;patch=n;}}
 if(!patch)return null;
 const taken=harvestWildPlant(g,patch,Math.min(room,2+hands));
 if(!wildPlantsEnabled(g)){patch.amount-=taken;applyForagePressure(patch,taken);if(patch.amount<=0)patch.regenT=240+(patch.pressure||0)*900;}
 return taken>0?{amount:taken,node:patch}:null;
}
/** Kill the nearest huntable animal (not birds or wolves); the carcass leaves the world. */
export function huntGame(g:Game,at:At,room:number,roll:number,armed:boolean,team?:number):number{
 if(room<=0||!armed||roll>=.7)return 0;
 const prey=g.state.wildlife.filter(c=>c.hp>0&&c.species!=='bird'&&c.species!=='wolf'&&dist(c,at)<WILD_FORAGE_RULES.huntRadius).sort((a,b)=>dist(a,at)-dist(b,at))[0];
 if(!prey)return 0;
 g.state.wildlife=g.state.wildlife.filter(c=>c.id!==prey.id);noteWildlifeLoss(g,prey.species,team);
 return Math.min(room,WILD_FORAGE_RULES.gameMeat);
}
/** Fish from the bank or from a boat: a surveyed fish ground in reach is charged first (finite stock, same rule as dock
 * fishing); otherwise open water gives a small seeded catch. Needs water at or near `at`. */
export function catchFish(g:Game,at:At,room:number,hands:number,roll:number):number{
 if(room<=0||roll>=.8||!nearOpenWater(g,at))return 0;
 const want=Math.min(room,WILD_FORAGE_RULES.fishBase+hands*WILD_FORAGE_RULES.fishPerHand);
 let ground:ResourceNode|undefined,nearest:number=WILD_FORAGE_RULES.fishGroundMeters;
 for(const n of g.state.fish){const d=dist(n,at);if(d<nearest){nearest=d;ground=n;}}
 // A depleted known ground cannot yield unlimited food through the open-water fallback.
 return ground?consumeFishStock(ground,want):want;
}
/** One attempt: berries, then game, then fish. */
export function forageAt(g:Game,at:At,room:number,o:{hands:number;armed:boolean;roll:number;team?:number}):{kind:'berries'|'game'|'fish';amount:number}|null{
 const b=gatherBerries(g,at,room,o.hands);if(b)return{kind:'berries',amount:b.amount};
 const meat=huntGame(g,at,room,o.roll,o.armed,o.team);if(meat>0)return{kind:'game',amount:meat};
 const fish=catchFish(g,at,room,o.hands,o.roll);if(fish>0)return{kind:'fish',amount:fish};
 return null;
}
/** Is there anything to forage, hunt or fish within reach? (Used to avoid standing still where nothing grows.) */
export function wildFoodNear(g:Game,at:At,armed:boolean){
 const R=WILD_FORAGE_RULES;
 return g.state.forage.some(n=>n.amount>=1&&dist(n,at)<R.forageRadius)||armed&&g.state.wildlife.some(c=>c.hp>0&&c.species!=='bird'&&c.species!=='wolf'&&dist(c,at)<R.huntRadius)||nearOpenWater(g,at);
}
