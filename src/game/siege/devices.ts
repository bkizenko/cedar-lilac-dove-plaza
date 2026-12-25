/**
 * SIEGE1 sectional siege devices (MIL-07). A device is an ordered list of sections paid in real goods up front and built at a workshop
 * by the nearest adults, the one with the best building practice leading (practice banked for them; they are not locked to the job).
 * The forces layer supplies the numbers: deriveDevice gives a frame margin (capacity against load, forces/structure) and its four-word
 * state, which sets how well the device works; damage lowers capacity so a battered device is strained, then failing, and a device that
 * stays failing while worked breaks. Movement uses forces carryPace over real grade, surface and mud and the crew's own pace. A crew is
 * real people near the device; with too few of them it stops. SIEGE2: the rules bind every society alike (the AI only chooses); a device
 * follows a real route found by the navigation A* over the walk grid (obstacles, bridges rated for it, wheel-grade costs), paced by carryPace.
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
import {findPath} from '../navigation';
import {walkSlopeGrid,wheelSlopeGrid} from '../walkSlope';
import {carrierWalkGrid} from '../forces/bridges';
import {wheelGradeLimit} from '../forces/slope';
import {FORCES} from '../forces/rules';
import {SIEGE_RULES as R,DEVICE_DEFS,burns,deriveDevice,perform,sectionDef,type DeviceKind,type SectionCost} from './rules';
import {nearestLineTo} from './rail';
import {siegeGate} from './gates';
import {craftShop} from './riding';
import {emptySiegeState,type SiegeState,type SiegeDevice} from './state';

const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export type Note=(t:string,loud?:boolean)=>void;
export const FORT_TYPES=['palisade','stonewall','gate','watchtower'];
export const isLive=(d:SiegeDevice)=>d.phase!=='broken'&&d.hp>0;
export function windStrengthNow(g:Game){return g.state.forces?windNow(g.state).strength:.72;}
/** Derived stats of a device now: condition (hit points) and wind. */
export const statsOf=(g:Game,d:SiegeDevice)=>deriveDevice(d.kind,d.sections,d.maxHp>0?d.hp/d.maxHp:0,windStrengthNow(g));

function adult(g:Game,u:Unit,team:number){return u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner&&!u.boat&&!u.recalled&&!u.emergency;}
/** Who may crew a device, the same for every society: a free adult of it (worker or soldier) with no task, load or build in hand and not
 * serving another device. A society's own commander (the AI, or the player's selection) chooses who; only the player's pick is also
 * held to a quiet order, because a click must not pull people out of a fight. */
export function crewIssue(g:Game,u:Unit|undefined,team:number,commanded=false):string|null{
 if(!u||u.team!==team||u.hp<=0||u.prisoner||u.boat||u.recalled||u.emergency||isDependent(g,u)||u.type==='leader')return 'Every crew member must be a free adult of the society';
 if(hasTaskCommitment(u,'host')||u.jobLock&&u.host===undefined||u.carry||u.buildOrder)return 'Every crew member must be a free adult of the society';
 if(!commanded&&!['idle','hold','gather','move'].includes(u.order))return 'Every crew member must be a free adult of the society';
 return null;
}

