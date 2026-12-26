/** Which use of the next pair of hands leaves a people best off through the winter? One answer for every people.
 *
 *  Auto used to wait for a fixed store of food before it dug a stone, raised a home or sewed a coat. Where food is dear that store never came, so nothing was ever
 *  begun and the village stayed in the state that kept it hungry. Now two questions are asked instead:
 *  1. CAN they be spared? The larder is watched: what comes in against what is eaten. A pair of hands may go if the stores still hold out until it is back
 *     (`spares`). A small store that holds steady can spare people; a large one that is running out cannot for long.
 *  2. WHAT is it worth? A store that stops rot, a kitchen for a raw heap, a bed or a coat before the frost are each set against the work they take (`worthOf`), in the same
 *     measure: hours of a food gatherer's work. The best return goes first.
 *  What does not pay back within the year waits until the season is safe (`settled`). Reads only; the watch on the larder is not saved. */
import type {Game} from './sim';
import type {BldType} from './types';
import {reserveSeconds,foodDemand,calendar,isDependent} from './settlement';
import {penGain} from './herds/auto';
import {yearSecondsOf,seasonSecondsOf,yearScaleOf,DEFAULT_YEAR_SECONDS} from './calendarPacing';
import {foodSpoilage,foodInventory,cooksFirst} from './pantry';
import {clothedPeople,clothingBare,readyGarments} from './clothingDemand';
import {exposureHarm} from './difficulty';
import {productionSlots} from './production';
import {hearthBacklog} from './cerealProcessing';
import {buildingCost} from './construction';
import {BUILDINGS} from './constants';
import {sharedAuto} from './autoScope';
import {breadHands,roomForMore} from './mind/outlook';
export const WORTH={/** seconds between looks at the larder */look:5,/** the span the coming and going of food is judged over, in seasons */span:.5,/** food that must be left when the hands are back, seconds */floor:25,
 /** one gatherer feeds this many at the least and at the most */feedsLeast:.6,feedsMost:4,/** how long lent hands count before the larder itself shows them */lent:40,/** a cook's time for four meals: water, fuel, the pot, carrying */mealWork:45,/** work of getting a log, a stone, seconds */log:3,rock:6} as const;
