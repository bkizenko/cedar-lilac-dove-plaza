import {nextParents} from '../couples';
import {buildingHousingPlaces} from '../buildingFabric';
import {civicStanding,type CivicStanding} from './civicLife';
import {foodInventory} from '../pantry';
import {placeNames} from './placeNames';
/**
 * Hearth capacity per hall (DESIGN-languages-civs-settlements.md section 6.3, decision D6 default (a)). Only under state.settlements.
 *
 * A hall's residents (homeHall) are capped by its hearth capacity: the housing inside the hall's territory (every finished building of the
 * society belongs to its nearest finished hall; the camp's support belongs to the capital) up to the ceiling from capacity.ts hearthCeiling,
 * which starts at 24 and rises with improvements in the territory and with the government's governor seats. Births and migrants are assigned
 * to the hall with the most room (birthHall, called from sim.ts attemptBirth and landSeaFolk). At the ceiling the hall is Crowded and growth
 * there stops; when every hall is crowded growth stops altogether, and households volunteer to found a new hearth (volunteers.ts).
 */
import type {Game} from '../sim';
import type {BldType,Building,Unit} from '../types';
import {availableToPlanner} from '../workCommitments';
import {onGuardDuty} from '../guardDuty';
import {BUILDINGS} from '../constants';
import {freshWaterNearby} from '../waterNearby';
import {isDependent} from '../settlement';
import {CAMP_RULES} from '../campAnchor';
import {governanceOf,govDef} from '../governance';
import {registerCrowdingProvider} from './crowdingHook';
import {hearthCeiling,isCrowded} from './capacity';

export const HEARTH_HOOK_RULES={improvements:['warehouse','well','cistern','greatCistern','market','temple','aqueduct','dock'] as string[]} as const;
/** No use to people who live beside a river. */
const WELLS=new Set<string>(['well','cistern','greatCistern']);
export type HallHearth={hall:number;name:string;x:number;z:number;capital:boolean;residents:number;housing:number;improvements:number;ceiling:number;capacity:number;crowded:boolean;room:number;civic:CivicStanding};
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const hallsOf=(g:Game,team:number)=>g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b));
/** The hall whose territory holds a point: the nearest finished hall (ties to the lower id). */
export function territoryHall<T extends {x:number;z:number;id:number}>(halls:readonly T[],p:{x:number;z:number}):T|undefined{
 let best:T|undefined,bd=Infinity;for(const h of halls){const d=dist(h,p);if(d<bd||(d===bd&&best&&h.id<best.id)){best=h;bd=d;}}return best;
}
const capitalId=(g:Game,halls:readonly Building[])=>{const c=g.state.settlements?.capital??-1;return halls.some(h=>h.id===c)?c:halls.slice().sort((a,b)=>a.id-b.id)[0]?.id??-1;};
/** One row per finished hall of the team, in id order. Pure read. */
export function hearthLedger(g:Game,team=0):HallHearth[]{
 const halls=hallsOf(g,team).sort((a,b)=>a.id-b.id);if(!halls.length)return[];
 const byWater=(h:Building)=>freshWaterNearby(g,h,team);
 const names=team===0?placeNames(g,halls):undefined;
 const cap=capitalId(g,halls),housing=new Map<number,number>(),impr=new Map<number,number>(),res=new Map<number,number>(),localBuildings=new Map<number,Building[]>(),localPeople=new Map<number,Game['state']['units']>();
 for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0||!g.finished(b))continue;const pop=buildingHousingPlaces(b),improves=HEARTH_HOOK_RULES.improvements.includes(b.type);
  if(!pop&&!improves)continue;
  const h=b.type==='townhall'?b:territoryHall(halls,b);if(!h)continue;const imp=improves&&!(WELLS.has(b.type)&&byWater(h));
  if(imp){const list=localBuildings.get(h.id)??[];list.push(b);localBuildings.set(h.id,list);}
  if(pop)housing.set(h.id,(housing.get(h.id)??0)+pop);if(imp)impr.set(h.id,(impr.get(h.id)??0)+1);
 }
 if((g.state.worldgenVersion??1)>=CAMP_RULES.unbuiltGeneration)housing.set(cap,(housing.get(cap)??0)+CAMP_RULES.peopleSupported);
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&u.homeHall!==undefined){res.set(u.homeHall,(res.get(u.homeHall)??0)+1);const list=localPeople.get(u.homeHall)??[];list.push(u);localPeople.set(u.homeHall,list);}
 const gov=governanceOf(g,team),tier=govDef(gov.gov)?.governors??0;
 const stock=foodInventory(g.tribe(team)),beer=(stock.beer+stock.smallBeer)/Math.max(1,[...res.values()].reduce((a,b)=>a+b,0));
 return halls.map(h=>{
  const civic=civicStanding(localPeople.get(h.id)??[],localBuildings.get(h.id)??[],housing.get(h.id)??0,gov.policies.includes('festivals'),beer,team===0&&!!g.state.raidCampaign?.active,byWater(h));
  if(h.citySince!==undefined)civic.rank='City';
  const base=hearthCeiling((impr.get(h.id)??0)+Number(byWater(h)),tier);
  const ceiling=civic.rank==='City'?Math.min(180,base+32+8*civic.institutions+6*tier):civic.rank==='Town'&&civic.institutions>=3?Math.max(40,base):base,capacity=housing.get(h.id)??0,residents=res.get(h.id)??0;
  const strain=Math.min(.35,Math.max(0,(residents-ceiling)/Math.max(1,ceiling)*.32));
  if(strain>0){civic.contentment=Math.max(0,civic.contentment-Math.round(strain*100));civic.cohesion=Math.max(0,civic.cohesion-strain);civic.reasons.push('Public institutions stretched thin');}
  return{hall:h.id,name:names?.get(h.id)??g.state.communities?.find(c=>c.hall===h.id)?.name??'A hall',x:h.x,z:h.z,capital:h.id===cap,residents,housing:housing.get(h.id)??0,
   improvements:impr.get(h.id)??0,civic,ceiling,capacity,crowded:isCrowded(residents,capacity),room:Math.max(0,capacity-residents)};
 });
}
export const hearthOf=(g:Game,hall:number,team=0)=>hearthLedger(g,team).find(h=>h.hall===hall);
/** "Crowded: 27 of 24", or "" when there is room. */
export const crowdedLabel=(h:HallHearth)=>h.crowded?`Crowded: ${h.residents} of ${h.capacity}`:'';
/**
 * A birth must match the actual caregivers at one hall, not just two free
 * beds or two assigned pioneers still crossing the map. Undefined preserves
 * legacy hall-less starts; null means no suitable occupied household.
 */
