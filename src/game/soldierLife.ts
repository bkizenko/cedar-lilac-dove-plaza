import type {Game} from './sim';
import type {Unit} from './types';
import {AGE_STAT,UNITS} from './constants';
import {formationSlots,rotateSlot,FORMATION_RULES,type FormationKind} from './formations';
import {fighter,isLeaving} from './battle';
import {eachNear} from './strike';
import {isDependent,reserveSeconds} from './settlement';
import {releaseGuardDuty} from './guardDuty';
import {finishStandDown,queueStandDown} from './demobilization';
import {warUnderWay,governsItself} from './warLead';

/** A soldier's life between battles, the same for every people: drill, home with the weapon on the wall, or out of the army for good. */
export const SOLDIER_RULES={/** after the player sends soldiers home, Auto arms nobody for this long unless there is danger */restSeconds:900,
 drillMinimum:2,phaseSeconds:14,marchMetres:12,marchXp:.1,sparXp:.2,/** practice alone makes no veteran */drillCap:60,foodPerSecond:.03,foodReserve:120,
 selfReview:30,selfSeconds:150,selfFood:420,selfMinimum:4,near:45} as const;
const R=SOLDIER_RULES;
type Kit=Pick<Unit,'type'|'militia'|'range'|'dmg'|'rof'|'speed'|'r'|'maxHp'>&{bladeMaterial?:Unit['bladeMaterial'];fullWeaponKit?:Unit['fullWeaponKit']};
/** Arms kept at home: who this person is as a soldier. */
export type Reserve=Kit;
export type Drilling={x:number;z:number;facing:number;slot:number;of:number;since:number;until?:number};
const soldier=(u:Unit)=>u.hp>0&&!u.prisoner&&!u.boat&&u.type!=='leader'&&(u.militia||u.type!=='worker');
type S={squads?:{list:{memberIds:number[];leaderId?:number}[]};armyRestUntil?:number};
function leaveDuties(g:Game,u:Unit){
 delete u.standingGuard;releaseGuardDuty(g,u.id);const q=(g.state as S).squads;
 if(q){for(const s of q.list){s.memberIds=s.memberIds.filter(id=>id!==u.id);if(s.leaderId===u.id)s.leaderId=s.memberIds[0];}q.list=q.list.filter(s=>s.memberIds.length);}
}
const rest=(g:Game,team:number)=>{if(team===0)(g.state as S).armyRestUntil=g.state.time+R.restSeconds;};
/** Auto does not call people straight back to arms after the player let them go. */
export const armyResting=(g:Game)=>((g.state as S).armyRestUntil??0)>g.state.time;

/** Back to ordinary work, weapon kept: called up again by order, horn or alarm. */
export function standDownKeepArms(g:Game,units:readonly Unit[],quiet=false){
 let n=0;
 for(const u of units){
  if(!soldier(u))continue;if(!quiet){leaveDuties(g,u);g.interruptMission(u);}
  u.reserve={type:u.type,militia:u.militia,range:u.range,dmg:u.dmg,rof:u.rof,speed:u.speed,r:u.r,maxHp:u.maxHp,...(u.bladeMaterial?{bladeMaterial:u.bladeMaterial}:{}),...(u.fullWeaponKit?{fullWeaponKit:u.fullWeaponKit}:{})};
  const d=UNITS.worker;Object.assign(u,{type:'worker',militia:false,range:d.range,dmg:d.dmg,rof:d.rof});delete u.bladeMaterial;delete u.fullWeaponKit;
  u.order=u.carry>0?'return':'idle';u.job=null;u.jobLock=false;u.huntOnly=false;u.stationOnArrival=undefined;u.pillage=-1;u.target=null;u.node=null;u.workCheckAt=0;u.workReason='Home from the army, arms kept ready';n++;
 }
 if(n){g.workBoard.reset();if(!quiet)rest(g,units[0].team);}return n;
}
/** The kept weapon comes off the wall. */
export function takeUpArms(u:Unit){const k=u.reserve;if(!k||u.hp<=0||u.prisoner)return false;Object.assign(u,k);delete u.reserve;return true;}
export function callUp(g:Game,units:readonly Unit[]){let n=0;for(const u of units)if(u.reserve&&!u.prisoner&&u.hp>0){g.interruptMission(u);takeUpArms(u);u.order='hold';u.stationOnArrival=u.team===0?true:undefined;u.job=null;u.node=null;u.workReason='Back under arms';n++;}return n;}

