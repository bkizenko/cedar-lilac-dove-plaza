import {besidePassage,inPassage} from './passages';
import type {Game} from './sim';
import type {Unit} from './types';
import {doctrineOf,unitCombatRole} from './combatDoctrine';
import {mulberry32} from './rng';
import {LIGHT_RULES} from './lighting';
import {withdrawingRaider} from './demobilization';
import {peacefulTraderFor} from './traderInteraction';
import {contactYieldingTo} from './encounters';
import {isSocietyPeaceMessengerFor} from './rivalActivity';
import {defenseNeighbors} from './defenseNeighbors';
import {releaseRustledAnimal} from './rustling';
/** Guards, patrols and escorts are not gatherers (CAT-106). A person on duty never occupies a gathering slot,
 * and a gatherer never has to give a slot up to a person standing watch beside the same tree, field or shore. */
export type GuardDutyKind='post'|'patrol'|'escort'|'tower';
export type GuardDuty={id:number;team:number;unitId:number;kind:GuardDutyKind;x:number;z:number;radius:number;leg:number;escortOf?:number;/** the gate this person watches */gate?:number;/** watchtower this person mans (kind 'tower') */buildingId?:number;/** explicit patrol loop (wall-walk); overrides the seeded loop */route?:{x:number;z:number}[];since:number};
type DutyState={guardDuties?:GuardDuty[]};
const st=(g:Game)=>g.state as Game['state']&DutyState;
export const GUARD_DUTY_RULES={version:1,maximumDuties:512,postRadius:10,patrolRadius:14,leashFactor:2,arriveMeters:2.5,patrolWaypoints:4,towerCrew:3,towerRateGain:.3,towerRangeGainMeters:2,towerManMeters:6,maximumRoute:16} as const;
const duties=(g:Game)=>st(g).guardDuties??=[];
const byUnit=new WeakMap<GuardDuty[],{n:number;map:Map<number,GuardDuty>}>();
export function dutyOf(g:Game,u:Unit):GuardDuty|undefined{
 const list=st(g).guardDuties;if(!list?.length)return undefined;
 let ix=byUnit.get(list);if(!ix||ix.n!==list.length){ix={n:list.length,map:new Map(list.map(d=>[d.unitId,d]))};byUnit.set(list,ix);}
 return ix.map.get(u.id);
}
/** Existing trade/captive escorts count as duty even though they predate the duty table. */
export function onGuardDuty(g:Game,u:Unit){return u.escortId!==undefined||!!dutyOf(g,u);}
/** The only definition of "occupies a gatherer slot": actively gathering at that node and not on duty. */
export const occupiesGathererSlot=(g:Game,u:Unit,node:unknown)=>u.hp>0&&u.order==='gather'&&u.node===node&&!onGuardDuty(g,u);
export function gathererOccupants(g:Game,node:unknown,except?:readonly Unit[]){
 let n=0;for(const u of g.state.units)if(u.node===node&&occupiesGathererSlot(g,u,node)&&!except?.includes(u))n++;return n;
}
const towerOf=(g:Game,id:number)=>g.state.buildings.find(b=>b.id===id);
/** Armed people standing at this tower's post, capped by crew size. Unmanned towers keep their base statistics. */
export function towerCrew(g:Game,b:{id:number;x:number;z:number}){
 const list=st(g).guardDuties;if(!list?.length)return 0;let n=0;
 for(const d of list){if(d.kind!=='tower'||d.buildingId!==b.id)continue;const u=g.state.units.find(p=>p.id===d.unitId);if(u&&u.hp>0&&Math.hypot(u.x-b.x,u.z-b.z)<=GUARD_DUTY_RULES.towerManMeters)n++;}
 return Math.min(n,GUARD_DUTY_RULES.towerCrew);
}
export const towerRateMultiplier=(crew:number)=>1+GUARD_DUTY_RULES.towerRateGain*crew;
export const towerRangeBonus=(crew:number)=>GUARD_DUTY_RULES.towerRangeGainMeters*crew;
export function towerGuardIssue(g:Game,u:Unit|undefined,buildingId:number){
 const b=towerOf(g,buildingId);if(!b||b.type!=='watchtower'||!g.finished(b)||b.hp<=0)return 'That tower is not ready to be manned';
 if(u&&b.team!==u.team)return 'That is not your tower';
 const crew=duties(g).filter(d=>d.kind==='tower'&&d.buildingId===buildingId&&d.unitId!==u?.id).length;
 return crew>=GUARD_DUTY_RULES.towerCrew?'This tower already has a full crew':null;
}
/** Man a watchtower: the guard walks to its foot and stays; crew raise its rate of fire and reach. */
export function assignTowerGuard(g:Game,unitId:number,buildingId:number){
 const u=g.state.units.find(p=>p.id===unitId),issue=guardDutyIssue(g,u,'tower')||towerGuardIssue(g,u,buildingId);if(issue||!u)return {accepted:false,reason:issue||'No available person'};
 const b=towerOf(g,buildingId)!,spot=g.interactionSpot(u,b);if(!spot||!g.walkable(spot.x,spot.z)||!g.workBoard.connected(g,u.x,u.z,spot.x,spot.z))return {accepted:false,reason:'No reachable tower frontage'};
 const r=assignGuardDuty(g,unitId,'post',spot.x,spot.z);if(!r.accepted)return r;
 const d=duties(g).find(p=>p.unitId===unitId)!;d.kind='tower';d.buildingId=buildingId;u.workReason='Manning a watchtower';return {accepted:true,reason:''};
}
/** Where people stand to watch the gates near a place: beside each gate, on the town's side, never in the way through. Empty ones first. */
export function gatePosts(g:Game,team:number,near:{x:number;z:number},reach:number,each=1):{x:number;z:number;gate:number}[]{
 const out:{x:number;z:number;gate:number;d:number}[]=[];
 for(const b of g.state.buildings){
  if(b.type!=='gate'||b.team!==team||b.hp<=0||b.plannedCost||!g.finished(b))continue;const d=Math.hypot(b.x-near.x,b.z-near.z);if(d>reach)continue;
  const home=g.campOf(team)??near,l=Math.hypot(home.x-b.x,home.z-b.z)||1,ix=(home.x-b.x)/l,iz=(home.z-b.z)/l;
  for(let k=0;k<each;k++){const side=k%2?-1:1;let spot:{x:number;z:number}|undefined;
   for(const [f,s] of [[3.2,3],[4.5,2.4],[4.5,-2.4],[5.5,0]]){const x=b.x+ix*f-iz*s*side,z=b.z+iz*f+ix*s*side;if(g.walkable(x,z)&&!inPassage(g,x,z)){spot={x,z};break;}}
   if(!spot||st(g).guardDuties?.some(q=>q.team===team&&q.kind==='post'&&Math.hypot(q.x-spot!.x,q.z-spot!.z)<2.2))continue;
   out.push({...spot,gate:b.id,d:d+k*1000});}
 }
 return out.sort((a,b)=>a.d-b.d||a.gate-b.gate).map(({x,z,gate})=>({x,z,gate}));
}
/** Told to guard a place: a few take its towers and gates, the rest hold the ground. Returns who was placed. */
export function manGatesAndTowers(g:Game,units:readonly Unit[],x:number,z:number,reach=45):Set<number>{
 const placed=new Set<number>();if(units.length<3)return placed;const team=units[0].team,most=Math.ceil(units.length/2),pool=[...units];
 const take=(p:{x:number;z:number},bow:boolean)=>pool.sort((a,b)=>Number(bow&&a.range<8)-Number(bow&&b.range<8)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)||a.id-b.id).shift();
 for(const b of g.state.buildings){if(placed.size>=most)break;if(b.type!=='watchtower'||b.team!==team||b.hp<=0||b.plannedCost||!g.finished(b)||Math.hypot(b.x-x,b.z-z)>reach||st(g).guardDuties?.some(d=>d.kind==='tower'&&d.buildingId===b.id))continue;
  const u=take(b,true);if(u){if(assignTowerGuard(g,u.id,b.id).accepted)placed.add(u.id);else pool.push(u);}}
 for(const p of gatePosts(g,team,{x,z},reach,2)){if(placed.size>=most)break;const u=take(p,false);if(!u)break;if(g.workBoard.connected(g,u.x,u.z,p.x,p.z)&&assignGuardDuty(g,u.id,'post',p.x,p.z).accepted){dutyOf(g,u)!.gate=p.gate;u.workReason='Watching the gate';placed.add(u.id);}else pool.push(u);}
 return placed;
}
/** Paid standing recruits need not carry the temporary civilian-militia flag.
 * An early paid spear has the existing worker representation but a real combat role. */
