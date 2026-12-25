/** What salt is good for, one set of rules for every people. Salt only ever helps: a people without it lives as before.
 *  Fish, meat and cheese: recipes in salt.ts. Here: hides that wait for the tanner, herds with a lick, salted bread and porridge,
 *  packs of kept food for the road, how much salt a people wants, and how many hands may go for it. Sources: docs/DESIGN-SALT.md.
 *  Imports that touch the rest of the game are read inside functions only, so the recipe files can load first. */
import {auraOver} from '../commanders';
import type {Game} from '../sim';
import type {FoodKind,GameState,Tribe,Unit} from '../types';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {FOOD_KINDS,KEEPING_FOOD} from '../foodKinds';
import {foodInventory,receiveFood,takeFoodLot} from '../pantry';
import {recordSimulationEvent} from '../simulationEvents';
import {seasonSecondsOf} from '../calendarPacing';
import {foodPlenty} from '../storePlanning';
import {FOOD_PER_PERSON_SECOND,isDependent,reserveSeconds} from '../settlement';
import {predisposition} from '../people';
import {rivalHerdHead,rivalHerdOf} from '../rivalHerding';

export const SALT_USE={/** seconds between looks */every:5,
 /** units one salt covers: fish and meat in a barrel, hides, animals for a season, plant eaters for a season */fishPerSalt:12,hidesPerSalt:4,headPerSalt:6,eatersPerSalt:10,
 /** a batch kept back for curing before any goes to the herd or the table */keep:4,/** most a people wants in hand for itself */most:24,
 /** milk and young of a herd with a lick; pleasure of salted bread, porridge and roots */herd:1.15,table:1.15,
 /** kept food is light: a pack holds this much more of it */pack:1.25,/** food in a fighter's pack, and where it is packed: between these distances from an own hall */ration:12,packFrom:15,packTo:90,homeReserve:90,
 /** food in store (seconds) below which nobody goes for salt; grown hands to one salt worker in plenty */fed:480,adultsPerHand:10} as const;
const R=SALT_USE,PLANTS:readonly FoodKind[]=['grain','bread','porridge','pulses','tubers'];
export type SaltUse={/** the herd has its lick until */herd?:number;/** the table is salted until */table?:number};
export type FieldRation={kind:FoodKind;units:number};

/* ---------------- stock ---------------- */
/** Loaves, and crude salt scraped from a pan or a lick, are the same salt. */
export const wildSalt=(g:Game,team:number)=>g.state.wildCraft?.stock[String(team)]?.salt??0;
export const saltHeld=(g:Game,team:number)=>(g.tribe(team)?.items?.saltLoaf??0)+wildSalt(g,team);
/** Pay whole salt, the crude first. All or nothing. */
export function spendSalt(g:Game,team:number,n:number):boolean{
 if(!(n>0)||saltHeld(g,team)<n)return false;
 const w=g.state.wildCraft,crude=Math.min(n,Math.floor(wildSalt(g,team)));
 if(crude>0){w!.stock[String(team)].salt!-=crude;w!.metrics.consumed.salt=(w!.metrics.consumed.salt??0)+crude;}
 if(n>crude){const items=g.tribe(team).items!;if((items.saltLoaf??0)<n-crude){if(crude>0){w!.stock[String(team)].salt!+=crude;w!.metrics.consumed.salt!-=crude;}return false;}items.saltLoaf=(items.saltLoaf??0)-(n-crude);}
 return true;
}