/** How many more than its beds a town can come to hold, as a share. */
export const CROWDING=.25;
export function birthHousehold(g:Game,team:number):{hall:Building;parents:{mother:Unit;father:Unit}}|null|undefined{
 if(!g.state.settlements||team===3||team<0)return undefined;
 const rows=hearthLedger(g,team);if(!rows.length)return undefined;
 const homes=rows.map(r=>({...r,id:r.hall})),byHall=new Map<number,Unit[]>();
 for(const u of g.state.units){
  if(u.team!==team||u.hp<=0||u.prisoner||isDependent(g,u)||u.type!=='worker'||u.expedition||u.scout||u.envoy||u.visit||u.trade||u.foundingJourney||u.tributeJourney||u.boat)continue;
  const row=u.homeHall===undefined?territoryHall(homes,u):rows.find(r=>r.hall===u.homeHall);
  if(!row||dist(row,u)>90)continue;
  const people=byHall.get(row.hall)??[];people.push(u);byHall.set(row.hall,people);
 }
 const roomy=rows.some(r=>r.room>0&&(byHall.get(r.hall)?.length??0)>=2),eligible=rows.filter(r=>(r.room>0||!roomy&&r.residents<r.capacity*(1+CROWDING))&&(byHall.get(r.hall)?.length??0)>=2)
  // the town with most room for its size: a young town of ten with six beds free fills before a city of eighty with eight
  .sort((a,b)=>b.room/(b.residents+4)-a.room/(a.residents+4)||Number(b.capital)-Number(a.capital)||a.hall-b.hall);
 if(!eligible.length)return null;
 // the first of these towns where a couple can have a child
 for(const row of eligible){const ids=new Set(byHall.get(row.hall)!.map(u=>u.id)),parents=nextParents(g,team,u=>ids.has(u.id));if(parents)return {hall:g.state.buildings.find(b=>b.id===row.hall)!,parents};}
 return null;
}
/** Arrivals may settle a vacant hall; births require a physically present
 * household. Both reserve actual finished housing. */
