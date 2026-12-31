import type {Game} from './sim';
import type {BowLaunch,Unit} from './types';
import {hasShield} from './arms/shields';
import {UNITS} from './constants';
import {bodyArmor} from './armor';
import {isRouted} from './battleState';
import {bowStrikeFacts,moments,strikeFacts} from './strike';
import {BATTLE_RULES} from './battleRules';
import {combatLevel} from './warfare';
import {toolBite} from './toolWeapons';
import {hurried} from './looseBody';
import {dressing,facingOfRanks,placeOf,tickRanks} from './heldRanks';
import {companySize} from './combatTuning';
import {combinedMatchup,roleOfType,type CombatFacts,type Matchup,type StrikeFacts} from './combatCounters';
import {auraOver,commanderMatchup,commanderOf,commanderPace} from './commanders';
import {PRACTICE,practiceIn,keepsShape,HORSE_ROOM,FORMATION_PROFILES,FORMATION_RULES,companySlots,formationSlots,rotateSlot,validFormationKind,type FormationKind,type Slot} from './formations';
/** Combat doctrine switch plus formation groups. Absent state means the legacy combat rules, so old saves are unchanged. */
export type CombatDoctrine={version:1;counters:boolean;formations:boolean;guardDuty:boolean;raidReports:boolean;transit:boolean;preferred:FormationKind;/** reason -> hits, bounded, so the interface can say why fights went as they did */tally:Record<string,number>};
export type FormationGroup={id:number;team:number;kind:FormationKind;memberIds:number[];commanderId?:number;facing:number;cohesion:number;morale:number;casualties:number;createdAt:number;/** told to look this way whatever the way there */front?:number};
type DoctrineState={combatDoctrine?:CombatDoctrine;formations?:FormationGroup[]};
const st=(g:Game)=>g.state as Game['state']&DoctrineState;
export const DOCTRINE_RULES={version:1,tallyKeys:48,maximumGroups:FORMATION_RULES.maximumGroups} as const;
export const doctrineOf=(g:Game)=>st(g).combatDoctrine;
export function enableCombatDoctrine(g:Game,flags:Partial<Omit<CombatDoctrine,'version'|'tally'>>={}){
 const s=st(g),d=s.combatDoctrine??={version:1,counters:true,formations:true,guardDuty:true,raidReports:true,transit:true,preferred:'line',tally:{}};
 Object.assign(d,flags);return d;
}
/** The player has called out a shape himself. */
const chosen=new WeakSet<Game>();
export function setPreferredFormation(g:Game,kind:FormationKind){chosen.add(g);const d=doctrineOf(g);if(!d||!validFormationKind(kind))return false;d.preferred=kind;return true;}
const groups=(g:Game)=>st(g).formations??=[];
const indexes=new WeakMap<FormationGroup[],{n:number;byUnit:Map<number,FormationGroup>}>();
function index(g:Game){
 const list=groups(g);let ix=indexes.get(list);
 if(!ix||ix.n!==list.length){ix={n:list.length,byUnit:new Map()};for(const gr of list)for(const id of gr.memberIds)ix.byUnit.set(id,gr);indexes.set(list,ix);}
 return ix;
}
const reindex=(g:Game)=>indexes.delete(groups(g));
export function formationOf(g:Game,u:Unit):FormationGroup|undefined{const s=st(g);if(!s.combatDoctrine?.formations||!s.formations?.length)return undefined;return index(g).byUnit.get(u.id);}
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const PRIORITY:Record<string,number>={blade:0,warden:0,spear:1,mounted:2,skirmisher:3,archer:4,civilian:5,commander:6};
// Pre-Classical spear recruits remain workers in the population model, but
// retain the actual trained weapon reach. Do not grant a spear counter to bare militia.
export function unitCombatRole(u:Unit){
 return u.type==='worker'&&u.militia&&u.range===UNITS.spearman.range? 'spear' : roleOfType(u.type);
}
const standsBehind=(u:Unit)=>u.range>=8||u.type==='leader'||u.type==='warden';
const isCommander=(u:Unit)=>u.type==='leader'||u.type==='warden';
/** Called by issueMove/issueAttack/marchMilitary through slotOffsets. Returns world offsets aligned with `units`, or undefined to keep legacy spacing. */
/** Only trained, organised groups form up: most members are soldiers or drilled militia. Raiding parties never do, and neither does a group caught by an enemy at night. */
export function mayFormUp(g:Game,units:readonly Unit[],raiding=false,cx?:number,cz?:number){
 if(raiding||!units.length||units.some(u=>u.pillage>=0||u.massRaidTarget!==undefined))return false;
 const trained=units.filter(u=>u.type!=='worker'||(u.combatXP||0)>=10).length;
 if(trained*4<units.length*3)return false;
 if(g.clockState().period==='Night'){
  const x=cx??units.reduce((n,u)=>n+u.x,0)/units.length,z=cz??units.reduce((n,u)=>n+u.z,0)/units.length,team=units[0].team;
  if(g.state.units.some(e=>e.hp>0&&e.team!==team&&g.isFoe(team,e.team)&&Math.hypot(e.x-x,e.z-z)<50))return false;
 }
 return true;
}
/** The formation a sensible commander picks for these fighters against those. */
export function suitedFormation(mine:readonly Unit[],foes:readonly Unit[],odds=1):FormationKind{
 const share=(list:readonly Unit[],...roles:string[])=>list.length?list.filter(u=>roles.includes(unitCombatRole(u))).length/list.length:0;
 if(share(foes,'artillery')>0||share(foes,'gun')>=.25)return 'loose';
 if(share(foes,'archer')<.34&&share(mine,'spear')>=.6&&mine.reduce((n,u)=>n+practiceIn(u,'phalanx'),0)>=.3*mine.length)return 'phalanx';
 if(share(foes,'archer')>=.34||share(foes,'mounted')>=.34)return 'shieldWall';
 if(share(mine,'mounted')>=.5||odds>=1.8)return 'wedge';
 return share(mine,'archer','gun')>=.34||odds>=1?'line':'shieldWall';
}
/** Into a wedge everyone goes to a near place, the foot before the shooters, and those who have seen most fights at its point. */
function nearestPlaces(order:{u:Unit;i:number}[],slots:readonly Slot[],facing:number,cx:number,cz:number){
 const at=slots.map(s=>rotateSlot(s,facing)),mx=at.reduce((n,o)=>n+o.ox,0)/at.length,mz=at.reduce((n,o)=>n+o.oz,0)/at.length;
 for(const back of [false,true]){
  const ks=order.map((_,k)=>k).filter(k=>standsBehind(order[k].u)===back),free=ks.map(k=>order[k]);
  for(const k of ks){let best=0,low=Infinity;free.forEach((o,j)=>{const d=Math.hypot(o.u.x-cx-at[k].ox+mx,o.u.z-cz-at[k].oz+mz)-(k<6?combatLevel(o.u)*2:0);if(d<low){low=d;best=j;}});order[k]=free.splice(best,1)[0];}
 }
}
export function assignFormation(g:Game,units:Unit[],x:number,z:number,raiding=false,tactic?:FormationKind,/** already marching in ranks and only changing them */reform=false,/** look this way whatever the way there */front?:number):Slot[]|undefined{
 const s=st(g),d=s.combatDoctrine;
 if(!d?.formations||units.length<FORMATION_RULES.minimumMembers||units.length>FORMATION_RULES.maximumMembers)return undefined;
 const team=units[0].team;if(units.some(u=>u.team!==team||u.hp<=0))return undefined;
 let cx=0,cz=0;for(const u of units){cx+=u.x;cz+=u.z;}cx/=units.length;cz/=units.length;
 if(!reform&&!mayFormUp(g,units,raiding,cx,cz))return undefined;
 const facing=front??Math.atan2(x-cx,z-cz),asked=tactic??shapeOf(g,units),kind:FormationKind=tactic===undefined&&(asked==='line'||asked==='shieldWall'||asked==='phalanx')&&units.every(u=>unitCombatRole(u)==='mounted')?chosen.has(g)&&units[0]?.team===0?'line':'wedge':asked; // riders have no shield wall: of themselves they ride in a wedge, but the player's word goes

 // Front rank first: heavy foot, spears, riders, then shooters and the commander at the back.
 const order=units.map((u,i)=>({u,i})).sort((a,b)=>(isCommander(a.u)?6:PRIORITY[unitCombatRole(a.u)]??5)-(isCommander(b.u)?6:PRIORITY[unitCombatRole(b.u)]??5)||a.u.id-b.u.id);
 const id=g.id(),slots=companySlots(kind,order.filter(o=>!standsBehind(o.u)).length,order.filter(o=>standsBehind(o.u)).length,id,units.filter(u=>unitCombatRole(u)==='mounted').length*2>units.length?HORSE_ROOM:1),out:Slot[]=new Array(units.length);
 // Slots are centre-out, but a line already in position may have spawned
 // left-to-right. Within each troop class keep neighbours in lateral order.
 // Otherwise an intact front loses cohesion merely because of unit IDs.
 const lateral=(u:Unit)=>(u.x-cx)*Math.cos(facing)-(u.z-cz)*Math.sin(facing);
 for(let start=0;start<order.length&&(kind==='line'||kind==='shieldWall'||kind==='phalanx');){
  let end=start+1;
  while(end<order.length&&unitCombatRole(order[end].u)===unitCombatRole(order[start].u))end++;
  const section=order.slice(start,end).sort((a,b)=>lateral(a.u)-lateral(b.u)||a.u.id-b.u.id);
  const slotOrder=section.map((_,i)=>start+i).sort((a,b)=>slots[a].ox-slots[b].ox||a-b);
  slotOrder.forEach((slot,i)=>{order[slot]=section[i];});
  start=end;
 }
 if(kind==='wedge')nearestPlaces(order,slots,facing,cx,cz);
 // The leader walks at the head, and stands in the middle of the front.
 {const head=leaderAmong(g,units),k=order.findIndex(o=>o.u===head);if(k>=0){const top=Math.max(...slots.map(s=>s.oz));let at=0,low=Infinity;slots.forEach((s,i)=>{const q=Math.abs(s.ox)+(top-s.oz)*9;if(q<low){low=q;at=i;}});[order[at],order[k]]=[order[k],order[at]];}}
 order.forEach((o,k)=>{out[o.i]=rotateSlot(slots[k],facing);});
 const taken=new Set(units.map(u=>u.id)),list=groups(g);
 for(const gr of list)gr.memberIds=gr.memberIds.filter(m=>!taken.has(m));
 st(g).formations=list.filter(gr=>gr.memberIds.length>=2);
 const next=st(g).formations!;
 if(next.length>=DOCTRINE_RULES.maximumGroups)next.shift();
 const commander=order.find(o=>isCommander(o.u))?.u;
 next.push({id,team,kind,memberIds:order.map(o=>o.u.id),...(commander?{commanderId:commander.id}:{}),facing,cohesion:.55+.3*drilled(units),morale:FORMATION_RULES.startMorale,casualties:0,createdAt:g.state.time,...(front!==undefined&&!raiding?{front}:{})});
 reindex(g);return out;
}
/** Packed companies walk in column; all others in the shape their people were told. */
export const shapeOf=(g:Game,units:readonly Unit[]):FormationKind=>{let packed=0,led=0;for(const u of units){const c=commanderOf(g,u.id);if(c){led++;if(c.packed!==undefined)packed++;}}return packed*2>units.length||packed>0&&packed===led?'column':doctrineOf(g)?.preferred??'line';};
/** Companies stay together: each under its own leader, those without one filling up where there is room. */
function byCompany(g:Game,units:readonly Unit[],size:number):Unit[][]|undefined{
 const by=new Map<number,Unit[]>(),free:Unit[]=[];
 for(const u of units){const c=commanderOf(g,u.id);if(!c){free.push(u);continue;}const l=by.get(c.id);if(l)l.push(u);else by.set(c.id,[u]);}
 const parts:Unit[][]=[];for(const l of by.values())if(l.length>=8&&l.length<=size)parts.push(l);else free.push(...l);
 if(!parts.length)return undefined;
 for(const u of free){let to:Unit[]|undefined,d=Infinity;for(const p of parts){if(p.length>=size)continue;const q=dist(u,p[0])+p.length*.2;if(q<d){d=q;to=p;}}if(to)to.push(u);else parts.push([u]);}
 return parts;
}
/** Any number of people in ranks. Up to one company this is a formation as before; a larger host stands as several side by side,
 * each with its own share of foot and its own shooters behind. */
