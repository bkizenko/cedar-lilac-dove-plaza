// AUTO6 (BT9-7 follow-up, winter cold): nobody wore clothes in an Auto village. CLOTH1 added a tailor, one sewing batch at a time in autumn/winter only, and dressing of people standing at the stores.
// CLOTH2 (BT11b-2, seed 178642132): that sewed 6 garments by t3172 and 9 by t5161 for 17-40 people. 15-44 raw hides sat in the stores and 51 spoiled (the whole raw-hide stock rots as one lot 900 s
// after it first appears, so any hide not sewn promptly is lost), 11-16 of 28 were cold in the second winter and 38 of 40 in the fourth, and armed hands never had a garment at all. What limited it:
//  - sewing only ran while the calendar said autumn/winter and the larder held 300 s: by then the hides had spoiled; now it runs in every season and starts as soon as a pair of hides is in the stores;
//  - the actor had to be standing at the stores and the candidates were the 6 hands nearest the tailor, almost never at the stores: now every free hand at the stores is tried, and an idle hand is walked there;
//  - one tailor holds one batch: the village now asks for a second and third tailor in proportion to the bare headcount;
//  - a garment lasts 7200 s of work, so people were bare again before anyone noticed: sewing aims at everyone below 40% condition (60% in autumn and winter), spare stock included;
//  - only people at the stores were dressed: bare hands within reach (hunters, armed hands, miners) are now walked to the stores in the cold months and dressed there (real equipClothing, real stock).
// Team 0 only: rival societies have no garments, no tailor work and no equip command today, and giving them any would change their worlds. Shared-routes worlds with Auto work on only.
import type {Game} from './sim';
import type {Unit} from './types';
import {beginProduction,productionIssue,equipClothing,swapClothing} from './production';
import {clothingSeasonAt} from './clothingNeed';
import {ambientTemperature} from './survivalNeeds';
import {isDependent,reserveSeconds,calendar} from './settlement';
import {supplyDrops,supplyApproach,supplyReached} from './campAnchor';
import {WARM_KINDS,WEAR_BELOW,garmentCondition as condition,clothingBare as bare,clothedPeople as people,readyGarments,rawHideStock as rawHides,clothingAutoOn as on} from './clothingDemand';

export const AUTO_CLOTHING_RULES={reviewSeconds:5,hidesPerSet:2,/** a sewing batch holds one pair of hands for about two minutes: only while the larder is not in danger */minReserve:150,/** below this a batch is not started at all (a starving village feeds first) unless half the village is bare in the cold */hardReserve:60,minUnclothed:2,maxEquipPerReview:8,candidates:10,
 /** sewing aims higher than the wear line (clothingDemand.WEAR_BELOW) so a new one is ready before it is needed */sewBelow:.4,sewBelowCold:.6,
 /** one tailor per this many bare or worn-out people, up to maxTailors */peoplePerTailor:8,maxTailors:3,
 /** walking a bare hand to the stores: how far, how many per review, and how long before the same hand is sent again */fetchRange:260,maxFetchPerReview:3,fetchCooldown:90,
 /** garments kept in stock beyond the need, per head, so a worn-out coat is replaced at once and spare hides are not left to rot */stockShare:.25} as const;
