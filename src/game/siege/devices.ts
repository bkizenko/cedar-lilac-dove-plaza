/**
 * SIEGE1 sectional siege devices (MIL-07). A device is an ordered list of sections paid in real goods up front and built at a workshop
 * by the nearest adults, the one with the best building practice leading (practice banked for them; they are not locked to the job).
 * The forces layer supplies the numbers: deriveDevice gives a frame margin (capacity against load, forces/structure) and its four-word
 * state, which sets how well the device works; damage lowers capacity so a battered device is strained, then failing, and a device that
 * stays failing while worked breaks. Movement uses forces carryPace over real grade, surface and mud and the crew's own pace. A crew is
 * real people near the device; with too few of them it stops. No pathfinding: a device walks straight and stops at water.
 */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {skillsEnabled,unitRecord,recordPractice,unitSkillSpeed} from '../skillRuntime';
import {entryMastery} from '../skills';
import {isDependent} from '../settlement';
import {hasTaskCommitment} from '../workCommitments';
import {carryPace} from '../forces/load';
import {grade} from '../forces/slope';
import {wetness} from '../forces/ground';
import {surfaceAt} from '../forces/pace';
import {windNow} from '../wind';
import {SIEGE_RULES as R,DEVICE_DEFS,deriveDevice,perform,sectionDef,type DeviceKind} from './rules';
import {siegeGate} from './gates';
import type {SiegeState,SiegeDevice} from './state';

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export type Note=(t:string,loud?:boolean)=>void;
export const FORT_TYPES=['palisade','stonewall','gate','watchtower'];
export const isLive=(d:SiegeDevice)=>d.phase!=='broken'&&d.hp>0;
export function windStrengthNow(g:Game){return g.state.forces?windNow(g.state).strength:.72;}
/** Derived stats of a device now: condition (hit points) and wind. */
export const statsOf=(g:Game,d:SiegeDevice)=>deriveDevice(d.kind,d.sections,d.maxHp>0?d.hp/d.maxHp:0,windStrengthNow(g));

function adult(g:Game,u:Unit,team:number){return u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner&&!u.boat&&!u.recalled&&!u.emergency;}
const freeish=(g:Game,u:Unit,team:number)=>adult(g,u,team)&&!hasTaskCommitment(u)&&!u.jobLock&&!u.carry&&!u.buildOrder&&['idle','hold','gather','move'].includes(u.order);

export function commissionIssue(g:Game,team:number,kind:DeviceKind,workplaceId:number):string|null{
 const s=g.state.siege;if(!s)return 'Siege devices are not enabled in this world';
 const def=DEVICE_DEFS[kind];if(!def)return 'Unknown device';
 const gate=siegeGate(g,team,def.gate);if(gate)return gate;
 if(s.devices.filter(d=>d.team===team&&isLive(d)).length>=(team===0?R.maxDevices/2:R.rival.maxDevices))return 'Enough devices are already built or under way';
 if(s.devices.length>=R.maxDevices&&!s.devices.some(d=>!isLive(d)))return 'Too many devices';
 const b=g.state.buildings.find(x=>x.id===workplaceId&&x.team===team&&x.hp>0&&g.finished(x)&&(x.type==='workshop'||team!==0&&x.type==='townhall'));
 if(!b)return 'Needs a finished crafting shelter (workshop)';
 const cost=deriveDevice(kind,def.sections).cost,t=g.tribe(team),items=t.items??{};
 if(t.wood<cost.wood||t.stone<cost.stone)return `Needs ${cost.wood} timber${cost.stone?` and ${cost.stone} stone`:''}`;
 for(const[k,n]of Object.entries(cost.items))if((items[k as keyof typeof items]||0)<n)return `Needs ${n} ${k}`;
 return null;
}
export function commissionDevice(g:Game,team:number,kind:DeviceKind,workplaceId:number){
 const why=commissionIssue(g,team,kind,workplaceId);if(why)return{accepted:false,reason:why};
 const s=g.state.siege!,b=g.state.buildings.find(x=>x.id===workplaceId)!,der=deriveDevice(kind,DEVICE_DEFS[kind].sections),t=g.tribe(team),items=(t.items??={}) as Record<string,number>;
 t.wood-=der.cost.wood;t.stone-=der.cost.stone;for(const[k,n]of Object.entries(der.cost.items))items[k]=(items[k]||0)-n;
 if(s.devices.length>=R.maxDevices){const i=s.devices.findIndex(d=>!isLive(d));if(i>=0)s.devices.splice(i,1);}
 const d:SiegeDevice={id:g.id(),team,kind,sections:[...DEVICE_DEFS[kind].sections],workplace:b.id,phase:'building',x:b.x,z:b.z,hp:der.hp,maxHp:der.hp,progress:0,total:der.workSeconds,
  paid:{wood:der.cost.wood,stone:der.cost.stone,items:{...der.cost.items}},crew:[],blocked:'',blockedFor:0,charge:0,failingFor:0,shots:0,impacts:0,createdAt:g.state.time};
 s.devices.push(d);return{accepted:true,reason:`${DEVICE_DEFS[kind].name}: goods reserved at the workshop`,id:d.id};
}
/** Building work: nearby adults put in time; the best builder leads, up to R.device.helpers more help at full pace. */
export function tickBuilding(g:Game,s:SiegeState,dt:number,note:Note){
 for(const d of s.devices){
  if(d.phase!=='building')continue;
  const b=g.state.buildings.find(x=>x.id===d.workplace&&x.team===d.team&&x.hp>0);
  if(!b){d.blocked='The workshop is gone; the paid goods stay in the unfinished frame';continue;}
  const hands=g.state.units.filter(u=>adult(g,u,d.team)&&dist(u,b)<=R.device.buildReach&&(u.order!=='attack'));
  if(!hands.length){d.blocked='Waiting for a hand to work on it';d.makerId=undefined;continue;}
  const rank=(u:Unit)=>{const r=skillsEnabled(g)?unitRecord(u):undefined;return r?entryMastery(r,'building'):0;};
  hands.sort((a,b2)=>rank(b2)-rank(a)||a.id-b2.id);
  const crew=hands.slice(0,1+R.device.helpers);d.makerId=crew[0].id;d.blocked='';
  let rate=0;for(let i=0;i<crew.length;i++){const sp=skillsEnabled(g)?unitSkillSpeed(g,crew[i],'building'):1;rate+=sp*(i===0?1:.6);recordPractice(g,crew[i],'building',dt);}
  d.progress=Math.min(d.total,d.progress+dt*rate);
  if(d.progress>=d.total){d.phase='ready';d.makerId=undefined;d.x=b.x+3;d.z=b.z+3;s.stats.devicesBuilt++;note(`${DEVICE_DEFS[d.kind].name} is ready`,d.team===0);}
 }
}