/** What is short for this in the team's own stores, in plain words, or null. */
export function costIssue(g:Game,team:number,cost:SectionCost):string|null{
 const t=g.tribe(team),items=(t.items??{}) as Record<string,number>;
 if(t.wood<cost.wood||t.stone<cost.stone)return `Needs ${cost.wood} timber${cost.stone?` and ${cost.stone} stone`:''}`;
 if((t.iron||0)<(cost.iron??0))return `Needs ${cost.iron} iron`;if((t.copper||0)<(cost.copper??0))return `Needs ${cost.copper} copper`;
 for(const[k,n]of Object.entries(cost.items))if((items[k]||0)<n)return `Needs ${n} ${k}`;
 return null;
}
export function payCost(g:Game,team:number,cost:SectionCost){const t=g.tribe(team),items=(t.items??={}) as Record<string,number>;t.wood-=cost.wood;t.stone-=cost.stone;if(cost.iron)t.iron-=cost.iron;if(cost.copper)t.copper-=cost.copper;for(const[k,n]of Object.entries(cost.items))items[k]=(items[k]||0)-n;}
const CAP=(g:Game,team:number)=>{const s=g.state.siege!;return s.devices.filter(d=>d.team===team&&isLive(d)).length>=R.maxDevices/2?'Enough devices are already built or under way':s.devices.length>=R.maxDevices&&!s.devices.some(d=>!isLive(d))?'Too many devices':null;};
function begin(g:Game,team:number,kind:DeviceKind,at:{x:number;z:number},workplace:number,cost:SectionCost,site=false):SiegeDevice{
 const s=g.state.siege!,der=deriveDevice(kind,DEVICE_DEFS[kind].sections);if(s.devices.length>=R.maxDevices){const i=s.devices.findIndex(d=>!isLive(d));if(i>=0)s.devices.splice(i,1);}
 const d:SiegeDevice={id:g.id(),team,kind,sections:[...DEVICE_DEFS[kind].sections],workplace,phase:'building',x:at.x,z:at.z,hp:der.hp,maxHp:der.hp,progress:0,total:der.workSeconds,
  paid:{wood:cost.wood,stone:cost.stone,...(cost.iron?{iron:cost.iron}:{}),...(cost.copper?{copper:cost.copper}:{}),items:{...cost.items}},...(site?{site:{x:at.x,z:at.z}}:{}),crew:[],blocked:'',blockedFor:0,charge:0,failingFor:0,shots:0,impacts:0,createdAt:g.state.time};
 s.devices.push(d);return d;
}
/** Trees that stand near a camp, for a host that makes its means on the spot. */
export const SPOT={trees:80,hands:26} as const;
const timberNear=(g:Game,at:{x:number;z:number})=>g.state.trees.filter(t=>t.amount>0&&dist(t,at)<=SPOT.trees).sort((a,b)=>dist(a,at)-dist(b,at));
/** Why a host cannot make this before the town, or null. Timber comes from the trees there; cord and hides came with it from its own stores. */
export function spotIssue(g:Game,team:number,kind:DeviceKind,at:{x:number;z:number}):string|null{
 if(!g.state.siege)return 'Siege devices are not enabled in this world';const def=DEVICE_DEFS[kind];if(!def.onSpot)return `A ${def.name.toLowerCase()} has to be made at home`;
 const gate=siegeGate(g,team,def.gate);if(gate)return gate;const cap=CAP(g,team);if(cap)return cap;const cost=deriveDevice(kind,def.sections).cost;
 const short=costIssue(g,team,{...cost,wood:0});if(short)return short;let wood=0;for(const t of timberNear(g,at)){wood+=t.amount;if(wood>=cost.wood)return null;}return 'No timber stands near enough';
}
export function buildOnSpot(g:Game,team:number,kind:DeviceKind,at:{x:number;z:number}){
 const why=spotIssue(g,team,kind,at);if(why)return{accepted:false as const,reason:why};const cost=deriveDevice(kind,DEVICE_DEFS[kind].sections).cost;let left=cost.wood;
 for(const t of timberNear(g,at)){const n=Math.min(left,t.amount);t.amount-=n;left-=n;if(left<=0)break;}
 payCost(g,team,{...cost,wood:0});const d=begin(g,team,kind,at,0,cost,true);return{accepted:true as const,reason:`${DEVICE_DEFS[kind].name}: being made here`,id:d.id};
}
export function commissionIssue(g:Game,team:number,kind:DeviceKind,workplaceId:number):string|null{
 const s=g.state.siege;if(!s)return 'Siege devices are not enabled in this world';
 const def=DEVICE_DEFS[kind];if(!def)return 'Unknown device';
 const gate=siegeGate(g,team,def.gate);if(gate)return gate;
 const cap=CAP(g,team);if(cap)return cap;
 const b=craftShop(g,team,workplaceId);
 if(!b)return 'Needs a finished crafting shelter (workshop)';
 if(kind==='railGun'&&!nearestLineTo(g,b))return 'Needs a railway beside the workshop';
 return costIssue(g,team,deriveDevice(kind,def.sections).cost);
}
export function commissionDevice(g:Game,team:number,kind:DeviceKind,workplaceId:number){
 const why=commissionIssue(g,team,kind,workplaceId);if(why)return{accepted:false,reason:why};
 const b=craftShop(g,team,workplaceId)!,cost=deriveDevice(kind,DEVICE_DEFS[kind].sections).cost;payCost(g,team,cost);const d=begin(g,team,kind,b,b.id,cost);
 return{accepted:true,reason:`${DEVICE_DEFS[kind].name}: goods reserved at the workshop`,id:d.id};
}
/** An engine that stands ready on the ground with its people beside it and shot for a fight: for prepared fields (battleField.ts), never for a living village. Returns its id. */
export function placeEngine(g:Game,team:number,kind:DeviceKind,at:{x:number;z:number},crew:readonly Unit[]=[],shots=40):number{
 g.state.siege??=emptySiegeState(g.state.time);const def=DEVICE_DEFS[kind],d=begin(g,team,kind,at,0,deriveDevice(kind,def.sections).cost,true);d.phase='ready';d.progress=d.total;
 const t=g.tribe(team),items=(t.items??={}) as Record<string,number>;t.stone+=(R.effect.stonePerShot[kind]??0)*shots;t.iron+=(def.ammo?.iron??0)*shots;for(const[k,n]of Object.entries(def.ammo?.items??{}))items[k]=(items[k]||0)+n*shots;if(kind==='mine')items.gunpowder=(items.gunpowder||0)+(t.age>=5?R.effect.minePowder:0);
 crew.forEach((u,i)=>{const a=i/Math.max(1,crew.length)*Math.PI*2,p=g.nearestWalk(u,at.x+Math.cos(a)*2.4,at.z+Math.sin(a)*2.4);if(p){u.x=p.x;u.z=p.z;u.y=g.travelHeight(p.x,p.z);}u.order='hold';u.target=null;g.invalidateRoute(u);});
 return d.id;
}
/** Building work: nearby adults put in time; the best builder leads, up to R.device.helpers more help at full pace. */
export function tickBuilding(g:Game,s:SiegeState,dt:number,note:Note){
 for(const d of s.devices){
  if(d.phase!=='building')continue;
  const b=d.site??g.state.buildings.find(x=>x.id===d.workplace&&x.team===d.team&&x.hp>0);
  if(!b){d.blocked='The workshop is gone; the paid goods stay in the unfinished frame';continue;}
  // a host builds with its own fighters; a workshop with whoever works near it
  const hands=d.site?g.state.units.filter(u=>u.team===d.team&&u.hp>u.maxHp*.3&&!u.prisoner&&!u.boat&&u.type!=='leader'&&!isDependent(g,u)&&dist(u,b)<=SPOT.hands&&u.order!=='attack'&&!s.devices.some(o=>o.crew.includes(u.id))):g.state.units.filter(u=>adult(g,u,d.team)&&dist(u,b)<=R.device.buildReach&&(u.order!=='attack'));
  if(!hands.length){d.blocked='Waiting for a hand to work on it';d.makerId=undefined;continue;}
  const rank=(u:Unit)=>{const r=skillsEnabled(g)?unitRecord(u):undefined;return r?entryMastery(r,'building'):0;};
  hands.sort((a,b2)=>rank(b2)-rank(a)||a.id-b2.id);
  const crew=hands.slice(0,1+R.device.helpers*(d.site?2:1));d.makerId=crew[0].id;d.blocked='';
  let rate=0;for(let i=0;i<crew.length;i++){const sp=skillsEnabled(g)?unitSkillSpeed(g,crew[i],'building'):1;rate+=sp*(i===0?1:.6);recordPractice(g,crew[i],'building',dt);}
  d.progress=Math.min(d.total,d.progress+dt*rate);
  if(d.progress>=d.total){d.phase='ready';d.makerId=undefined;if(!d.site){d.x=b.x+3;d.z=b.z+3;}s.stats.devicesBuilt++;note(`${DEVICE_DEFS[d.kind].name} is ready`,d.team===0);}
 }
}