export type Larder={/** seconds of ready food */reserve:number;/** what the store gains each second, in seconds of food: -1 when nothing comes in, 0 when it holds steady */trend:number;/** grown hands at food now */foodHands:number;hands:number;/** mouths one of them feeds */feeds:number;starving:number;until:number;phase:number;/** seconds of food in the house that only wants cooking */raw:number;/** hands the fires need to feed everybody */cooks:number};
type Watch={looks:{t:number;n:number}[];at:number;now:Larder;lent:{t:number;hands:number}[]};
const watches=new WeakMap<object,Map<number,Watch>>();
export function larderOf(g:Game,team:number):Larder{
 const s=g.state,now=s.time;let m=watches.get(s);if(!m)watches.set(s,m=new Map());let w=m.get(team);
 if(w&&now>=w.at&&now-w.at<WORTH.look)return w.now;
 if(!w||now<w.at)m.set(team,w={looks:[],at:now,now:null as unknown as Larder,lent:[]});
 const demand=Math.max(.055,foodDemand(g,team)),reserve=reserveSeconds(g,team),ready=reserve*demand,span=Math.max(45,seasonSecondsOf(s)*WORTH.span);
 w.looks.push({t:now,n:ready});while(w.looks.length>2&&w.looks[0].t<now-span)w.looks.shift();
 const first=w.looks[0],dt=now-first.t,trend=dt>=WORTH.look*2?Math.max(-1,(ready-first.n)/dt/demand):-.35; // before anything has been seen: a cautious guess
 let hands=0,foodHands=0,people=0,starving=0;
 for(const u of s.units){if(u.team!==team||u.hp<=0||u.prisoner||u.type==='leader')continue;people++;if((u.hunger??0)>=60)starving++;if(u.type!=='worker'||u.militia||isDependent(g,u))continue;hands++;
  if(u.job==='food'||u.foodRole||u.searchJob==='food'||u.searchJob==='hunt')foodHands++;}
 const Y=yearSecondsOf(s),phase=calendar(g).phase,feeds=Math.max(WORTH.feedsLeast,Math.min(WORTH.feedsMost,(1+trend)*people/Math.max(1,foodHands)));
 const t=g.tribe(team),lots=foodInventory(t),it=t.items??{},kitchens=s.buildings.reduce((n,b)=>n+(b.team===team&&b.hp>0&&(b.type==='hearth'||b.type==='oven')&&g.finished(b)?productionSlots(b):0),0);
 const raw=(!cooksFirst(g,team)||!kitchens?0:lots.fish+lots.grain+(it.rawMeat??0)+(it.flour??0)+(it.roughGrain??0)*.5+(it.grainSheaves??0)*.5)/demand,cooks=Math.min(Math.ceil(hands*.4),kitchens,Math.ceil(demand*WORTH.mealWork/4));
 w.at=now;w.lent=w.lent.filter(l=>now-l.t<WORTH.lent);
 return w.now={reserve,trend,foodHands,hands,feeds:feeds/Math.max(1,people),starving:starving/Math.max(1,people),phase,raw,cooks,until:phase<2?Math.max(0,Y/2-now%Y):Y-now%Y};
}
/** May this many hands leave food work for this long? */
export function spares(g:Game,team:number,hands=1,seconds=60):boolean{
 const L=larderOf(g,team),lent=watches.get(g.state)!.get(team)!.lent.reduce((n,l)=>n+l.hands,0);
 // The house is full of raw food: more gatherers would not bring one meal sooner. Only the cooks are needed; everybody else is free.
 if(cookingOnly(g,team))return hands+lent<=Math.max(1,L.hands-L.cooks);
 if(L.starving>=.2)return false;
 return L.reserve+seconds*(Math.min(.5,L.trend)-(hands+lent)*L.feeds)>=WORTH.floor;
}
/** Has bread all the hands it needs? With a year's food in the house and no hunger to be seen, another hunter or fisher is worth less than a log or a stone. The people keep as many at food
 *  as the look ahead asks for (mind/ahead.ts) and everybody else is free: thousands of meals used to rot in store while half the village still went out for more. */