/** Frontage point on the attackers' side of a target, standing off by its footprint. */
export function frontage(from:{x:number;z:number},b:Building,kind:DeviceKind){
 const def=DEVICE_DEFS[kind],a=Math.atan2(from.x-b.x,from.z-b.z),foot=Math.max(b.w,b.d)/2;
 const gap=def.role==='missile'?Math.max(def.minRange+2,Math.min(def.range*.7,def.range-8)):foot+R.device.standoff;
 return{x:b.x+Math.sin(a)*gap,z:b.z+Math.cos(a)*gap};
}
export function targetOk(kind:DeviceKind,b:Building|undefined,team:number,g:Game){
 if(!b||b.hp<=0||!g.finished(b)||!g.isFoe(team,b.team))return false;const t=DEVICE_DEFS[kind].targets;return t.includes('any')||t.includes(b.type as never);
}
export function deployIssue(g:Game,d:SiegeDevice|undefined,targetId:number,crewIds:number[]):string|null{
 const s=g.state.siege;if(!s||!d||!isLive(d))return 'No such device';
 if(d.phase!=='ready')return d.phase==='building'?'Still being built':'Already deployed';
 const def=DEVICE_DEFS[d.kind],b=g.state.buildings.find(x=>x.id===targetId);
 if(!targetOk(d.kind,b,d.team,g))return `A ${def.name.toLowerCase()} needs an enemy ${def.targets.includes('any')?'building':def.targets.join(', ')}`;
 const ids=[...new Set(crewIds)];if(ids.length<def.minCrew||ids.length>def.maxCrew)return `Needs ${def.minCrew} to ${def.maxCrew} people`;
 for(const id of ids){const u=g.state.units.find(x=>x.id===id);if(!u||!(d.team===0?freeish(g,u,d.team):adult(g,u,d.team)||u.team===d.team&&u.hp>0))return 'Every crew member must be a free adult of the society';
  if(s.devices.some(o=>o!==d&&o.crew.includes(id)))return 'A crew member already serves another device';}
 const der=statsOf(g,d);if(der.state==='collapsed'||der.state==='failing')return 'The frame is too damaged to move';
 return null;
}
export function deployDevice(g:Game,id:number,targetId:number,crewIds:number[]){
 const s=g.state.siege,d=s?.devices.find(x=>x.id===id),why=deployIssue(g,d,targetId,crewIds);if(why||!d)return{accepted:false,reason:why??'No such device'};
 const b=g.state.buildings.find(x=>x.id===targetId)!;d.crew=[...new Set(crewIds)];d.target=b.id;d.approach=frontage(d,b,d.kind);d.phase='moving';d.blocked='';d.blockedFor=0;d.charge=0;
 return{accepted:true,reason:`${DEVICE_DEFS[d.kind].name} on its way`};
}
export function releaseDevice(g:Game,d:SiegeDevice,why:string){d.crew=[];d.target=undefined;d.approach=undefined;d.phase=d.hp>0?'ready':'broken';d.charge=0;d.blocked=why;}

