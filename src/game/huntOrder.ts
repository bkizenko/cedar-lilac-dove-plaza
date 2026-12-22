/** The Hunt action on a selected wild animal, and the Clear actions on a selection. Pure rules over a Game; the HUD and the engine command both call these.
 *
 * Hunt picks who goes: the people already selected, or else the nearest idle capable people (armed first, hunting practice counts for distance), two for
 * ordinary game and three for dangerous game. A dangerous animal (megafauna worlds) is judged by the same courage rule the hunt itself applies on arrival
 * (megafauna.courageOf), so the panel says why before an order is wasted and suggests a party of three armed hunters.
 * Nothing here changes how a society decides to hunt: the order goes through Game.issueGather exactly like a click or right-click.
 * Every society's own planners already hunt through the same gather path and the same courage gate (hunting.ts), so this adds no player-only rule. */
import type {Game} from './sim';
import type {Critter,Unit} from './types';
import {huntable,huntingWeapon} from './hunting';
import {faunaSpec} from './fauna';
import {courageOf,MEGAFAUNA_RULES} from './megafauna';
import {isDependent} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {entryMastery} from './skills';
import {unitRecord} from './skillRuntime';
import {acceptWorkerCommand} from './commandGateway';

export const HUNT_ORDER_RULES={ordinaryParty:2,dangerousParty:3,/** metres of walking that one point of hunting mastery is worth */masteryMetres:60} as const;
export type HuntOffer=
 |{ok:true;hunters:Unit[];source:'selected'|'nearest';verb:'Hunt'|'Butcher';note:string}
 |{ok:false;reason:string;suggest?:string};