/** Frontage point on the attackers' side of a target, standing off by its footprint. */
export function frontage(from:{x:number;z:number},b:Building,kind:DeviceKind){
 const def=DEVICE_DEFS[kind],a=Math.atan2(from.x-b.x,from.z-b.z),foot=Math.max(b.w,b.d)/2;
 const gap=def.role==='missile'?Math.max(def.minRange+2,Math.min(def.range*.7,def.range-8)):def.role==='cover'?foot+7:def.role==='mine'?foot+R.effect.mineGap:foot+R.device.standoff;
 return{x:b.x+Math.sin(a)*gap,z:b.z+Math.cos(a)*gap};
}
export function targetOk(kind:DeviceKind,b:Building|undefined,team:number,g:Game){
 if(!b||b.hp<=0||!g.finished(b)||!g.isFoe(team,b.team))return false;const t=DEVICE_DEFS[kind].targets,type=b.raiderCamp?'townhall':b.type;if(kind==='ramp'&&b.crossing)return false;return t.includes('any')||t.includes(type as never);
}
export function deployIssue(g:Game,d:SiegeDevice|undefined,targetId:number,crewIds:number[],commanded=false):string|null{
 const s=g.state.siege;if(!s||!d||!isLive(d))return 'No such device';
 if(d.phase!=='ready')return d.phase==='building'?'Still being built':'Already deployed';
 const def=DEVICE_DEFS[d.kind],b=g.state.buildings.find(x=>x.id===targetId);
 if(!targetOk(d.kind,b,d.team,g))return `A ${def.name.toLowerCase()} needs an enemy ${def.targets.includes('any')?'building':def.targets.join(', ')}`;
 const ids=[...new Set(crewIds)];if(ids.length<def.minCrew||ids.length>def.maxCrew)return `Needs ${def.minCrew} to ${def.maxCrew} people`;
 for(const id of ids){const why=crewIssue(g,g.state.units.find(x=>x.id===id),d.team,commanded);if(why)return why;
  if(s.devices.some(o=>o!==d&&o.crew.includes(id)))return 'A crew member already serves another device';}
 const der=statsOf(g,d);if(der.state==='collapsed'||der.state==='failing')return 'The frame is too damaged to move';
 return null;
}
export function deployDevice(g:Game,id:number,targetId:number,crewIds:number[],commanded=false){
 const s=g.state.siege,d=s?.devices.find(x=>x.id===id),why=deployIssue(g,d,targetId,crewIds,commanded);if(why||!d)return{accepted:false,reason:why??'No such device'};
 const b=g.state.buildings.find(x=>x.id===targetId)!;d.crew=[...new Set(crewIds)];d.target=b.id;d.approach=frontage(d,b,d.kind);d.phase='moving';d.blocked='';d.blockedFor=0;d.charge=0;
 return{accepted:true,reason:`${DEVICE_DEFS[d.kind].name} on its way`};
}
export function releaseDevice(g:Game,d:SiegeDevice,why:string){d.crew=[];d.target=undefined;d.approach=undefined;d.phase=d.hp>0?'ready':'broken';d.charge=0;d.blocked=why;}