export function damageDevice(g:Game,s:SiegeState,d:SiegeDevice,amount:number,note:Note){
 if(!isLive(d)||!(amount>0))return;d.hp=Math.max(0,d.hp-amount);
 if(d.hp<=0){d.phase='broken';d.crew=[];d.target=undefined;s.stats.devicesBroken++;note(`${DEVICE_DEFS[d.kind].name} is wrecked`,d.team===0||true);}
}
export function crewOf(g:Game,d:SiegeDevice){return d.crew.map(id=>g.state.units.find(u=>u.id===id)).filter((u):u is Unit=>!!u&&u.hp>0&&u.team===d.team&&!u.prisoner);}

/** Speed of a device over the real ground: forces carry pace times the slowest crew member's pace. */
export function devicePace(g:Game,d:SiegeDevice,crew:Unit[],to:{x:number;z:number}){
 const def=DEVICE_DEFS[d.kind],der=statsOf(g,d);
 const load=Math.min(1,der.mass/(Math.max(1,crew.length)*R.device.loadPerCrew*3));
 const p=carryPace(load,grade(g,d.x,d.z,to.x,to.z),surfaceAt(g,d.x,d.z),wetness(g,d.x,d.z),def.carrier);
 return p*Math.min(...crew.map(u=>g.travelSpeed(u)))*.5*perform(der.state);
}
const dry=(g:Game,x:number,z:number)=>g.height(x,z)>g.waterAt(x,z)+.3;

/** Moves crew and device; returns true while the device is travelling. */
export function stepDevice(g:Game,s:SiegeState,d:SiegeDevice,dt:number,note:Note){
 const crew=crewOf(g,d),def=DEVICE_DEFS[d.kind],b=g.state.buildings.find(x=>x.id===d.target);
 d.crew=crew.map(u=>u.id);
 if(!targetOk(d.kind,b,d.team,g)){releaseDevice(g,d,'The target is gone or no longer an enemy');return;}
 if(crew.length<def.minCrew){releaseDevice(g,d,'Too few of the crew remain');return;}
 const near=crew.filter(u=>dist(u,d)<=R.device.crewRadius*2.5);
 // steer the crew: they stand at the device, or hold on it when they are there
 for(const u of crew){if(dist(u,d)>R.device.crewRadius){u.order='move';u.tx=d.x;u.tz=d.z;u.node=null;u.target=null;}else{u.order='hold';u.workReason=`Working the ${def.name.toLowerCase()}`;}}
 const ap=d.approach=frontage(d,b!,d.kind),gap=dist(d,ap),reach=def.role==='missile'?1.5:R.device.standoff*.8;
 if(gap>reach){
  d.phase='moving';d.charge=0;
  if(near.length<Math.ceil(crew.length*.6))return;
  const pace=devicePace(g,d,crew,ap),step=Math.min(gap,pace*dt);
  if(!(pace>0)){d.blockedFor+=dt;d.blocked='Too steep or soft to haul';}
  else{const nx=d.x+(ap.x-d.x)*step/gap,nz=d.z+(ap.z-d.z)*step/gap;
   if(!dry(g,nx,nz)){d.blockedFor+=dt;d.blocked='Water or marsh blocks the way';}else{d.x=nx;d.z=nz;d.blocked='';d.blockedFor=0;}}
  if(d.blockedFor>=R.device.blockedGiveUp)releaseDevice(g,d,d.blocked||'Blocked too long');
  return;
 }
 d.phase='engaged';
}
/** Wear and structural failure while engaged: a failing frame that stays so breaks. */
export function wearDevice(g:Game,s:SiegeState,d:SiegeDevice,dt:number,note:Note){
 if(d.phase!=='engaged'&&d.phase!=='moving')return;
 const der=statsOf(g,d);
 damageDevice(g,s,d,d.maxHp*R.device.wearPerSecond*dt*(g.state.weather==='storm'?2:1),note);
 if(der.state==='failing'||der.state==='collapsed'){d.failingFor+=dt;if(der.state==='collapsed'||d.failingFor>=R.device.failingBreakSeconds){damageDevice(g,s,d,d.maxHp,note);}}
 else d.failingFor=Math.max(0,d.failingFor-dt);
}
export const sectionNames=(d:SiegeDevice)=>d.sections.map(id=>sectionDef(id)?.name??id);