/** Out of the army for good: walk home, hand in the kit, become an ordinary villager. */
export function disbandSoldiers(g:Game,units:readonly Unit[]){
 let n=0;
 for(const u of units){
  if(u.reserve&&u.hp>0&&!u.prisoner)takeUpArms(u);if(!soldier(u))continue;
  leaveDuties(g,u);u.militia=true;queueStandDown(g,u);u.disbanding=true;u.workReason='Leaving the army: handing in weapons';finishStandDown(g,u);n++;
 }
 if(n)rest(g,units[0].team);return n;
}

// -- drill ------------------------------------------------------------------------------------------------------------------
const PHASES:readonly ('line'|'march'|'back'|'spar'|FormationKind)[]=['line','march','wedge','spar','shieldWall','back','loose','spar'];
/** Take a group to open ground and practise: form up, march, change formation, spar in pairs. */
export function startDrill(g:Game,units:readonly Unit[],seconds?:number):{started:number;reason:string}{
 const list=units.filter(u=>soldier(u)&&!isDependent(g,u)&&!isLeaving(u)&&!u.emergency&&u.carry===0).slice(0,FORMATION_RULES.maximumMembers);
 if(list.length<R.drillMinimum)return{started:0,reason:'Drill needs at least two soldiers'};
 const team=list[0].team;if(reserveSeconds(g,team)<R.foodReserve)return{started:0,reason:'Too little food to spare for drill'};
 let x=0,z=0;for(const u of list){x+=u.x;z+=u.z;}x/=list.length;z/=list.length;
 // Beside the barracks when one is near, otherwise on the nearest open ground.
 const yard=g.state.buildings.filter(b=>b.team===team&&b.type==='barracks'&&b.hp>0&&g.finished(b)&&Math.hypot(b.x-x,b.z-z)<90).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0],from=yard??{x,z};
 let best={x,z,facing:0},room=-1;
 for(const r of [0,12,18,26])for(let i=0;i<(r?12:1);i++){const a=i*Math.PI/6,cx=from.x+Math.cos(a)*r,cz=from.z+Math.sin(a)*r;
  for(const facing of [0,Math.PI/2]){let free=0;for(const [f,s] of [[0,0],[R.marchMetres,0],[R.marchMetres/2,0],[0,6],[0,-6],[R.marchMetres,6],[R.marchMetres,-6]]){const px=cx+Math.sin(facing)*f+Math.cos(facing)*s,pz=cz+Math.cos(facing)*f-Math.sin(facing)*s;if(g.walkable(px,pz)&&g.workBoard.connected(g,list[0].x,list[0].z,px,pz))free++;}
   if(free-r*.02>room){room=free-r*.02;best={x:cx,z:cz,facing};}}}
 list.sort((a,b)=>Number(a.range>=8)-Number(b.range>=8)||a.id-b.id).forEach((u,i)=>{delete u.standingGuard;releaseGuardDuty(g,u.id);g.interruptMission(u);
  u.drilling={...best,slot:i,of:list.length,since:g.state.time,...(seconds?{until:g.state.time+seconds}:{})};u.order='hold';u.job=null;u.node=null;u.target=null;u.jobLock=false;u.workReason='Walking to drill';});
 return{started:list.length,reason:`${list.length} drilling`};
}
export const drillPhase=(d:Drilling,time:number)=>PHASES[Math.floor(Math.max(0,time-d.since)/R.phaseSeconds)%PHASES.length];
/** True while this person drills. An alarm, an enemy in sight or hunger ends it. */
export function drillGroundAI(g:Game,u:Unit,dt:number):boolean{
 const d=u.drilling;if(!d)return false;
 const stop=(why:string)=>{delete u.drilling;u.workReason=why;u.order=u.team===0?'hold':'idle';if(u.team===0)u.stationOnArrival=true;return false;};
 if(u.order!=='hold'||u.emergency){delete u.drilling;return false;}
 let foe=false;eachNear(g,u.x,u.z,26,o=>{if(!foe&&o.team!==u.team&&fighter(o)&&g.isFoe(u.team,o.team))foe=true;});if(foe)return stop('Drill broken off: enemy in sight');
 if(d.until!==undefined&&g.state.time>=d.until)return stop('Drill finished');
 if(reserveSeconds(g,u.team)<R.foodReserve*.5)return stop('Drill stopped: too little food');
 if(g.isNight()){u.workReason='Resting until morning drill';return false;}
 const phase=drillPhase(d,g.state.time),into=(Math.max(0,g.state.time-d.since)%R.phaseSeconds)/R.phaseSeconds,kind:FormationKind=phase==='march'||phase==='back'||phase==='spar'?'line':phase,full=Math.floor(Math.max(0,g.state.time-d.since)/R.phaseSeconds)%PHASES.length;
 // The ground they stand on moves out with one march and home with the other.
 const ahead=(full===1?into:full>1&&full<5?1:full===5?1-into:0)*R.marchMetres,cx=d.x+Math.sin(d.facing)*ahead,cz=d.z+Math.cos(d.facing)*ahead;
 let px:number,pz:number,face=d.facing;
 if(phase==='spar'){const pair=Math.floor(d.slot/2),side=d.slot%2?1:-1,cols=Math.ceil(Math.sqrt(Math.ceil(d.of/2))),a=((pair%cols)-(cols-1)/2)*3.4,b=Math.floor(pair/cols)*3.6;
  const lx=a+side*.95,lz=-b;px=cx+Math.sin(d.facing)*lz+Math.cos(d.facing)*lx;pz=cz+Math.cos(d.facing)*lz-Math.sin(d.facing)*lx;face=d.facing-side*Math.PI/2;}
 else{const w=rotateSlot(formationSlots(kind,d.of,7)[Math.min(d.slot,FORMATION_RULES.maximumMembers-1)],d.facing);px=cx+w.ox;pz=cz+w.oz;}
 const off=Math.hypot(u.x-px,u.z-pz);if(off>.7){u.tx=px;u.tz=pz;g.steer(u,dt);}
 if(off<4){
  if(off<=.9){u.facing=face;}
  const spar=phase==='spar'&&off<1.2;if(spar){u.stride+=dt*8;u.cd=u.cd<=0?u.rof:Math.max(0,u.cd-dt);}
  u.combatXP=Math.min(150,Math.max(u.combatXP||0,Math.min(R.drillCap,(u.combatXP||0)+(spar?R.sparXp:R.marchXp)*dt)));
  const t=g.tribe(u.team);t.food=Math.max(0,t.food-R.foodPerSecond*dt);
  u.workReason=spar?'Sparring':phase==='march'||phase==='back'?'Marching in step':'Forming up';
 }else u.workReason='Walking to drill';
 return true;
}
const reviewed=new WeakMap<Game,number>();
/** Peoples that lead themselves drill their idle fighters while times are quiet and food allows. */
export function tickSelfDrill(g:Game){
 if(g.state.time<(reviewed.get(g)??0))return;reviewed.set(g,g.state.time+R.selfReview);if(g.isNight())return;
 for(const t of g.state.tribes){
  if(!t?.alive||t.id===3||!governsItself(g.state,t.id)||warUnderWay(g.state,t.id))continue;
  const mine=g.state.units.filter(u=>u.team===t.id&&soldier(u));if(mine.length<R.selfMinimum||mine.some(u=>u.drilling)||reserveSeconds(g,t.id)<R.selfFood)continue;
  const c=g.campOf(t.id);if(!c)continue;
  const free=mine.filter(u=>['idle','hold','move'].includes(u.order)&&u.pillage<0&&!u.target&&!u.societyMissionId&&!u.standingGuard&&!u.jobLock&&!u.job&&!u.stationOnArrival&&!u.selected&&!u.conflictIntent&&!u.escortId&&!u.demobilizing&&!u.recalled&&!u.seaRaid&&u.massRaidTarget===undefined&&u.host===undefined&&(u.combatXP||0)<R.drillCap*.95&&Math.hypot(u.x-c.x,u.z-c.z)<R.near).slice(0,Math.ceil(mine.length*.6));
  if(free.length>=R.selfMinimum)startDrill(g,free,R.selfSeconds);
 }
}
export function validSoldierLife(u:Pick<Unit,'reserve'|'drilling'|'onCall'>,half:number):boolean{
 const fin=(...v:unknown[])=>v.every(n=>typeof n==='number'&&Number.isFinite(n)),r=u.reserve,d=u.drilling;
 if(r!==undefined&&(!r||typeof r!=='object'||!Object.hasOwn(UNITS,r.type)||!fin(r.range,r.dmg,r.rof,r.speed,r.r,r.maxHp)||r.range<=0||r.maxHp<=0||r.rof<=0||r.speed<=0||r.dmg<0||typeof r.militia!=='boolean'))return false;
 if(d!==undefined&&(!d||typeof d!=='object'||!fin(d.x,d.z,d.facing,d.since)||Math.abs(d.x)>half||Math.abs(d.z)>half||!Number.isInteger(d.slot)||d.slot<0||!Number.isInteger(d.of)||d.of<1||d.of>FORMATION_RULES.maximumMembers||d.until!==undefined&&!fin(d.until)))return false;
 return u.onCall===undefined||u.onCall===true;
}
export const workerMaxHp=(age:number)=>Math.round(UNITS.worker.hp*AGE_STAT[age]);
