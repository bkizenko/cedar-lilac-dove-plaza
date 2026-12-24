import type {Game} from './sim';
import type {Unit} from './types';
import type {OccupationControl} from './conflictIntent';
import {CONFLICT_RULES,occupationStatus} from './conflictIntent';
import {prepareOwnedHandover} from './communityHandover';
import {recordConflict} from './conflictMetrics';
import {lifeEvent} from './communities';
import {isDependent} from './settlement';

export const RAIDER_OCCUPATION={minimumGuards:3,localSight:65} as const;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const active=(c:OccupationControl)=>!['withdrawn','integrated','dominated'].includes(c.phase);
const armed=(g:Game,u:Unit)=>u.hp>0&&!u.prisoner&&!isDependent(g,u)&&(u.militia||!['worker','leader'].includes(u.type));
export function raiderGarrison(g:Game,u:Unit){
 if(u.team!==3||u.conflictIntent!=='occupy'||u.seaRaid)return undefined;
 return g.state.occupations?.find(c=>c.controllerTeam===3&&c.phase==='integrated'&&c.guardIds.includes(u.id)&&g.state.buildings.some(b=>b.id===c.hallId&&b.hp>0&&b.team===3));
}
/** Invaders secure an observed hall, not a distant point on the map. Ordinary
 * plundering bands do not enter this path. Their actual bodies must reach it. */
export function raiderOccupationAI(g:Game,u:Unit,dt:number){
 const r=u.seaRaid;if(u.team!==3||!u.frontierArrival||u.conflictIntent!=='occupy'||r?.phase!=='raid')return false;
 const controls=g.state.occupations??=(g.state.occupations=[]);
 let c=controls.find(c=>c.controllerTeam===3&&active(c)&&c.guardIds.includes(u.id));
 if(!c){
  const goal={x:r.goalX,z:r.goalZ};
  const hall=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===(r.team??0)&&g.finished(b)&&dist(b,u)<=RAIDER_OCCUPATION.localSight&&dist(b,goal)<=75)
    .sort((a,b)=>dist(a,goal)-dist(b,goal))[0];
  if(!hall){u.target=null;u.order='move';u.tx=r.goalX;u.tz=r.goalZ;u.workReason='Looking for the village hall';g.steer(u,dt);return true;}
  const party=g.state.units.filter(v=>v.team===3&&v.frontierArrival&&v.seaRaid?.phase==='raid'&&v.conflictIntent==='occupy'&&v.raiderBand===u.raiderBand&&armed(g,v));
  if(party.length<RAIDER_OCCUPATION.minimumGuards){u.conflictIntent=undefined;r.phase='retreat';return true;}
  if(controls.length>=1024){u.conflictIntent=undefined;r.phase='retreat';return true;}
  const sites=g.connectedCamp(hall).filter(b=>b.hp>0&&dist(b,hall)<=CONFLICT_RULES.settlementScopeMeters&&
    (b.type!=='townhall'||b.id===hall.id)).filter(b=>!g.state.buildings.some(h=>h.type==='townhall'&&h.team===hall.team&&h.id!==hall.id&&h.hp>0&&dist(h,b)<dist(hall,b))).map(b=>b.id).slice(0,256);
  if(!sites.includes(hall.id))sites.unshift(hall.id);
  c={id:g.id(),hallId:hall.id,formerTeam:hall.team,controllerTeam:3,buildingIds:sites,residentIds:[],guardIds:party.map(v=>v.id),phase:'approaching',holdSeconds:0,createdAt:g.state.time};
  controls.push(c);
  recordConflict(g,'context_order',3,1,{targetId:hall.id,reason:'Raider warband seeks settlement conquest'});
  if(hall.team===0){g.banner('Raiders are trying to capture your village hall. Drive them out!',10);g.onSfx?.('horn');}
 }
 const hall=g.state.buildings.find(b=>b.id===c!.hallId&&b.team===c!.formerTeam&&g.finished(b));
 if(!hall){u.conflictIntent=undefined;r.phase='retreat';return true;}
 const spot=g.interactionSpot(u,hall);
 if(!spot){const barrier=g.state.buildings.filter(b=>b.hp>0&&g.isFoe(3,b.team)&&['palisade','stonewall','gate','watchtower','keep'].includes(b.type)&&dist(b,u)<30).find(b=>!!g.interactionSpot(u,b));if(barrier){u.target=barrier;u.order='attack';g.combatAI(u,dt);return true;}u.order='hold';u.workReason='Hall entrance is blocked';return true;}
 u.target=null;u.tx=spot.x;u.tz=spot.z;u.workReason='Seizing the village hall';
 if(dist(u,hall)>CONFLICT_RULES.controlRadiusMeters){u.order='move';g.steer(u,dt);}else{u.order='hold';g.combatAI(u,dt);}
 return true;
}
/** Called once a second, outside the unit loop. The existing transactional
 * handover reconciles paid production, herds, records, and save provenance. */
const retryAt=new WeakMap<OccupationControl,number>();
export function tickRaiderOccupations(g:Game){
 for(const c of g.state.occupations||[]){
  if(c.controllerTeam!==3||!active(c))continue;
  const hall=g.state.buildings.find(b=>b.id===c.hallId&&b.team===c.formerTeam&&g.finished(b));
  const living=g.state.units.filter(u=>c.guardIds.includes(u.id)&&u.team===3&&armed(g,u)&&u.conflictIntent==='occupy'&&u.seaRaid?.phase==='raid');
  if(!hall||living.length<RAIDER_OCCUPATION.minimumGuards){
   c.phase='withdrawn';c.holdSeconds=0;
   for(const u of living){u.conflictIntent=undefined;u.seaRaid!.phase='retreat';}
   continue;
  }
  const present=living.filter(u=>dist(u,hall)<=CONFLICT_RULES.controlRadiusMeters);
  // An isolated warrior may not claim a whole settlement.
  if(present.length<RAIDER_OCCUPATION.minimumGuards){c.phase='contested';c.holdSeconds=0;continue;}
  if(c.phase!=='held'||!occupationStatus(g,c.id).accepted||(retryAt.get(c)??0)>g.state.time)continue;
  retryAt.set(c,g.state.time+15);
  const ids=c.buildingIds.filter(id=>g.state.buildings.some(b=>b.id===id&&b.hp>0&&b.team===c.formerTeam));
  const plan=prepareOwnedHandover(g,c.formerTeam,3,{siteIds:ids,residentIds:[],boatIds:[],occupationId:c.id});
  if(!plan.accepted){c.blockedReason=plan.reason.slice(0,500);continue;}
  // Survivors own only the captured village; other inhabitants and pooled
  // imperial stores remain with the player. Present fighters form a garrison.
  for(const u of plan.state.units){
   if(!present.some(p=>p.id===u.id))continue;
   delete u.frontierArrival;delete u.seaRaid;delete u.raiderBand;delete u.seaRaidReturn;delete u.haulage;delete u.hullRecovery;
   u.homeHall=hall.id;u.conflictIntent='occupy';u.order='hold';u.target=null;u.workReason='Garrison of the captured settlement';
  }
  const record=plan.state.occupations!.find(o=>o.id===c.id)!;
  record.guardIds=present.map(u=>u.id);
  g.commitCommunityState(plan.state);
  recordConflict(g,'village_integrated',3,1,{targetId:c.hallId,reason:'Raider annexation'});
  lifeEvent(g,c.formerTeam,'Raiders captured the village. Recover the hall with an armed party.',hall.x,hall.z);
  if(c.formerTeam===0)g.banner('Village captured by raiders! Rally a force to win it back.',12);
  return;
 }
}