export function birthHall(g:Game,team:number,birth=false):Building|null|undefined{
 if(birth){const household=birthHousehold(g,team);return household===null?null:household?.hall;}
 if(!g.state.settlements||team===3||team<0)return undefined;
 const rows=hearthLedger(g,team);if(!rows.length)return undefined;
 const row=rows.filter(r=>r.room>0).sort((a,b)=>b.room-a.room||Number(b.capital)-Number(a.capital)||a.hall-b.hall)[0];
 return row?g.state.buildings.find(b=>b.id===row.hall)??null:null;
}
/** RP1: how crowded a rival's halls are, 0 (room everywhere) to 1 (every hall at its ceiling); 0 when settlements are off. Feeds the rival expansion push. */
export function hearthCrowding(g:Game,team:number):number{
 if(!g.state.settlements)return 0;const rows=hearthLedger(g,team);if(!rows.length)return 0;
 return rows.reduce((n,r)=>n+(r.crowded?1:Math.max(0,Math.min(1,(r.residents/Math.max(1,r.capacity)-.7)/.3))),0)/rows.length;
}
registerCrowdingProvider((g,team)=>hearthCrowding(g as Game,team));
/**
 * Expand a household to include its dependent children and their living
 * co-parents at the same hearth. A connected family is admitted as a unit;
 * disjoint families can still form separate parties.
 */
export function householdMembers(g:Game,unitIds:readonly number[],home?:number):Unit[]{
 const living=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&(home===undefined||u.homeHall===home));
 const ids=new Set(unitIds),byId=new Map(living.map(u=>[u.id,u]));
 let changed=true;
 while(changed){
  changed=false;
  for(const u of living){
   if(!isDependent(g,u)||!u.parents?.length)continue;
   if(!ids.has(u.id)&&!u.parents.some(id=>ids.has(id)))continue;
   if(!ids.has(u.id)){ids.add(u.id);changed=true;}
   for(const id of u.parents){const p=byId.get(id);if(p&&!ids.has(id)&&!isDependent(g,p)){ids.add(id);changed=true;}}
  }
 }
 return living.filter(u=>ids.has(u.id));
}
export function readyToMoveHousehold(g:Game,u:Unit){
 return !u.selected&&!u.militia&&!u.standingGuard&&!u.target&&!u.tradeCargoPending&&!u.tradeReservation&&!onGuardDuty(g,u)&&availableToPlanner(u);
}
/** House the entire party at one reachable hearth. Beds are reserved immediately,
 * but its named residents (including children) travel rather than teleporting. */
export function rehome(g:Game,unitIds:readonly number[],from?:number):{ok:boolean;reason:string;moved:number[]}{
 const refuse=(reason:string)=>({ok:false,reason,moved:[] as number[]});
 if(!g.state.settlements)return refuse('Settlement records are off in this game');
 const selected=[...new Set(unitIds)].map(id=>g.state.units.find(u=>u.id===id&&u.team===0&&u.hp>0&&!u.prisoner)).filter((u):u is Unit=>!!u);
 if(!selected.length)return refuse('No living household members remain');
 const people=[...new Map(selected.flatMap(u=>householdMembers(g,[u.id],u.homeHall)).map(u=>[u.id,u])).values()];
 const rows=hearthLedger(g,0).filter(r=>r.hall!==from&&!people.some(u=>u.homeHall===r.hall));
 const room=rows.reduce((n,r)=>n+r.room,0);
 if(room<people.length)return refuse(`Only ${room} places free in your other halls for ${people.length} people`);
 if(people.some(u=>!readyToMoveHousehold(g,u)))return refuse('Households are finishing other orders');
 rows.sort((a,b)=>(b.room*.8+b.civic.contentment*.3)-(a.room*.8+a.civic.contentment*.3)||a.hall-b.hall);
 for(const r of rows){
  if(r.room<people.length)continue;
  const hall=g.state.buildings.find(b=>b.id===r.hall)!;
  const approaches=people.map(u=>g.interactionSpot(u,hall));
  if(approaches.some(p=>!p))continue;
  for(let i=0;i<people.length;i++){
   const u=people[i],p=approaches[i]!;
   g.interruptMission(u);u.homeHall=r.hall;u.order='move';u.tx=p.x;u.tz=p.z;u.node=null;u.target=null;u.job=null;u.stationOnArrival=false;
   u.workReason='Founding a new hearth';g.invalidateRoute(u);
  }
  g.workBoard.reset();
  return{ok:true,reason:`${people.length} travelling to ${r.name}`,moved:people.map(u=>u.id)};
 }
 return refuse('No reachable hall has enough places free for the whole household');
}