/* ---------------- what a people needs it for ---------------- */
export const herdHead=(g:Game,team:number)=>(g.state.livestock??[]).reduce((n,a)=>n+(a.team===team&&a.hp>0?1:0),0)+rivalHerdHead(rivalHerdOf(g,team));
/** Meat and fish bring their own salt; bread, porridge and roots do not. Share of the larder that is such plant food. */
export function plantShare(t:Tribe){const lots=foodInventory(t);let plants=0,all=0;for(const k of FOOD_KINDS){all+=lots[k];if(PLANTS.includes(k))plants+=lots[k];}return all>0?plants/all:0;}
export function saltNeeds(g:Game,team:number){
 const t=g.tribe(team);if(!t?.alive)return{fish:0,hides:0,herd:0,table:0,total:0};
 const lots=foodInventory(t),pop=g.state.units.reduce((n,u)=>n+(u.team===team&&u.hp>0&&!u.prisoner?1:0),0);
 const fish=Math.floor((lots.fish+(t.items?.rawMeat??0))/R.fishPerSalt+lots.milk/8),hides=Math.floor(((t.items?.rawHide??0)+(t.items?.cleanHide??0))/R.hidesPerSalt);
 const herd=Math.ceil(herdHead(g,team)/R.headPerSalt),table=Math.ceil(pop/R.eatersPerSalt*plantShare(t));
 return{fish,hides,herd,table,total:Math.min(R.most,fish+hides+herd+table)};
}
/** Salt a people would keep for its own use. More fish, more beasts, more grain eaters: more salt wanted. */
export const saltNeed=(g:Game,team:number)=>saltNeeds(g,team).total;
/** A year's food and a good reserve in store (the game's own measure of plenty): then more hands go for salt, and some of it is for sale. */
export const saltPlenty=(g:Game,team:number)=>(g.tribe(team)?.food??0)>=foodPlenty(g,team);
export const saltWanted=(g:Game,team:number)=>saltPlenty(g,team)?R.most+saltNeed(g,team):saltNeed(g,team);
/** Hands that may fetch or use salt now: none while food is short, one while it is enough, more in lasting plenty. */
export function saltHands(g:Game,team:number):number{
 if(reserveSeconds(g,team)<R.fed)return 0;if(!saltPlenty(g,team))return 1;
 return Math.max(1,Math.floor(g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)).length/R.adultsPerHand));
}

/* ---------------- hides ---------------- */
/** Asked at the moment a pile of hides would rot: rubbed with salt it keeps as long again. */
export const saltHides=(g:Game,team:number,hides:number)=>hides>0&&spendSalt(g,team,Math.ceil(hides/R.hidesPerSalt));

/* ---------------- herd and table ---------------- */
export const herdSalted=(g:Game,team:number)=>(g.tribe(team)?.saltUse?.herd??0)>g.state.time?R.herd:1;
export const tableSalted=(t:Tribe,now:number,kind:FoodKind)=>(t.saltUse?.table??0)>now&&PLANTS.includes(kind)?R.table:1;
function layOut(g:Game,t:Tribe){
 const now=g.state.time,use=t.saltUse,season=seasonSecondsOf(g.state);
 if(use){for(const k of ['herd','table'] as const)if((use[k]??Infinity)<=now)delete use[k];if(use.herd===undefined&&use.table===undefined)delete t.saltUse;}
 if(saltHeld(g,t.id)<=R.keep||t.saltUse?.herd!==undefined&&t.saltUse.table!==undefined)return;
 const need=saltNeeds(g,t.id);
 for(const k of ['herd','table'] as const)if(need[k]>0&&t.saltUse?.[k]===undefined&&saltHeld(g,t.id)>=need[k]+R.keep&&spendSalt(g,t.id,need[k]))(t.saltUse??={})[k]=now+season;
}