export function breadSeenTo(g:Game,team:number):boolean{
 const share=breadHands(g,team);if(share===undefined||!roomForMore(g,team))return false;const L=larderOf(g,team);
 return L.starving<=0&&L.reserve>=seasonSafeSeconds(g)&&L.foodHands>=Math.ceil(share*L.hands);
}
const seasonSafeSeconds=(g:Game)=>Math.max(450,seasonSecondsOf(g.state)*.75);
/** Food enough for a season lies in the house and only waits for a fire. */
export const cookingOnly=(g:Game,team:number)=>{const L=larderOf(g,team);return L.raw>=seasonSecondsOf(g.state)&&L.cooks>0;};
/** Hands just sent off: the larder will not show their absence for a while, so the next question counts them. */
export function lend(g:Game,team:number,hands=1){larderOf(g,team);watches.get(g.state)!.get(team)!.lent.push({t:g.state.time,hands});}
/** Is the season safe, so that work which pays back later may begin? The old fixed store still counts as safe; so does a smaller one that will last until the crop is ripe or the winter is over. */
export function settled(g:Game,team:number,store=450):boolean{
 const L=larderOf(g,team);if(L.reserve>=store)return true;if(L.starving>=.2)return false;if(cookingOnly(g,team))return true;if(L.starving>0)return false;
 return L.phase<2?L.reserve+Math.min(.2,L.trend)*L.until>=60&&L.reserve>=60:L.reserve>=L.until*.5&&L.reserve>=60;
}
/** What a building would save over a year for each hour of work it costs, both in a gatherer's hours. Above 1 it pays for itself within the year. */
export function worthOf(g:Game,team:number,type:BldType):number{
 const L=larderOf(g,team),t=g.tribe(team),Y=yearSecondsOf(g.state),demand=Math.max(.055,foodDemand(g,team)),perHand=Math.max(1e-6,L.feeds*demand),hours=(food:number)=>food/perHand;
 const c=buildingCost(type,g,team),work=(c.wood||0)*WORTH.log+(c.stone||0)*WORTH.rock+30,lots=foodInventory(t),rot=foodSpoilage(g,team);let gain=0;
 const cold=L.phase>=1?1:.5,harm=exposureHarm(g,team),has=(k:BldType)=>g.state.buildings.some(b=>b.team===team&&b.type===k&&b.hp>0&&g.finished(b));
 switch(type){
  case 'warehouse':gain=hours(Math.min(t.food,rot*Y))*(has('warehouse')?.4:.7);break;
  case 'smokehouse':gain=hours(Math.min(1,(lots.fish+(t.items?.rawMeat??0))/60)*rot*Y*.4+(lots.fish*.5));break;
  case 'hearth':gain=has('hearth')?hours(hearthBacklog(g,team)*.8):L.hands*Y*.5;break;
  case 'grindingStone':case 'watermill':case 'windmill':case 'oven':gain=hours((lots.grain+(t.items?.flour??0))*.5);break;
  // somebody without a bed rests badly, freezes in winter and raises no children
  case 'hut':case 'house':{const short=g.popNow(team)-g.popCap(team);gain=Math.max(0,short)*Y*.12*harm*cold+(short>-2?(BUILDINGS[type].pop||5)*Y*.06:0);break;}
  case 'tailor':gain=Math.max(0,clothedPeople(g,team).filter(clothingBare).length-readyGarments(g,team))*Y*.08*harm*cold;break;
  // what the animals bring in a year, less the keeper who stays with them
  case 'pen':gain=Math.max(0,hours(penGain(g,team)*Y/DEFAULT_YEAR_SECONDS)-Y*.6);break;
  default:gain=L.hands*Y*.01;
 }
 return gain/Math.max(1,work);
}
/** Put what is wanted in the order of its return. Only while the season is not yet safe: with plenty in store the planner's own order stands. */
export function byReturn(g:Game,team:number,wants:readonly BldType[]):BldType[]{
 return settled(g,team)?[...wants]:wants.map((w,i)=>({w,i,v:worthOf(g,team,w)})).sort((a,b)=>b.v-a.v||a.i-b.i).map(x=>x.w);
}
/** What a village in want is putting its logs and stone by for: the building with the best return, while the stores cannot yet pay for it. Lesser things wait, and cutters and
 *  miners know how much is needed. Kept for two reviews, so a changed mind frees the stock again. */
const aims=new WeakMap<object,Map<number,{type:BldType;wood:number;stone:number;until:number}>>();
export const savingFor=(g:Game,team:number)=>{const a=aims.get(g.state)?.get(team);return a&&a.until>g.state.time&&a.until<=g.state.time+60?a:null;};
export function saveFor(g:Game,team:number,type:BldType|null,slack=0){
 let m=aims.get(g.state);if(!m)aims.set(g.state,m=new Map());if(!type){m.delete(team);return;}
 const c=buildingCost(type,g,team);m.set(team,{type,wood:(c.wood||0)+slack,stone:c.stone||0,until:g.state.time+45});
}
/** The same, for goods named outright: what the first work of the plan still lacks (mind/ahead.ts). */
export function putBy(g:Game,team:number,type:BldType,wood:number,stone:number){let m=aims.get(g.state);if(!m)aims.set(g.state,m=new Map());m.set(team,{type,wood,stone,until:g.state.time+45});}
/** The two questions as every planner asks them. In older worlds only the fixed store counts, as before. */
/** So many seconds of meals in a year of the usual length; in a shorter year the next harvest is nearer and less is enough. */
export const mealsFor=(g:Game,store:number)=>Math.max(90,store*Math.min(1,yearScaleOf(g.state)));
export const mayLeave=(g:Game,team:number,store:number,hands=1,seconds=60)=>reserveSeconds(g,team)>=store||sharedAuto(g,team)&&spares(g,team,hands,seconds);
export const seasonSafe=(g:Game,team:number,store:number)=>reserveSeconds(g,team)>=store||sharedAuto(g,team)&&settled(g,team,store);