export function assignCompanies(g:Game,units:Unit[],x:number,z:number,tactic?:FormationKind,reform=false,raiding=false,/** look this way; x and z are then the middle of the front */front?:number):Slot[]|undefined{
 const horse=units.filter(u=>unitCombatRole(u)==='mounted');
 if(horse.length>=FORMATION_RULES.minimumMembers&&units.length-horse.length>=FORMATION_RULES.minimumMembers&&(reform||mayFormUp(g,units,raiding))){
  // Horse and foot are companies of their own: the riders on the wing they are nearer to, a step behind the line.
  const foot=units.filter(u=>unitCombatRole(u)!=='mounted');let ax=0,az=0;for(const u of units){ax+=u.x/units.length;az+=u.z/units.length;}
  const look=front??Math.atan2(x-ax,z-az),qx=Math.cos(look),qz=-Math.sin(look),lie=(l:readonly Unit[])=>l.reduce((n,u)=>n+u.x*qx+u.z*qz,0)/l.length,wing=lie(horse)>=lie(foot)?1:-1;
  const line=assignCompanies(g,foot,x,z,tactic,true,false,look);
  if(line){const edge=Math.max(...line.map(s=>(s.ox*qx+s.oz*qz)*wing)),mid=(edge+6+horse.length*.7)*wing,back=5,hx=qx*mid-Math.sin(look)*back,hz=qz*mid-Math.cos(look)*back,ride=assignCompanies(g,horse,x+hx,z+hz,tactic==='column'||tactic==='loose'?tactic:'wedge',true,false,look);
   if(ride){const at=new Map<Unit,Slot>();foot.forEach((u,i)=>at.set(u,line[i]));horse.forEach((u,i)=>at.set(u,{ox:ride[i].ox+hx,oz:ride[i].oz+hz}));return units.map(u=>at.get(u)!);}}
 }
 const size=Math.min(FORMATION_RULES.maximumMembers,companySize(g,units[0]?.team??0));
 if(units.length<=size)return assignFormation(g,units,x,z,raiding,tactic,reform,front);
 if(!doctrineOf(g)?.formations||!reform&&!mayFormUp(g,units,raiding))return undefined;
 let cx=0,cz=0;for(const u of units){cx+=u.x;cz+=u.z;}cx/=units.length;cz/=units.length;
 const facing=front??Math.atan2(x-cx,z-cz),rx=Math.cos(facing),rz=-Math.sin(facing),side=(u:Unit)=>(u.x-cx)*rx+(u.z-cz)*rz;
 const kind=tactic??shapeOf(g,units),own=byCompany(g,units,size),n=own?.length??Math.ceil(units.length/size),parts:Unit[][]=own??Array.from({length:n},()=>[]),roles=new Map<string,Unit[]>(),middle=(l:readonly Unit[])=>l.reduce((m,u)=>m+side(u),0)/(l.length||1),ahead=(l:readonly Unit[])=>l.reduce((m,u)=>m+(u.x-cx)*Math.sin(facing)+(u.z-cz)*Math.cos(facing),0)/(l.length||1);
 if(own)own.sort((a,b)=>kind==='column'?ahead(b)-ahead(a):middle(a)-middle(b));
 else
 for(const u of units){const r=unitCombatRole(u);roles.set(r,[...(roles.get(r)??[]),u]);}
 // Every arm is shared out from left to right, so nobody crosses the front of a neighbour to reach a place.
 if(!own)for(const list of roles.values()){list.sort((a,b)=>side(a)-side(b)||a.id-b.id);list.forEach((u,i)=>parts[Math.min(n-1,Math.floor(i*n/list.length))].push(u));}
 const wide=parts.map(p=>{const f=p.filter(u=>!standsBehind(u)).length,s=companySlots(kind,f,p.length-f);return s.length?Math.max(...s.map(o=>o.ox))-Math.min(...s.map(o=>o.ox))+FORMATION_PROFILES[kind].spacing*2:0;});
 const out=new Map<Unit,Slot>();let at=-wide.reduce((a,b)=>a+b,0)/2;
 let back=0;
 parts.forEach((part,i)=>{
  // On the road one company follows the other; for a fight they stand side by side.
  const mid=at+wide[i]/2,px=kind==='column'?-Math.sin(facing)*back:rx*mid,pz=kind==='column'?-Math.cos(facing)*back:rz*mid;at+=wide[i];back+=(Math.ceil(part.length/4)+3)*FORMATION_PROFILES.column.spacing;if(!part.length)return;
  // Same front for all: each company looks where the host looks, not where its own few people happen to stand.
  const slots=part.length>=FORMATION_RULES.minimumMembers?assignFormation(g,part,x+px,z+pz,raiding,kind,true,facing):undefined;
  part.forEach((u,k)=>{const o=slots?.[k]??rotateSlot({ox:(k-(part.length-1)/2)*2,oz:0},facing);out.set(u,{ox:o.ox+px,oz:o.oz+pz});});
 });
 return units.map(u=>out.get(u)!);
}
/** Sent off on their own, a few people are no longer of their company. */
export function leaveRanks(g:Game,units:readonly Unit[]){const l=st(g).formations;if(!l?.length)return;const ids=new Set(units.map(u=>u.id));for(const gr of l)if(gr.memberIds.some(id=>ids.has(id)))gr.memberIds=gr.memberIds.filter(id=>!ids.has(id));reindex(g);}
export function disbandFormation(g:Game,id:number){const s=st(g);const n=s.formations?.length||0;s.formations=s.formations?.filter(f=>f.id!==id);reindex(g);return (s.formations?.length||0)<n;}
/** how well a group keeps rank from drill, 0..1 */
const drilled=(units:readonly Unit[])=>units.reduce((n,u)=>n+(u.discipline??0),0)/Math.max(1,units.length);
/** Drilled people in unbroken ranks cover one another: a blow finds less of them. */
export function ranksCover(g:Game,u:Unit){const gr=formationOf(g,u);return !gr||gr.kind==='loose'||u.rout?1:1/(1+.2*Math.max(u.discipline??0,practiceIn(u,gr.kind))*gr.cohesion);}
const accumulators=new WeakMap<Game,number>();
/** A leader of companies among them, if there is one: the most tried first. */
const leaderAmong=(g:Game,members:readonly Unit[])=>{let best:Unit|undefined,top=-1;for(const u of members){const c=commanderOf(g,u.id);if(c&&c.unitId===u.id&&c.xp>top){top=c.xp;best=u;}}return best;};
function commanderFor(g:Game,gr:FormationGroup,members:Unit[],cx:number,cz:number){
 const member=members.find(isCommander);if(member)return member;
 let best:Unit|undefined,bd:number=FORMATION_RULES.commanderRadiusMeters;
 for(const u of g.state.units)if(u.team===gr.team&&u.hp>0&&isCommander(u)&&!u.prisoner){const d=Math.hypot(u.x-cx,u.z-cz);if(d<=bd){bd=d;best=u;}}
 if(best)return best;
 return members.filter(u=>(u.combatXP||0)>=FORMATION_RULES.veteranXp).sort((a,b)=>(b.combatXP||0)-(a.combatXP||0)||a.id-b.id)[0];
}
/** Cohesion follows who is actually near their slot; morale follows casualties, cohesion and a commander. */
export function tickFormations(g:Game,dt:number){
 const s=st(g);if(!s.combatDoctrine?.formations||!s.formations?.length||!(dt>0))return;
 tickRanks(g,dt);const acc=(accumulators.get(g)||0)+dt;if(acc<FORMATION_RULES.tickSeconds){accumulators.set(g,acc);return;}accumulators.set(g,0);
 const byId=new Map(g.state.units.map(u=>[u.id,u]));let changed=false;
 for(const gr of s.formations){
  const alive:Unit[]=[];for(const id of gr.memberIds){const u=byId.get(id);if(u&&u.hp>0&&u.team===gr.team&&!u.prisoner&&!u.boat)alive.push(u);}
  const lost=gr.memberIds.length-alive.length;
  if(lost>0){
   gr.casualties+=lost;gr.memberIds=alive.map(u=>u.id);changed=true;
   gr.morale=Math.max(0,gr.morale-lost*FORMATION_RULES.casualtyMorale*(1-.4*gr.cohesion));
   if(gr.commanderId!==undefined&&!byId.get(gr.commanderId)?.hp){gr.commanderId=undefined;gr.morale=Math.max(0,gr.morale-.2);gr.cohesion*=.6; // for a moment nobody says where to stand
}
  }
  if(alive.length<2)continue;
  // A place that a neighbour already fills is near enough: nobody goes on shoving.
  for(const u of alive)if(u.order==='move'&&u.stationOnArrival&&u.stuckT>2&&Math.hypot(u.tx-u.x,u.tz-u.z)<3.2){u.order='hold';u.tx=u.x;u.tz=u.z;u.workReason='In rank';}
  let cx=0,cz=0;for(const u of alive){cx+=u.x;cz+=u.z;}cx/=alive.length;cz/=alive.length;
  const p=FORMATION_PROFILES[gr.kind],back=alive.filter(standsBehind).length,mixed=back>0&&back<alive.length,slots=mixed?companySlots(gr.kind,alive.length-back,back,gr.id):formationSlots(gr.kind,alive.length+lost,gr.id);
  {let mx=0,mz=0;for(const o of slots){mx+=o.ox/slots.length;mz+=o.oz/slots.length;}for(const o of slots){o.ox-=mx;o.oz-=mz;}}
  // Stable slot index: a member keeps its place; slots that fell away collapse toward the rear.
  let sum=0;
  alive.forEach((u,i)=>{const w=rotateSlot(slots[Math.min(i,slots.length-1)],gr.facing);sum+=Math.min(1,Math.hypot(u.x-(cx+w.ox),u.z-(cz+w.oz))/(p.spacing*3));});
  // On a winding road a column bends: what counts is that nobody lags behind his neighbours.
  if(gr.kind==='column'){sum=0;for(const u of alive){let near=Infinity;for(const o of alive)if(o!==u)near=Math.min(near,dist(o,u));sum+=Math.max(0,Math.min(1,(near-2.5)/8));}}
  const led=leaderAmong(g,alive),raw=dressing(gr)??1-sum/alive.length,commander=led??commanderFor(g,gr,alive,cx,cz);
  if(commander)gr.commanderId=commander.id;
  const bonus=commander?(led||isCommander(commander)?FORMATION_RULES.commanderCohesion:FORMATION_RULES.veteranCohesion):0;
  {const by=FORMATION_RULES.tickSeconds*gr.cohesion/PRACTICE.seconds;if(gr.cohesion>.4)for(const u of alive){const r=u.ranks??={},was=r[gr.kind]??0;if(was<1)r[gr.kind]=Math.min(1,was+by*(u.drilling||u.order==='attack'?PRACTICE.hard:1));}}
  const target=Math.max(p.floor,Math.min(1,raw+bonus));
  gr.cohesion=Math.max(0,Math.min(1,gr.cohesion+(target-gr.cohesion)*(.35+.3*drilled(alive)+(led?.15:0))));
  gr.morale=Math.max(0,Math.min(1,gr.morale+(.01+.03*gr.cohesion+(commander?.02:0))*FORMATION_RULES.tickSeconds));
  // A single flank fighter often attacks diagonally. Face the shared
  // direction of travel, not that fighter's destination from the centroid.
  let fx=0,fz=0,movers=0;
  for(const u of alive){
   if(u.order!=='move'&&u.order!=='attackmove')continue; // once blows fall the front stays where it was: a company does not wheel by itself
   const x=u.tx-u.x,z=u.tz-u.z,d=Math.hypot(x,z);
   if(d<.5)continue;
   fx+=x/d;fz+=z/d;movers++;
  }
  const held=facingOfRanks(gr);
  if(held!==undefined)gr.facing=held;
  else if(gr.front!==undefined){gr.facing=gr.front;for(const u of alive)if((u.order==='hold'||u.order==='idle')&&!u.target)u.facing=gr.front;}
  else if(movers&&Math.hypot(fx,fz)>alive.length*.5)gr.facing=Math.atan2(fx,fz);
 }
 s.formations=s.formations.filter(gr=>gr.memberIds.length>=2);if(changed||s.formations.length)reindex(g);
}
/** Travel pace for a member of a formed group; 1 for everyone else. Collision radii are never changed. */
export function formationPace(g:Game,u:Unit){
 const gr=formationOf(g,u);if(!gr)return 1;const wait=stepsOff.get(u);if(wait!==undefined){if(g.state.time<wait&&wait-g.state.time<12)return .06;stepsOff.delete(u);}
 const p=FORMATION_PROFILES[gr.kind],mine=gr.kind==='wedge'&&unitCombatRole(u)==='mounted'?1:p.pace,pace=(1+(mine-1)*Math.max(mine>1?.9:.6,gr.cohesion))*commanderPace(g,u);
 // On the march a group goes at its slowest member's pace, those ahead of their place ease off and those behind step out. In a fight everyone runs their own race.
 if(u.order!=='move'&&u.order!=='attackmove')return pace;const m=marchOf(g,gr);if(!m)return pace;
 return pace*Math.min(1.05,m.slow/u.speed)*(placeOf(g,u)?1:m.keep.get(u.id)??1);
}
const stepsOff=new WeakMap<Unit,number>();
/** A new shape is called out. Drilled men know their place and go at once; the rest look about first. */
export function callShape(g:Game,units:readonly Unit[]){for(const u of units){const led=!!auraOver(g,u),muddle=(1-(u.discipline??0))*(led?3.2:5)*((u.id*2654435761>>>0)%100)/100;if(muddle>.2)stepsOff.set(u,g.state.time+muddle);}}
type Forming={done:boolean;at:Map<number,{x:number;z:number}>};
const forming=new WeakMap<FormationGroup,Forming>();
/** Before a long march a group takes its ranks where it stands, facing the way it will go; then everyone walks side by side. */
export function formingPoint(g:Game,u:Unit):{x:number;z:number}|undefined{
 if(u.order!=='move'&&u.order!=='attackmove'||u.withdraw||u.rout||hurried(g,u)||placeOf(g,u))return undefined;
 const gr=formationOf(g,u);if(!gr||g.state.time-gr.createdAt>7||g.state.time<gr.createdAt)return undefined;let f=forming.get(gr);
 if(f?.done)return undefined;
 const ids=new Set(gr.memberIds),us=g.state.units.filter(v=>ids.has(v.id)&&v.hp>0&&(v.order==='move'||v.order==='attackmove'));if(us.length<4)return undefined;
 if(!f){
  let x=0,z=0,gx=0,gz=0;for(const v of us){x+=v.x;z+=v.z;gx+=v.tx;gz+=v.tz;}const n=us.length;x/=n;z/=n;gx/=n;gz/=n;f={done:false,at:new Map()};
  const d=Math.hypot(gx-x,gz-z);if(d<28)f.done=true;else for(const v of us){const px=x+(gx-x)/d*5+v.tx-gx,pz=z+(gz-z)/d*5+v.tz-gz;if(!g.canStep(v,px,pz)){f.done=true;break;}f.at.set(v.id,{x:px,z:pz});}
  forming.set(gr,f);if(f.done)return undefined;
 }
 let ready=0;for(const v of us){const p=f.at.get(v.id);if(!p||Math.hypot(p.x-v.x,p.z-v.z)<1.3)ready++;}
 if(ready>=us.length*.85){f.done=true;return undefined;}
 return f.at.get(u.id);
}
type March={time:number;slow:number;keep:Map<number,number>};
const marches=new WeakMap<FormationGroup,March>();
/** Once a second: who is ahead of the ranks and who has fallen behind, measured along the way they face. */
function marchOf(g:Game,gr:FormationGroup):March|undefined{
 let m=marches.get(gr);if(m&&g.state.time-m.time<.5&&g.state.time>=m.time)return m;
 const ids=new Set(gr.memberIds),us=g.state.units.filter(u=>ids.has(u.id)&&u.hp>0&&(u.order==='move'||u.order==='attackmove'));if(us.length<2)return undefined;
 m={time:g.state.time,slow:Math.min(...us.map(u=>u.speed)),keep:new Map()};
 // Everyone's way still to go to their own place in the ranks at the far end; ranks are kept when all have the same.
 const left=us.map(u=>Math.hypot(u.tx-u.x,u.tz-u.z)),mean=left.reduce((a,b)=>a+b,0)/left.length;
 if(mean>5)us.forEach((u,i)=>m!.keep.set(u.id,Math.max(.6,Math.min(1.2,1+(left[i]-mean)*.07))));
 marches.set(gr,m);return m;
}
export function factsFor(g:Game,u:Unit,ranged:boolean):CombatFacts{
 const gr=formationOf(g,u),a=bodyArmor(g,u);
 return {role:unitCombatRole(u),speed:u.speed,armoured:!!a&&a.condition>0&&a.kind!=='helmet',ranged,formation:gr?.kind,cohesion:gr?gr.cohesion*keepsShape(u,gr.kind):0,morale:u.nerve??gr?.morale??1,advancing:u.order==='attackmove'||u.order==='attack',shield:hasShield(u),longReach:u.range>=3.4&&u.range<8||u.make==='long'&&u.range<8,routed:isRouted(u),bite:toolBite(u)};
}
/** One call per hit. Returns 1 with no reasons when the doctrine switch is off or either side is not a person. */
export function combatMatchup(g:Game,attacker:Unit|{kind:string},target:Unit|{kind:string},strike?:StrikeFacts):Matchup{
 const d=st(g).combatDoctrine;
 if(!d?.counters&&!d?.formations||attacker.kind!=='unit'||target.kind!=='unit')return {multiplier:1,reasons:[]};
 const a=attacker as Unit,t=target as Unit,ranged=a.range>=8;
 return commanderMatchup(g,a,t,combinedMatchup(factsFor(g,a,ranged),factsFor(g,t,false),{counters:d.counters,formations:d.formations},{...(strike??strikeFacts(g,a,t)),flank:flanks(g,a,t)}),(moments.get(a)?.run??0)>=BATTLE_RULES.chargeRun*.6);
}
/** Match the loosed shot against the person it reaches, using their current defense. */
export function bowImpactMatchup(g:Game,launch:BowLaunch,team:number,target:Unit,shooterId?:number):Matchup{
 const d=st(g).combatDoctrine;
 if(!d?.counters&&!d?.formations)return {multiplier:1,reasons:[]};
 const a:CombatFacts={role:launch.role,speed:launch.speed,ranged:true,armoured:false,formation:launch.formation,
  cohesion:launch.cohesion,morale:launch.morale,advancing:launch.advancing};
 const base=combinedMatchup(a,factsFor(g,target,false),{counters:d.counters,formations:d.formations},
  bowStrikeFacts(g,{...launch,team,id:shooterId},target));
 return commanderMatchup(g,undefined,target,base,false,launch.commanderAttack);
}
/** The striker stands level with the company's front, or behind it. */
function flanks(g:Game,a:Unit,t:Unit){
 const gr=formationOf(g,t);if(!gr||gr.kind==='loose'||gr.cohesion<.35||t.rout)return false;
 const dx=a.x-t.x,dz=a.z-t.z,d=Math.hypot(dx,dz)||1;return (dx*Math.sin(gr.facing)+dz*Math.cos(gr.facing))/d<-.05;
}
/** Tally the reasons behind applied hits; bounded so the save stays small. */
/** Something watching a fight, such as the sandbox, hears every blow and whose it was. Never saved. */
export const blowWatch=new WeakMap<Game,(team:number,m:Matchup)=>void>();
export function noteMatchup(g:Game,m:Matchup,team?:number){
 if(team!==undefined)blowWatch.get(g)?.(team,m);
 const d=st(g).combatDoctrine;if(!d||!m.reasons.length)return;
 for(const r of m.reasons){const key=r.replace(/ ×[\d.]+$/,'').replace(/ \(\d+% cohesion\)/,'').slice(0,80);
  if(d.tally[key]===undefined&&Object.keys(d.tally).length>=DOCTRINE_RULES.tallyKeys)continue;d.tally[key]=Math.min(1e9,(d.tally[key]||0)+1);}
}
/** Readable explanation of a matchup for tooltips: "Spears against cavalry ×1.30; ... = ×1.17". */
export function explainMatchup(g:Game,attacker:Unit,target:Unit){const m=combatMatchup(g,attacker,target);return m.reasons.length?`${m.reasons.join('; ')} = ×${m.multiplier.toFixed(2)}`:'No tactical edge either way';}
export function validCombatDoctrine(s:any){
 const d=s.combatDoctrine,f=s.formations;
 if(d===undefined&&f===undefined)return true;
 if(f!==undefined&&d===undefined)return false;
 if(!d||typeof d!=='object'||Array.isArray(d)||d.version!==1||!['counters','formations','guardDuty','raidReports','transit'].every(k=>typeof d[k]==='boolean')||!validFormationKind(d.preferred))return false;
 if(!d.tally||typeof d.tally!=='object'||Array.isArray(d.tally)||Object.keys(d.tally).length>DOCTRINE_RULES.tallyKeys||Object.values(d.tally).some((n:any)=>!Number.isFinite(n)||n<0))return false;
 if(f===undefined)return true;
 if(!Array.isArray(f)||f.length>DOCTRINE_RULES.maximumGroups)return false;
 const ids=new Set<number>(),members=new Set<number>(),unit=(id:any)=>Number.isInteger(id)&&id>=0&&id<s.nextId;
 for(const g of f){
  if(!g||!unit(g.id)||ids.has(g.id)||!validFormationKind(g.kind)||!Number.isInteger(g.team)||g.team<0||g.team>=s.tribes.length||!Array.isArray(g.memberIds)||g.memberIds.length>FORMATION_RULES.maximumMembers)return false;
  ids.add(g.id);
  for(const m of g.memberIds){if(!unit(m)||members.has(m))return false;members.add(m);}
  if(g.commanderId!==undefined&&!unit(g.commanderId))return false;
  if(![g.facing,g.createdAt].every(n=>Number.isFinite(n))||![g.cohesion,g.morale].every(n=>Number.isFinite(n)&&n>=0&&n<=1)||!Number.isInteger(g.casualties)||g.casualties<0)return false;
 }
 return true;
}