export function damageDevice(g:Game,s:SiegeState,d:SiegeDevice,amount:number,note:Note){
 if(!isLive(d)||!(amount>0))return;d.hp=Math.max(0,d.hp-amount);
 if(d.hp<=0){const mine=d.team===0||g.state.buildings.find(b=>b.id===d.target)?.team===0;d.phase='broken';d.crew=[];d.target=undefined;s.stats.devicesBroken++;note(`${DEVICE_DEFS[d.kind].name} is wrecked`,mine);}
}
export function crewOf(g:Game,d:SiegeDevice){return d.crew.map(id=>g.state.units.find(u=>u.id===id)).filter((u):u is Unit=>!!u&&u.hp>0&&u.team===d.team&&!u.prisoner);}

/** Speed of a device over the real ground: forces carry pace times the slowest crew member's pace. */
export function devicePace(g:Game,d:SiegeDevice,crew:Unit[],to:{x:number;z:number}){
 const def=DEVICE_DEFS[d.kind],der=statsOf(g,d);
 const load=Math.min(1,der.mass/(Math.max(1,crew.length)*R.device.loadPerCrew*3));
 const p=Math.max(FORCES.minimumPace,carryPace(load,grade(g,d.x,d.z,to.x,to.z),surfaceAt(g,d.x,d.z),wetness(g,d.x,d.z),def.carrier));
 return p*Math.min(...crew.map(u=>g.travelSpeed(u)))*.5*(def.haul??1)*perform(der.state);
}
/** Screens set up beside a person or an engine turn this share of what is shot at them. Not from behind. */
export function screenAt(g:Game,team:number,at:{x:number;z:number}):number{
 let c=0;for(const o of g.state.siege?.devices??[])if(o.team===team&&o.phase==='engaged'&&DEVICE_DEFS[o.kind].role==='cover'&&dist(o,at)<=6)c=Math.max(c,statsOf(g,o).cover);return c;
}
export function coverOf(g:Game,u:Unit):number{
 let c=screenAt(g,u.team,u);for(const o of g.state.siege?.devices??[])if(o.team===u.team&&(o.phase==='engaged'||o.phase==='moving')&&o.crew.includes(u.id)){if(o.kind==='mine'&&o.phase==='engaged')return .9;c=Math.max(c,statsOf(g,o).cover);}
 return Math.min(.9,c);
}
const dry=(g:Game,x:number,z:number)=>g.height(x,z)>g.waterAt(x,z)+.3;