const R=AUTO_CLOTHING_RULES;
const clocks=new WeakMap<Game['state'],{review:number;fetched:Map<number,number>}>();
/** Autumn and winter, or any day cold enough to count as a cold season. */
const coldSeason=(g:Game)=>calendar(g).phase>=2||clothingSeasonAt(ambientTemperature(g))==='cold';
const atStores=(g:Game,u:Unit)=>supplyDrops(g,0).some(d=>{const p=supplyApproach(g,u,d);return !!p&&supplyReached(g,u,d,p);});
/** How many residents still need a warm garment that no finished one in the stores covers. Pure read. */
export const unclothed=(g:Game)=>Math.max(0,people(g).filter(bare).length-readyGarments(g));
/** Garments to sew now: everyone bare or wearing out, plus a small standing stock, less what is already made or being sewn. Pure read. */
export function garmentsToSew(g:Game):number{
 const cut=coldSeason(g)?R.sewBelowCold:R.sewBelow,all=people(g),needy=all.filter(u=>condition(u)<cut).length;
 const sewing=(g.state.production?.projects||[]).filter(p=>p.team===0&&p.recipe==='sewHideClothes'&&!['complete','lost'].includes(p.phase)).length;
 return Math.max(0,needy+Math.ceil(all.length*R.stockShare)-readyGarments(g)-sewing);
}
const tailors=(g:Game)=>g.state.buildings.filter(b=>b.team===0&&b.type==='tailor'&&b.hp>0);
/** Auto growth asks for a tailor when at least two residents are bare and the stores hold hides for one set, and for more of them as the bare headcount grows. Pure read. */
export function autoClothingWanted(g:Game):boolean{
 if(!on(g)||unclothed(g)<R.minUnclothed||rawHides(g)<R.hidesPerSet)return false;
 const have=tailors(g);if(have.some(b=>!g.finished(b)))return false;
 return have.length<Math.min(R.maxTailors,Math.max(1,Math.ceil(unclothed(g)/R.peoplePerTailor)));
}
const busyTailors=(g:Game)=>new Set((g.state.production?.projects||[]).filter(p=>p.team===0&&p.recipe==='sewHideClothes'&&!['complete','lost'].includes(p.phase)).map(p=>p.workplace));
function sew(g:Game,c:{fetched:Map<number,number>}){
 let todo=garmentsToSew(g);if(todo<=0||rawHides(g)<R.hidesPerSet)return;
 const bareShare=unclothed(g)/Math.max(1,people(g).length),floor=bareShare>=.5&&coldSeason(g)?R.hardReserve:R.minReserve;if(reserveSeconds(g,0)<floor)return;
 const busy=busyTailors(g),free=tailors(g).filter(b=>g.finished(b)&&!busy.has(b.id));if(!free.length)return;
 const hands=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!isDependent(g,u)&&['idle','hold','gather'].includes(u.order)&&u.carry===0);
 const here=hands.filter(u=>atStores(g,u));
 for(const b of free){
  if(todo<=0||rawHides(g)<R.hidesPerSet)break;
  const pool=here.filter(u=>!u.productionProjectId).sort((a,b2)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(b2.x-b.x,b2.z-b.z)).slice(0,R.candidates);
  for(const u of pool)if(!productionIssue(g,'sewHideClothes',b.id,u.id)&&beginProduction(g,'sewHideClothes',b.id,u.id)){todo--;here.splice(here.indexOf(u),1);break;}
 }
 // nobody free at the stores: one idle hand walks there so the next review can start the batch
 if(todo>0&&!here.length&&rawHides(g)>=R.hidesPerSet&&free.length){
  const idle=hands.find(u=>u.order==='idle'&&!u.productionProjectId&&!u.garmentRepair&&(c.fetched.get(u.id)??-Infinity)<=g.state.time);
  if(idle)walkToStores(g,idle,c);
 }
}
function walkToStores(g:Game,u:Unit,c:{fetched:Map<number,number>}):boolean{
 const d=supplyDrops(g,0).map(d=>({d,p:supplyApproach(g,u,d)})).filter(x=>!!x.p).sort((a,b)=>Math.hypot(a.p!.x-u.x,a.p!.z-u.z)-Math.hypot(b.p!.x-u.x,b.p!.z-u.z))[0];
 if(!d)return false;const dist=Math.hypot(d.p!.x-u.x,d.p!.z-u.z);if(dist>R.fetchRange)return false;
 g.interruptMission(u);u.order='move';u.tx=d.p!.x;u.tz=d.p!.z;u.target=null;u.node=null;u.workReason='Walking to the stores for clothing';g.invalidateRoute(u);c.fetched.set(u.id,g.state.time+R.fetchCooldown);return true;
}
/** A hand a dressing walk may pull off its work: empty-handed, no paid batch, no journey, nothing urgent. */
const fetchable=(u:Unit)=>u.carry===0&&!Object.keys(u.itemCargo||{}).length&&!u.productionProjectId&&!u.garmentRepair&&!u.emergency&&!u.expedition&&!u.visit&&!u.trade&&!u.escortId&&!u.envoy&&!u.recalled&&!u.foundingJourney&&!u.tributeJourney&&!u.buildOrder&&u.drill==null&&!['attack','attackmove','move','return'].includes(u.order)&&!u.resting;
function dress(g:Game,c:{fetched:Map<number,number>}){
 const kind=WARM_KINDS.find(k=>(g.tribe(0).items?.[k]||0)>0);if(!kind)return;
 let n=0,sent=0;const cold=coldSeason(g),ready=readyGarments(g);
 const need=people(g).filter(bare).sort((a,b)=>(b.coldSeconds||0)-(a.coldSeconds||0)||condition(a)-condition(b));
 for(const u of need){
  if(u.garmentRepair)continue;
  const k=WARM_KINDS.find(k=>(g.tribe(0).items?.[k]||0)>0);if(!k)break;
  if(atStores(g,u)){if(n<R.maxEquipPerReview&&equipClothing(g,u.id,k))n++;continue;}
  if(cold&&sent<R.maxFetchPerReview&&n+sent<ready&&!isDependent(g,u)&&(c.fetched.get(u.id)??-Infinity)<=g.state.time&&fetchable(u)&&walkToStores(g,u,c))sent++;
 }
 // a worn coat with a serviceable spare is swapped, not sewn again
 for(const u of people(g))if(u.spareGarment&&u.spareGarment.condition>.3&&condition(u)<=WEAR_BELOW&&atStores(g,u))swapClothing(g,u.id);
}
/** Once per second from the main step; reviews every few seconds. Team 0, Auto work on, shared-routes worlds only. */
export function tickAutoClothing(g:Game){
 if(!on(g)||g.state.ended)return false;
 let c=clocks.get(g.state);if(!c){c={review:-Infinity,fetched:new Map()};clocks.set(g.state,c);}
 if(g.state.time<c.review)return false;c.review=g.state.time+R.reviewSeconds;
 dress(g,c);sew(g,c);
 return true;
}