const canHunt=(u:Unit)=>u.team===0&&u.hp>0&&(u.type==='worker'||u.militia===true)&&!(u as {prisoner?:unknown}).prisoner&&!u.boat;
const armedFor=(u:Unit)=>u.militia===true||huntingWeapon(u)!=='stone';
const mastery=(u:Unit)=>{const r=unitRecord(u);return r?entryMastery(r,'hunting'):0;};
/** Who would go to hunt this animal, and whether they are brave enough. `selectedIds` is the player's selected people (worker mode passes them in a command). */
export function huntOffer(g:Game,animal:Critter,selectedIds?:readonly number[]):HuntOffer{
 const wild=g.state.wildlife.includes(animal);
 if(!wild||!huntable(g,animal,0))return{ok:false,reason:`This ${animal.species} cannot be hunted right now`};
 if(animal.hp>0?!g.visibleAt(animal.x,animal.z):!g.exploredAt(animal.x,animal.z))return{ok:false,reason:`This ${animal.species} is out of sight`};
 const verb=animal.hp>0?'Hunt' as const:'Butcher' as const;
 const ids=new Set(selectedIds??g.selectedUnits().map(u=>u.id));
 const chosen=g.state.units.filter(u=>ids.has(u.id)&&canHunt(u)&&!isDependent(g,u));
 const spec=animal.hp>0&&g.state.megafauna?faunaSpec(animal.species):undefined,danger=spec?.danger??0;
 let source:'selected'|'nearest'='selected',hunters=chosen;
 if(!hunters.length){
  source='nearest';
  const want=danger>0?HUNT_ORDER_RULES.dangerousParty:HUNT_ORDER_RULES.ordinaryParty;
  const pool=g.state.units.filter(u=>canHunt(u)&&!isDependent(g,u)&&!hasTaskCommitment(u)&&!u.emergency&&!u.recalled&&!u.buildOrder&&u.drill==null&&u.escortId===undefined&&!u.scout&&!u.expedition&&!u.envoy&&!u.visit&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&u.carry===0&&(u.order==='hold'||u.order==='idle'));
  // Boris 12-20: an explicit Hunt overrides ordinary work. With nobody idle, take the nearest people who are only gathering or hauling-empty (never building, producing, committed or on duty).
  if(!pool.length)pool.push(...g.state.units.filter(u=>canHunt(u)&&!isDependent(g,u)&&!hasTaskCommitment(u)&&!u.emergency&&!u.recalled&&!u.buildOrder&&u.drill==null&&u.escortId===undefined&&!u.scout&&!u.expedition&&!u.envoy&&!u.visit&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&u.carry===0&&!u.productionProjectId&&!u.resting&&!u.shelterId&&u.order==='gather'));
  if(!pool.length)return{ok:false,reason:`Nobody is free to ${verb.toLowerCase()} it`,suggest:'Select some people first, or free someone with Clear orders.'};
  const armed=pool.filter(armedFor),from=armed.length||danger>0?armed:pool;
  if(!from.length)return{ok:false,reason:`A ${animal.species} is dangerous and nobody free is armed`,suggest:'Arm hunters with spears or bows, then select three and click it.'};
  const score=(u:Unit)=>Math.hypot(u.x-animal.x,u.z-animal.z)-HUNT_ORDER_RULES.masteryMetres*mastery(u);
  hunters=[...from].sort((a,b)=>score(a)-score(b)).slice(0,want);
 }
 if(danger>0){
  const C=MEGAFAUNA_RULES.courage,need=C.needed[danger],n=hunters.length;
  const brave=hunters.filter(u=>courageOf(g,u,n)>=need);
  if(!brave.length){
   const why=danger===1?'needs an armed hunter':'needs an armed hunter with practice';
   return{ok:false,reason:`A wild ${animal.species} is too dangerous for ${n===1?'this hunter':'these hunters'}: it ${why}, or a party of ${C.partySize} armed hunters`,suggest:`Select ${C.partySize} armed hunters, then click it or press Hunt.`};
  }
  const note=brave.length<n?`${brave.length} of ${n} are bold enough; the rest stay home`:n>=C.partySize?`a party of ${n} stands together`:'';
  return{ok:true,hunters:brave,source,verb,note};
 }
 return{ok:true,hunters,source,verb,note:''};
}
/** Authoritative executor (engine command): sends exactly the offered hunters through Game.issueGather, then leaves them selected. */
export function applyHuntAnimal(g:Game,animalId:number,selectedIds:readonly number[]):{accepted:boolean;reason:string}{
 const animal=g.state.wildlife.find(c=>c.id===animalId);if(!animal)return{accepted:false,reason:'That animal is gone'};
 const offer=huntOffer(g,animal,selectedIds);if(!offer.ok)return{accepted:false,reason:offer.suggest?`${offer.reason}. ${offer.suggest}`:offer.reason};
 const go=new Set(offer.hunters.map(u=>u.id)),before=new Map(g.state.units.map(u=>[u.id,u.selected]));
 for(const u of g.state.units)u.selected=go.has(u.id);
 g.issueGather(animal);
 const sent=offer.hunters.filter(u=>u.node===animal||u.huntOnly===true&&u.order!=='idle');
 for(const u of g.state.units)if(!go.has(u.id))u.selected=before.get(u.id)??false;
 return sent.length?{accepted:true,reason:`${sent.length} ${sent.length===1?'hunter goes':'hunters go'} after the ${animal.species}${offer.source==='nearest'?' (nearest free people)':''}${offer.note?` · ${offer.note}`:''}`}:{accepted:false,reason:g.state.banner||`Nobody could start on the ${animal.species}`};
}
/** Selected own people that Clear orders would stop (not prisoners, boat crews or the dependent). */
export const clearableSelected=(g:Game,ids?:readonly number[])=>{const set=ids?new Set(ids):null;return g.state.units.filter(u=>u.team===0&&u.hp>0&&(set?set.has(u.id):u.selected)&&!(u as {prisoner?:unknown}).prisoner&&!u.boat&&!isDependent(g,u));};
/** Stop what these people are doing and let them stand: orders, targets, hunts and job locks go, carried goods stay with them. Auto work is not turned on. */
export function clearOrders(g:Game,ids?:readonly number[]):{accepted:boolean;reason:string;cleared:number}{
 const people=clearableSelected(g,ids).filter(u=>u.type!=='worker'||acceptWorkerCommand(g,u,'clear-orders'));
 if(!people.length)return{accepted:false,reason:'Nobody selected has orders to clear',cleared:0};
 g.workBoard.reset();
 for(const u of people){
  g.interruptMission(u);
  u.order='hold';u.stationOnArrival=true;u.job=null;u.jobLock=false;u.huntOnly=false;u.drill=undefined;u.node=null;u.target=null;u.trade=null;u.pillage=-1;u.attackDestination=null;u.workCheckAt=0;
  u.workReason='Orders cleared; standing by';
 }
 return{accepted:true,reason:`Orders cleared for ${people.length} ${people.length===1?'person':'people'}`,cleared:people.length};
}
/** People of ours currently set on this animal (hunting it, or on its carcass). */
export const huntersOn=(g:Game,animal:Critter)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.node===animal&&u.order==='gather');
/** Clear a stuck hunt on one animal: the people on it stand down and the animal is no longer reserved. */
export function clearHuntOn(g:Game,animalId:number):{accepted:boolean;reason:string}{
 const animal=g.state.wildlife.find(c=>c.id===animalId);if(!animal)return{accepted:true,reason:'That animal is gone'};
 const on=huntersOn(g,animal);if(!on.length)return{accepted:false,reason:`Nobody is hunting this ${animal.species}`};
 const r=clearOrders(g,on.map(u=>u.id));return{accepted:r.accepted,reason:r.accepted?`Hunt on the ${animal.species} cleared for ${r.cleared}`:r.reason};
}