export function armedForGuardDuty(u:Unit){return u.type!=='leader'&&unitCombatRole(u)!=='civilian';}
export function guardDutyIssue(g:Game,u:Unit|undefined,kind:GuardDutyKind){
 if(!doctrineOf(g)?.guardDuty)return 'Guard duty rules are not enabled for this save';
 if(!u||u.hp<=0||u.prisoner)return 'No available person';
 if(!armedForGuardDuty(u))return 'Only armed adults stand watch; gatherers keep their work';
 if(u.carry>0||u.expedition||u.envoy||u.scout||u.visit)return 'This person is busy with another journey';
 if(kind==='escort'&&u.escortId===undefined)return 'Escorts are assigned to a travelling party';
 if(duties(g).length>=GUARD_DUTY_RULES.maximumDuties)return 'Too many standing duties';
 return null;
}
export function assignGuardDuty(g:Game,unitId:number,kind:GuardDutyKind,x:number,z:number,escortOf?:number){
 const u=g.state.units.find(p=>p.id===unitId),issue=guardDutyIssue(g,u,kind);
 if(issue||!u||!Number.isFinite(x)||!Number.isFinite(z))return {accepted:false,reason:issue||'Invalid post'};
 releaseRustledAnimal(g,u);
 if(u.returnAfterCombat){
  delete u.called;delete u.returnAfterCombat;delete u.townGoal;
  u.pillage=-1;u.attackDestination=null;u.target=null;
 }
 releaseGuardDuty(g,unitId);
 if(kind==='post')({x,z}=besidePassage(g,u,x,z)); // a watch beside the gate, never in it
 // A guard walks off any gathering claim; the slot returns to the gatherers immediately.
 u.job=null;u.jobLock=false;u.node=null;u.huntOnly=false;g.workBoard.reset();
 const radius=kind==='patrol'?GUARD_DUTY_RULES.patrolRadius:GUARD_DUTY_RULES.postRadius;
 duties(g).push({id:g.id(),team:u.team,unitId,kind,x,z,radius,leg:0,...(escortOf!==undefined?{escortOf}:{}),since:g.state.time});
 byUnit.delete(duties(g));
 u.workReason=kind==='patrol'?'On patrol':'Standing watch';return {accepted:true,reason:''};
}
export function releaseGuardDuty(g:Game,unitId:number){
 const s=st(g);if(!s.guardDuties?.length)return false;const n=s.guardDuties.length;
 s.guardDuties=s.guardDuties.filter(d=>d.unitId!==unitId);return s.guardDuties.length<n;
}
/** Seeded, deterministic loop around the patrol anchor. */
export function patrolWaypoint(d:Pick<GuardDuty,'id'|'x'|'z'|'radius'>,leg:number){
 const rand=mulberry32(d.id*2654435761>>>0),a0=rand()*Math.PI*2,n=GUARD_DUTY_RULES.patrolWaypoints,r=d.radius*.7;
 const a=a0+(leg%n)*Math.PI*2/n;return {x:d.x+Math.cos(a)*r,z:d.z+Math.sin(a)*r};
}
/** Distance from the post, or from the nearest point of an explicit patrol route. */
const dutyDistance=(d:GuardDuty,u:Unit)=>d.route?.length?Math.min(...d.route.map(p=>Math.hypot(u.x-p.x,u.z-p.z))):Math.hypot(u.x-d.x,u.z-d.z);
/** A passing peaceful envoy, captive or withdrawing scout is not an intruder. */
export function guardThreat(g:Game,team:number,o:Unit){
 return o.hp>0&&o.team!==team&&!o.prisoner&&!o.shelterId&&!o.hullRecovery&&o.boat?.phase!=='aboard'&&g.isFoe(team,o.team)&&(team!==0||g.visibleAt(o.x,o.z))&&
  !withdrawingRaider(o)&&!peacefulTraderFor(g,o,team)&&!contactYieldingTo(g,o,team)&&!isSocietyPeaceMessengerFor(g,o,team)&&
  !(o.team===3&&o.homeCamp!==undefined&&o.order!=='attack'&&o.order!=='attackmove');
}
/** Return false so the normal combat order machinery still drives movement and fighting. */
export function guardDutyAI(g:Game,u:Unit,dt:number):boolean{
 const d=dutyOf(g,u);if(!d||!doctrineOf(g)?.guardDuty)return false;
 if(u.emergency||u.prisoner)return false;
 const R=GUARD_DUTY_RULES;
 // Engaged inside the leash: let combat finish; beyond it, break off and return.
 if(u.order==='attack'){
  if(u.target?.kind==='unit'&&guardThreat(g,u.team,u.target)&&dutyDistance(d,u)<=d.radius*R.leashFactor&&dutyDistance(d,u.target)<=d.radius*R.leashFactor)return false;
  u.target=null;u.attackDestination=null;u.order='hold';g.invalidateRoute(u);
 }
 u.node=null;u.job=null;
 // Anything hostile inside the post's reach is met, never chased past the leash (checked above).
 if(dutyDistance(d,u)<=d.radius*R.leashFactor){
  const reach=Math.min(d.radius,GUARD_DUTY_RULES.postRadius)*(g.isNight()&&!g.nearTorch(u.x,u.z,u.team)?LIGHT_RULES.unlitSightFactor:1);let foe:Unit|undefined,best=reach*reach;
  for(const o of defenseNeighbors(g,u,u.team)){
   const q=(o.x-u.x)**2+(o.z-u.z)**2;
   // Range and live membership are cheaper than repeated diplomacy/vision queries.
   // Strict comparison preserves the original array-order tie break.
   if(!(q<best)||dutyDistance(d,o)>d.radius*R.leashFactor||!guardThreat(g,u.team,o))continue;
   best=q;foe=o;
  }
  if(foe){u.target=foe;u.order='attack';u.attackDestination=null;u.workReason='Meeting an intruder';return false;}
 }
 let tx=d.x,tz=d.z;
 if(d.kind==='patrol'){
  const legs=d.route?.length||R.patrolWaypoints,w=d.route?.length?d.route[d.leg%legs]:patrolWaypoint(d,d.leg);tx=w.x;tz=w.z;
  if(Math.hypot(u.x-tx,u.z-tz)<=R.arriveMeters)d.leg=(d.leg+1)%legs;
  if(!d.route?.length){const spot=g.nearestWalk(u,tx,tz);if(spot){tx=spot.x;tz=spot.z;}}
  u.stationOnArrival=false;u.order='move';u.workReason='On patrol';
 }else if(Math.hypot(u.x-tx,u.z-tz)>R.arriveMeters){u.stationOnArrival=true;u.order='move';u.workReason=d.kind==='tower'?'Climbing to the watchtower':'Returning to the post';}
 else{u.order='hold';u.workReason=d.kind==='tower'?'Manning a watchtower':d.gate!==undefined?'Watching the gate':'Standing watch';}
 u.tx=tx;u.tz=tz;u.attackDestination=null;
 return false;
}
export function tickGuardDuties(g:Game){
 const s=st(g);if(!s.guardDuties?.length)return;
 const live=new Map(g.state.units.map(u=>[u.id,u]));
 const keep=s.guardDuties.filter(d=>{const u=live.get(d.unitId);if(d.kind==='tower'){const b=g.state.buildings.find(p=>p.id===d.buildingId);if(!b||b.hp<=0)return false;}return !!u&&u.hp>0&&u.team===d.team&&!u.prisoner&&armedForGuardDuty(u)&&(d.kind!=='escort'||u.escortId!==undefined);});
 if(keep.length!==s.guardDuties.length)s.guardDuties=keep;
}
export function validGuardDuties(s:any){
 const v=s.guardDuties;if(v===undefined)return true;
 if(!Array.isArray(v)||v.length>GUARD_DUTY_RULES.maximumDuties||!s.combatDoctrine)return false;
 const ids=new Set<number>(),units=new Set<number>();
 for(const d of v){
  if(!d||!Number.isInteger(d.id)||d.id<0||d.id>=s.nextId||ids.has(d.id)||!Number.isInteger(d.unitId)||d.unitId<0||d.unitId>=s.nextId||units.has(d.unitId)||!['post','patrol','escort','tower'].includes(d.kind))return false;
  ids.add(d.id);units.add(d.unitId);
  if(!Number.isInteger(d.team)||d.team<0||d.team>=s.tribes.length||![d.x,d.z,d.since].every(Number.isFinite)||!Number.isFinite(d.radius)||d.radius<=0||d.radius>64||!Number.isInteger(d.leg)||d.leg<0||d.leg>=Math.max(GUARD_DUTY_RULES.patrolWaypoints,Array.isArray(d.route)?d.route.length:0))return false;
  if(d.route!==undefined&&(!Array.isArray(d.route)||d.route.length<2||d.route.length>GUARD_DUTY_RULES.maximumRoute||d.route.some((p:any)=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))))return false;
  if(d.kind==='tower'&&(!Number.isInteger(d.buildingId)||d.buildingId<0||d.buildingId>=s.nextId))return false;
  if(d.gate!==undefined&&(!Number.isSafeInteger(d.gate)||d.gate<0))return false;
  if(d.escortOf!==undefined&&(!Number.isInteger(d.escortOf)||d.escortOf<0||d.escortOf>=s.nextId))return false;
 }
 return true;
}