/** A device's route: waypoints from the shared A* over the walk grid. Derived (not saved); rebuilt after a load or when the ground changes. */
type Route={key:string;pts:{x:number;z:number}[];i:number;at:number;fail:boolean};
const routes=new WeakMap<Game,Map<number,Route>>();
function walkGridFor(g:Game,d:SiegeDevice,lead:Unit){
 const pseudo={...lead,siegeRamId:d.kind==='ladder'?undefined:d.id,haulage:undefined,draftCart:undefined} as Unit;
 return carrierWalkGrid(g,pseudo)??g.walk;
}
function nearestWalk(grid:Uint8Array,W:number,i:number,reach=4){
 if(grid[i])return i;const x0=i%W,z0=Math.floor(i/W);let best=-1,bd=1e9;
 for(let dz=-reach;dz<=reach;dz++)for(let dx=-reach;dx<=reach;dx++){const x=x0+dx,z=z0+dz;if(x<0||z<0||x>=W||z>=W)continue;const n=z*W+x,dd=dx*dx+dz*dz;if(grid[n]&&dd<bd){bd=dd;best=n;}}
 return best;
}
/** The device's route to a point, over the same grid, slope costs, bridge ratings and obstacles that people and carts use (null: no way). */
export function planDeviceRoute(g:Game,d:SiegeDevice,lead:Unit,to:{x:number;z:number}):{x:number;z:number}[]|null{
 const W=g.walkW,half=g.world.size/2,cell=g.world.size/W,grid=walkGridFor(g,d,lead);
 const at=(x:number,z:number)=>Math.max(0,Math.min(W-1,Math.floor((z+half)/cell)))*W+Math.max(0,Math.min(W-1,Math.floor((x+half)/cell)));
 const start=nearestWalk(grid,W,at(d.x,d.z)),goal=nearestWalk(grid,W,at(to.x,to.z));if(start<0||goal<0)return null;
 const slope=g.state.forces?wheelSlopeGrid(g,W,wheelGradeLimit(DEVICE_DEFS[d.kind].carrier)):walkSlopeGrid(g,W);
 const path=findPath(grid,W,start,goal,R.route.budget,slope)??findPath(grid,W,start,goal,R.route.budget);if(!path)return null;
 const pts=path.map(n=>({x:-half+((n%W)+.5)*cell,z:-half+(Math.floor(n/W)+.5)*cell}));
 if(g.walkable(to.x,to.z))pts.push({x:to.x,z:to.z});return pts;
}
export function routeOf(g:Game,d:SiegeDevice){return routes.get(g)?.get(d.id);}
function followRoute(g:Game,d:SiegeDevice,crew:Unit[],ap:{x:number;z:number},dt:number){
 let m=routes.get(g);if(!m){m=new Map();routes.set(g,m);}
 const key=`${g.navigationRevision()}|${Math.round(ap.x/R.route.goalSlack)}|${Math.round(ap.z/R.route.goalSlack)}`;
 let r=m.get(d.id);
 if(!r||r.key!==key||g.state.time-r.at>=R.route.replanSeconds&&(r.fail||r.i>=r.pts.length)){
  const lead=[...crew].sort((a,b)=>dist(a,d)-dist(b,d)||a.id-b.id)[0],pts=planDeviceRoute(g,d,lead,ap);
  r={key,pts:pts??[],i:0,at:g.state.time,fail:!pts};m.set(d.id,r);
 }
 if(r.fail){d.blockedFor+=dt;d.blocked='No way round to the target';return false;}
 const lead=crew[0];void lead;
 let budget=Infinity,moved=false;
 while(r.i<r.pts.length){
  const w=r.pts[r.i],gap=dist(d,w);
  if(gap<=R.route.arrive){r.i++;continue;}
  if(budget===Infinity){
   const pace=devicePace(g,d,crew,w);budget=pace*dt;
   if(!(pace>0)){d.blockedFor+=dt;d.blocked='Too steep or soft to haul';return false;}
  }
  const step=Math.min(gap,budget),nx=d.x+(w.x-d.x)*step/gap,nz=d.z+(w.z-d.z)*step/gap;
  if(!dry(g,nx,nz)){d.blockedFor+=dt;d.blocked='Water or marsh blocks the way';m.delete(d.id);return false;}
  d.x=nx;d.z=nz;budget-=step;moved=true;if(step>=gap)r.i++;if(budget<=1e-6)break;
 }
 if(moved){d.blocked='';d.blockedFor=0;}
 else if(r.i>=r.pts.length){d.blockedFor+=dt;d.blocked='The way ends short of the target';}
 return moved;
}