/* ---------------- food for the road ---------------- */
export const keepingFood=(t:Tribe)=>{const lots=foodInventory(t);return KEEPING_FOOD.reduce((n,k)=>n+lots[k],0);};
/** Take exactly this much salted, dried or smoked food for a pack, or nothing. */
export function takeKeepingFood(g:Game,team:number,units:number):boolean{
 const t=g.tribe(team);if(!(units>0)||keepingFood(t)<units)return false;const lots=foodInventory(t);let need=units;
 for(const k of KEEPING_FOOD){const n=Math.min(lots[k],need);if(n>0&&takeFoodLot(g,team,k,n))need-=n;if(need<=1e-9)break;}
 return true;
}
export const fieldFed=(u:Unit)=>(u.ration?.units??0)>0;
const fighter=(u:Unit)=>u.hp>0&&(u.type!=='worker'||!!u.militia)&&!u.huntOnly&&!u.prisoner&&!u.expedition&&!u.boat&&!u.scoutProvisions&&!u.coastalVoyageId&&!u.seaExplorationId&&u.campMoveId===undefined&&!u.foundingJourney;
/** Fighters marching far pack kept food as they leave, eat from the pack instead of the larder at home, and bring back what is left. */
function rations(g:Game,dt:number){
 const halls=new Map<number,{x:number;z:number}[]>();
 const near=(team:number,x:number,z:number)=>{let h=halls.get(team);if(!h)halls.set(team,h=[g.campOf(team),...g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0)]);return h.reduce((d,b)=>Math.min(d,Math.hypot(b.x-x,b.z-z)),Infinity);};
 for(const u of g.state.units){
  const r=u.ration;
  if(r){
   if(u.hp<=0||u.prisoner){delete u.ration;continue;}
   const ate=Math.min(r.units,dt*FOOD_PER_PERSON_SECOND*predisposition(u).appetite*(1-(auraOver(g,u)?.supply??0)))/* foragers find some of it on the way */;r.units-=ate;recordSimulationEvent(g,'food_consumed',u.team,'food',ate);u.fatigue=Math.max(0,(u.fatigue??0)-dt/480);
   if(r.units<=1e-6)delete u.ration;
   else if(near(u.team,u.x,u.z)<R.packFrom&&near(u.team,u.tx,u.tz)<R.packFrom){receiveFood(g,u.team,r.units,r.kind);delete u.ration;}
   continue;
  }
  if(u.team===3||!fighter(u)||!['move','attack','attackmove'].includes(u.order))continue;
  const at=near(u.team,u.x,u.z);if(at<R.packFrom||at>R.packTo||near(u.team,u.tx,u.tz)<=R.packTo)continue;
  const t=g.tribe(u.team);if(!t?.alive||reserveSeconds(g,u.team)<R.homeReserve)continue;
  const lots=foodInventory(t),kind=KEEPING_FOOD.reduce((a,k)=>lots[k]>lots[a]?k:a,KEEPING_FOOD[0]),units=Math.min(R.ration,Math.floor(lots[kind]));
  if(units>=2&&takeFoodLot(g,u.team,kind,units))u.ration={kind,units};
 }
}

/* ---------------- clock and saves ---------------- */
const clocks=new WeakMap<GameState,number>();
registerTickHook('salt:uses',g=>{
 const s=g.state,last=clocks.get(s);if(last===undefined){clocks.set(s,s.time);return;}if(s.time-last<R.every)return;clocks.set(s,s.time);
 for(const t of s.tribes)if(t.alive&&t.id!==3)layOut(g,t);
 rations(g,s.time-last);
});
registerStateSanitizer('salt:uses',s=>{
 const far=(s.time||0)+20000,num=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
 for(const t of s.tribes??[]){const v=t.saltUse as Record<string,unknown>|undefined;if(v===undefined)continue;const out:SaltUse={};
  if(v&&typeof v==='object')for(const k of ['herd','table'] as const)if(num(v[k])&&(v[k] as number)>0)out[k]=Math.min(v[k] as number,far);
  if(Object.keys(out).length)t.saltUse=out;else delete t.saltUse;}
 for(const u of s.units??[]){const v=u.ration as {kind?:unknown;units?:unknown}|undefined;if(v===undefined)continue;
  if(!v||typeof v!=='object'||!KEEPING_FOOD.includes(v.kind as FoodKind)||!num(v.units)||v.units<=0)delete u.ration;else u.ration={kind:v.kind as FoodKind,units:Math.min(v.units,R.ration)};}
});