/** Moves crew and device; returns true while the device is travelling. */
export function stepDevice(g:Game,s:SiegeState,d:SiegeDevice,dt:number,note:Note){
 const crew=crewOf(g,d),def=DEVICE_DEFS[d.kind],b=g.state.buildings.find(x=>x.id===d.target);
 d.crew=crew.map(u=>u.id);
 if(!targetOk(d.kind,b,d.team,g)){releaseDevice(g,d,'The target is gone or no longer an enemy');return;}
 if(crew.length<def.minCrew){releaseDevice(g,d,'Too few of the crew remain');return;}
 if(d.kind==='railGun'){if(dist(d,b!)>def.range){releaseDevice(g,d,'Out of range: lay the line nearer');return;}for(const u of crew){if(dist(u,d)>R.device.crewRadius*1.6){u.order='move';u.tx=d.x;u.tz=d.z;u.node=null;u.target=null;}else u.order='hold';}d.phase='engaged';return;}
 const near=crew.filter(u=>dist(u,d)<=R.device.crewRadius*2.5);
 // steer the crew: they stand at the device, or hold on it when they are there
 for(const u of crew){if(dist(u,d)>R.device.crewRadius){u.order='move';u.tx=d.x;u.tz=d.z;u.node=null;u.target=null;if(u.host!==undefined)u.stationOnArrival=true;/* straight to the engine, not after whoever shows himself on the wall */}else{u.order='hold';u.workReason=`Working the ${def.name.toLowerCase()}`;}}
 const ap=d.approach=frontage(d,b!,d.kind),gap=dist(d,ap),reach=def.role==='missile'?1.5:R.device.standoff*.8,cellM=g.world.size/g.walkW;
 // a blocked frontage cell (the target's own footprint) still counts as arrived within two cells of it once the route is walked
 const r=routeOf(g,d),done=r&&!r.fail&&r.i>=r.pts.length&&gap<=Math.max(reach,cellM*2.2);
 if(gap>reach&&!done){
  d.phase='moving';d.charge=0;
  if(near.length<Math.ceil(crew.length*.6))return;
  followRoute(g,d,crew,ap,dt);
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
/** Brands on wood, and engines left alone among the enemy. */
export function fateOfDevices(g:Game,s:SiegeState,dt:number,note:Note){
 for(const d of s.devices){
  if(!isLive(d)||d.phase==='building')continue;
  if(d.fire){d.fire=Math.max(0,d.fire-dt*(1+.5*crewOf(g,d).length));damageDevice(g,s,d,d.maxHp*R.fire.share*dt,note);if(!d.fire||!isLive(d))delete d.fire;if(!isLive(d))continue;}
  if(d.crew.length)continue;let enemy=-1,own=false;
  for(const u of g.state.units){if(u.hp<=0||u.prisoner||u.type==='worker'&&!u.militia)continue;const q=dist(u,d);if(u.team===d.team&&q<=R.capture.clear){own=true;break;}if(u.team!==3&&q<=R.capture.near&&g.isFoe(u.team,d.team))enemy=u.team;}
  if(own||enemy<0){delete d.lost;continue;}d.lost=(d.lost??0)+dt;if(d.lost<R.capture.seconds)continue;
  const was=d.team;d.team=enemy;d.phase='ready';d.target=undefined;delete d.lost;delete d.site;note(`${g.tribe(enemy)?.name??'They'} took a ${DEVICE_DEFS[d.kind].name.toLowerCase()} from ${g.tribe(was)?.name??'the enemy'}`,enemy===0||was===0);
 }
}
/** A brand thrown at wood: hides and wet weather turn most of them. */
export function brand(g:Game,d:SiegeDevice,roll:number,throwers:number,cover:number){
 if(d.fire||!burns(d.kind)||(g.state.forces?.wet??0)>R.fire.wet||roll>=R.fire.chance*Math.min(4,throwers)*(1-cover))return false;d.fire=R.fire.seconds;return true;
}
export const sectionNames=(d:SiegeDevice)=>d.sections.map(id=>sectionDef(id)?.name??id);
