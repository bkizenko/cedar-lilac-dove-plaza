import {FIRST_YEARS,grownHands} from './firstYears';
import {rivalMilitaryTarget} from './rivalOperations';
import {raisedBy} from './raisedBy';
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {AGE_STAT,TEAM_STYLE,UNITS} from './constants';
import {formationSlots,rotateSlot,FORMATION_RULES,type FormationKind} from './formations';
import {fighter,isLeaving} from './battle';
import {eachNear} from './strike';
import {isDependent,reserveSeconds} from './settlement';
import {releaseGuardDuty} from './guardDuty';
import {finishStandDown,queueStandDown} from './demobilization';
import {warUnderWay,governsItself} from './warLead';
import {hasPrisonerGuardDuty} from './prisonerGuardQueries';
import {buildingQuarterTurns} from './footprints';
import {armsLevel,armsSkillOf,learnArms} from './armsSkill';
import {hasShield} from './arms/shields';
import {takeUpBow} from './arms/quiver';
import {buildingCost} from './construction';

/** A soldier's life between battles, the same for every people: drill, home with the weapon on the wall, or out of the army for good. */
export const SOLDIER_RULES={/** after the player sends soldiers home, Auto arms nobody for this long unless there is danger */restSeconds:900,
 drillMinimum:2,phaseSeconds:14,marchMetres:12,/** on a training ground they stop short of the marks */groundMarch:5,marchXp:.1,sparXp:.2,/** practice alone makes no veteran */drillCap:60,foodPerSecond:.03,foodReserve:120,
 /** practice at arms a second of sparring or shooting is worth, and how far practice alone carries: the rest is learned in earnest */armsPerSecond:2.4,armsCap:.5,/** a villager's turn in winter makes no soldier */levyCap:.3,
 /** on a proper training ground everything is learned this much faster */ground:2,groundMeters:140,
 /** seconds of close drill to most of what drill can teach, and how slowly it is lost */disciplineSeconds:700,forgetSeconds:7200,
 /** soldiers a people keeps before it lays out a training ground of its own, and the food that must be in hand */groundSoldiers:6,groundFood:480,
 selfReview:30,selfSeconds:420,selfFood:420,selfMinimum:4,near:45} as const;
const R=SOLDIER_RULES;
type Kit=Pick<Unit,'type'|'militia'|'range'|'dmg'|'rof'|'speed'|'r'|'maxHp'>&{bladeMaterial?:Unit['bladeMaterial'];fullWeaponKit?:Unit['fullWeaponKit']};
/** Arms kept at home: who this person is as a soldier. */
export type Reserve=Kit;
export type Drilling={x:number;z:number;facing:number;slot:number;of:number;since:number;until?:number;/** the training ground they use */ground?:number;/** a villager taking a turn, and the work to go back to */levy?:true;job?:string;kept?:true};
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
  takeUpBow(u);u.reserve={type:u.type,militia:u.militia,range:u.range,dmg:u.dmg,rof:u.rof,speed:u.speed,r:u.r,maxHp:u.maxHp,...(u.bladeMaterial?{bladeMaterial:u.bladeMaterial}:{}),...(u.fullWeaponKit?{fullWeaponKit:u.fullWeaponKit}:{})};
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
const PHASES:readonly ('line'|'march'|'back'|'spar'|FormationKind)[]=['line','spar','march','wedge','shieldWall','phalanx','back','loose','spar']; // arms are practised at home, where the marks stand
/** Take a group to the nearest training ground, or to open ground, and practise by day until told to stop. */
export function startDrill(g:Game,units:readonly Unit[],seconds?:number,levy=false):{started:number;reason:string}{
 const list=units.filter(u=>(soldier(u)||levy&&u.hp>0&&!u.prisoner&&!u.boat&&u.type==='worker')&&!isDependent(g,u)&&!isLeaving(u)&&!u.emergency&&u.carry===0).slice(0,FORMATION_RULES.maximumMembers);
 if(list.length<R.drillMinimum)return{started:0,reason:'Drill needs at least two soldiers'};
 const team=list[0].team;if(reserveSeconds(g,team)<R.foodReserve)return{started:0,reason:'Too little food to spare for drill'};
 let x=0,z=0;for(const u of list){x+=u.x;z+=u.z;}x/=list.length;z/=list.length;
 const mine=new Set(list.map(u=>u.id)),busy=new Map<string,{x:number;z:number}>();
 for(const u of g.state.units)if(u.drilling&&u.hp>0&&!mine.has(u.id))busy.set(u.drilling.x+','+u.drilling.z,u.drilling);
 const crowded=(px:number,pz:number)=>[...busy.values()].some(o=>Math.hypot(o.x-px,o.z-pz)<15);
 const near=(type:'trainingGround'|'barracks',reach:number)=>g.state.buildings.filter(b=>b.team===team&&b.type===type&&b.hp>0&&!b.plannedCost&&g.finished(b)&&Math.hypot(b.x-x,b.z-z)<reach).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
 let best:{x:number;z:number;facing:number;ground?:number}={x,z,facing:0},room=-1;
 // A training ground of our own, its butts at the far end. One group on it at a time.
 for(const b of near('trainingGround',R.groundMeters)){const facing=Math.PI+(TEAM_STYLE[raisedBy(b)]?.yaw??0)+buildingQuarterTurns(b)*Math.PI/2,sx=b.x-Math.sin(facing)*3.5,sz=b.z-Math.cos(facing)*3.5;
  if(crowded(sx,sz)||!g.workBoard.connected(g,list[0].x,list[0].z,b.x,b.z))continue;best={x:sx,z:sz,facing,ground:b.id};room=1;break;}
 if(best.ground===undefined){const from=near('trainingGround',R.groundMeters)[0]??near('barracks',90)[0]??{x,z};
  for(const r of [0,12,18,26])for(let i=0;i<(r?12:1);i++){const a=i*Math.PI/6,cx=from.x+Math.cos(a)*r,cz=from.z+Math.sin(a)*r;if(crowded(cx,cz))continue;
   for(const facing of [0,Math.PI/2]){let free=0;for(const [f,s] of [[0,0],[R.marchMetres,0],[R.marchMetres/2,0],[0,6],[0,-6],[R.marchMetres,6],[R.marchMetres,-6]]){const px=cx+Math.sin(facing)*f+Math.cos(facing)*s,pz=cz+Math.cos(facing)*f-Math.sin(facing)*s;if(g.walkable(px,pz)&&g.workBoard.connected(g,list[0].x,list[0].z,px,pz))free++;}
    if(free-r*.02>room){room=free-r*.02;best={x:cx,z:cz,facing};}}}}
 list.sort((a,b)=>Number(a.range>=8)-Number(b.range>=8)||a.id-b.id).forEach((u,i)=>{delete u.standingGuard;releaseGuardDuty(g,u.id);const turn=!soldier(u),job=u.job,kept=u.jobLock;g.interruptMission(u);
  u.drilling={...best,...(turn?{levy:true as const,...(job?{job}:{}),...(kept?{kept:true as const}:{})}:{}),slot:i,of:list.length,since:g.state.time,...(seconds?{until:g.state.time+seconds}:{})};u.order='hold';u.job=null;u.node=null;u.target=null;u.jobLock=false;u.workReason='Walking to drill';});
 return{started:list.length,reason:best.ground===undefined?`${list.length} drilling in the open. A training ground teaches twice as fast.`:`${list.length} drilling until you stop them`};
}
export function stopDrill(units:readonly Unit[]){let n=0;for(const u of units)if(u.drilling){const d=u.drilling;delete u.drilling;n++;if(d.levy){if(u.order==='hold'){u.order='idle';u.job=(d.job??null) as Unit['job'];u.jobLock=!!d.kept;u.workCheckAt=0;u.workReason='Back to work after training';}continue;}if(u.order==='hold'){u.stationOnArrival=u.team===0?true:undefined;u.workReason='Drill finished';}}return n;}
export const disciplineWord=(v:number)=>v>=.75?'like one body':v>=.45?'well drilled':v>=.15?'some drill':'none yet';
export const drillPhase=(d:Drilling,time:number)=>PHASES[Math.floor(Math.max(0,time-d.since)/R.phaseSeconds)%PHASES.length];
/** True while this person drills. A fight, hunger or night only breaks it off for a while; an order from the player, or its own end, ends it. */
export function drillGroundAI(g:Game,u:Unit,dt:number):boolean{
 const d=u.drilling;if(!d)return false;
 const wait=(why:string)=>{if(u.order==='hold')u.workReason=why;return false;};
 if(d.until!==undefined&&g.state.time>=d.until){stopDrill([u]);if(u.team!==0)u.order='idle';return false;}
 if(u.emergency||u.rout||u.withdraw||u.target&&u.target.hp>0||!['hold','idle'].includes(u.order))return false;
 let foe=false;eachNear(g,u.x,u.z,26,o=>{if(!foe&&o.team!==u.team&&fighter(o)&&g.isFoe(u.team,o.team))foe=true;});if(foe)return wait('Drill broken off: enemy in sight');
 u.order='hold';
 if(reserveSeconds(g,u.team)<R.foodReserve*(u.workReason==='Drill waits: too little food'?1:.5))return wait('Drill waits: too little food');
 if(g.isNight())return wait('Resting until morning drill');
 const phase=drillPhase(d,g.state.time),into=(Math.max(0,g.state.time-d.since)%R.phaseSeconds)/R.phaseSeconds,kind:FormationKind=phase==='march'||phase==='back'||phase==='spar'?'line':phase,full=Math.floor(Math.max(0,g.state.time-d.since)/R.phaseSeconds)%PHASES.length;
 // The ground they stand on moves out with one march and home with the other.
 const ahead=(full===2?into:full>2&&full<5?1:full===5?1-into:0)*(d.ground===undefined?R.marchMetres:R.groundMarch),bow=u.range>=8,ground=d.ground===undefined?undefined:g.state.buildings.find(b=>b.id===d.ground&&b.hp>0);
 const fx=Math.sin(d.facing),fz=Math.cos(d.facing);
 let px:number,pz:number,face=d.facing,cx=d.x+fx*ahead,cz=d.z+fz*ahead;
 if(phase==='spar'&&bow){ // shooters stand in a row and loose down the ground
  const col=(d.slot%8-3.5)*1.4,on=3-Math.floor(d.slot/8)*1.5;cx=d.x+fx*on;cz=d.z+fz*on; // nobody spars before their arrows
  px=cx+fz*col;pz=cz-fx*col;
 }else if(phase==='spar'){const pair=Math.floor(d.slot/2),side=d.slot%2?1:-1,cols=Math.ceil(Math.sqrt(Math.ceil(d.of/2))),a=((pair%cols)-(cols-1)/2)*3.4,b=Math.floor(pair/cols)*3.6;
  const lx=a+side*.95,lz=-b-1.5;px=cx+fx*lz+fz*lx;pz=cz+fz*lz-fx*lx;face=d.facing-side*Math.PI/2;}
 else{const w=rotateSlot(formationSlots(kind,d.of,7)[Math.min(d.slot,FORMATION_RULES.maximumMembers-1)],d.facing);px=cx+w.ox;pz=cz+w.oz;}
 const off=Math.hypot(u.x-px,u.z-pz);if(off>.7){u.tx=px;u.tz=pz;g.steer(u,dt);}
 if(off<4){
  if(off<=.9){u.facing=face;}
  const pace=ground?R.ground:1,spar=phase==='spar'&&off<1.2;
  if(spar){u.stride+=dt*8;const due=u.cd<=0;u.cd=due?u.rof*(bow?2:1):Math.max(0,u.cd-dt);if(due&&bow&&u.type==='archer')practiceArrow(g,u,d,ground);}
  u.combatXP=Math.min(150,Math.max(u.combatXP||0,Math.min(R.drillCap,(u.combatXP||0)+(spar?R.sparXp:R.marchXp)*pace*dt)));
  const arm=spar?d.levy?'spear':armsSkillOf(u):phase==='shieldWall'&&hasShield(u)?'shield':undefined;
  if(arm&&armsLevel(u,arm)<(d.levy?R.levyCap:R.armsCap))learnArms(g,u,arm,R.armsPerSecond*pace*dt);
  if(!spar)u.discipline=Math.min(1,(u.discipline??0)+(1-(u.discipline??0))*pace*dt/R.disciplineSeconds);
  const t=g.tribe(u.team);t.food=Math.max(0,t.food-R.foodPerSecond*dt);
  u.workReason=spar?bow?'Shooting at the butts':'Sparring':phase==='march'||phase==='back'?'Marching in step':'Forming up';
 }else u.workReason='Walking to drill';
 return true;
}
/** An arrow at a straw mark: seen in the air, hurting nobody. */
function practiceArrow(g:Game,u:Unit,d:Drilling,ground?:Building){
 if(g.state.projectiles.length>200)return;const fx=Math.sin(d.facing),fz=Math.cos(d.facing),from=ground??d,far=ground?5.7:16,col=((u.id*7)%3-1)*(ground?3.2:1.5),x=from.x+fx*far+fz*col,z=from.z+fz*far-fx*col;
 g.state.projectiles.push({x:u.x,y:u.y+1.4,z:u.z,tx:x,ty:g.height(x,z)+1,tz:z,target:null,stray:true,attackerId:u.id,speed:26,life:Math.hypot(x-u.x,z-u.z)/23,dmg:0,team:u.team});
}
/** Peoples that lead themselves lay out a ground once they keep real soldiers and have food and hands to spare. */
function layOutGround(g:Game,team:number,soldiers:number){
 if(soldiers<R.groundSoldiers||reserveSeconds(g,team)<R.groundFood||g.state.buildings.some(b=>b.team===team&&b.hp>0&&(b.type==='trainingGround'||!g.finished(b))))return false;
 if(!g.canAfford(team,buildingCost('trainingGround',g,team))||g.tribe(team).wood<60)return false;
 const c=g.campOf(team),spot=c&&g.findOpenSpot(c.x,c.z,'trainingGround',team);return !!spot&&g.placeBuilding('trainingGround',spot.x,spot.z,team);
}
const reviewed=new WeakMap<Game,number>();
/** Bread before parades: when a people that leads itself eats its last stores and no enemy is about, most of its soldiers hang up their arms at home and work. They take them up again
 *  when an enemy comes near, or a few at a time when the stores are full. The same for the player's people on Auto, except for those he placed himself. */
export const HUNGRY_ARMY={every:5,/** seconds of eating left */hungry:300,full:1100,keepShare:.25,keepLeast:3,foe:95,atOnce:6,back:2} as const;
const fedAt=new WeakMap<Game,number>();
export function tickHungryArmy(g:Game){
 const H=HUNGRY_ARMY,now=g.state.time;if(g.fieldOnly||now<(fedAt.get(g)??0)&&(fedAt.get(g)??0)-now<=H.every)return;fedAt.set(g,now+H.every);
 for(const t of g.state.tribes){
  if(!t?.alive||t.id===3||!governsItself(g.state,t.id)||t.id===0&&g.state.autoWorkEnabled!==true)continue;const c=g.campOf(t.id);if(!c)continue;
  const mine=g.state.units.filter(u=>u.team===t.id&&soldier(u)&&u.type!=='tank'),kept=g.state.units.filter(u=>u.team===t.id&&u.reserve&&u.hp>0&&!u.prisoner&&!u.boat);const grown=grownHands(g,t.id),least=grown<FIRST_YEARS.hands?Math.floor(grown/5):H.keepLeast;if(mine.length<=least&&!kept.length)continue; // three on watch out of six leave three to feed six
  const danger=warUnderWay(g.state,t.id)||g.state.units.some(e=>e.hp>0&&!e.prisoner&&e.team!==t.id&&Math.hypot(e.x-c.x,e.z-c.z)<H.foe&&(e.team===3||e.militia||e.type!=='worker')&&g.isFoe(t.id,e.team)),food=reserveSeconds(g,t.id);
  if(danger){if(kept.length&&t.id!==0)callUp(g,kept);continue;}
  // more at arms than a people at peace can carry (gun crews and tanks come on top of the riflemen): the rest go back to work, their arms at home
  const most=t.id===0?Infinity:rivalMilitaryTarget(g,t.id),over=mine.length+g.state.units.filter(u=>u.team===t.id&&u.type==='tank'&&u.hp>0).length-most;
  if(food<H.hungry||over>1){
   const keep=food>=H.hungry?mine.length-over:Math.max(least,Math.ceil((mine.length+kept.length)*H.keepShare)),free=mine.filter(u=>['idle','hold','move'].includes(u.order)&&!(t.id===0&&(u.jobLock||u.huntOnly))/* the player gave him that work himself */&&!u.target&&u.pillage<0&&!u.standingGuard&&!u.wallStand&&!u.ride&&u.gunId===undefined&&!u.selected&&!u.playerTactical&&!u.societyMissionId&&!u.conflictIntent&&u.escortId===undefined&&!u.demobilizing&&!u.caravanArmed&&!u.recalled&&!u.seaRaid&&u.massRaidTarget===undefined&&!u.returnAfterCombat&&u.host===undefined&&!u.expedition&&!u.scout&&!u.envoy&&!u.emergency&&!hasPrisonerGuardDuty(g,u.id)&&Math.hypot(u.x-c.x,u.z-c.z)<H.foe&&(t.id!==0||!u.stationOnArrival&&!u.called));
   const n=Math.min(H.atOnce,mine.length-keep,free.length);if(n>0){const go=free.slice(0,n);for(const u of go)delete u.drilling;standDownKeepArms(g,go,true);for(const u of go)u.workReason='Home from the army to help with the food';}}
  else if(food>H.full&&kept.length&&t.id!==0&&over<0)callUp(g,kept.slice(0,Math.min(H.back,-over)));
 }
}
/** Peoples that lead themselves drill their idle fighters while times are quiet and food allows. */
export function tickSelfDrill(g:Game){
 if(g.fieldOnly)return; // nobody practises in the middle of a battle
 if(g.state.time<(reviewed.get(g)??0))return;reviewed.set(g,g.state.time+R.selfReview);if(g.isNight())return;
 // What is never practised fades.
 for(const u of g.state.units)if(u.discipline&&!u.drilling){u.discipline*=1-R.selfReview/R.forgetSeconds;if(u.discipline<.01)delete u.discipline;}
 for(const t of g.state.tribes){
  if(!t?.alive||t.id===3||!governsItself(g.state,t.id)||warUnderWay(g.state,t.id))continue;
  const mine=g.state.units.filter(u=>u.team===t.id&&soldier(u));layOutGround(g,t.id,mine.length);if(mine.length<R.selfMinimum||mine.some(u=>u.drilling)||reserveSeconds(g,t.id)<R.selfFood)continue;
  const c=g.campOf(t.id);if(!c)continue;
  const free=mine.filter(u=>['idle','hold','move'].includes(u.order)&&u.pillage<0&&!u.target&&!u.societyMissionId&&!u.standingGuard&&!u.jobLock&&!u.job&&!u.stationOnArrival&&!u.selected&&!u.conflictIntent&&!u.escortId&&!u.demobilizing&&!u.recalled&&!u.seaRaid&&u.massRaidTarget===undefined&&u.host===undefined&&((u.combatXP||0)<R.drillCap*.95||(u.discipline??0)<.7)&&Math.hypot(u.x-c.x,u.z-c.z)<R.near).slice(0,Math.ceil(mine.length*.6));
  if(free.length>=R.selfMinimum)startDrill(g,free,R.selfSeconds);
 }
}
export function validSoldierLife(u:Pick<Unit,'reserve'|'drilling'|'onCall'|'discipline'>,half:number):boolean{
 const fin=(...v:unknown[])=>v.every(n=>typeof n==='number'&&Number.isFinite(n)),r=u.reserve,d=u.drilling;
 if(r!==undefined&&(!r||typeof r!=='object'||!Object.hasOwn(UNITS,r.type)||!fin(r.range,r.dmg,r.rof,r.speed,r.r,r.maxHp)||r.range<=0||r.maxHp<=0||r.rof<=0||r.speed<=0||r.dmg<0||typeof r.militia!=='boolean'))return false;
 if(d!==undefined&&(!d||typeof d!=='object'||!fin(d.x,d.z,d.facing,d.since)||Math.abs(d.x)>half||Math.abs(d.z)>half||!Number.isInteger(d.slot)||d.slot<0||!Number.isInteger(d.of)||d.of<1||d.of>FORMATION_RULES.maximumMembers||d.until!==undefined&&!fin(d.until)||d.ground!==undefined&&(!Number.isSafeInteger(d.ground)||d.ground<1)||d.job!==undefined&&(typeof d.job!=='string'||d.job.length>24)))return false;
 if(u.discipline!==undefined&&(!fin(u.discipline)||u.discipline<0||u.discipline>1))return false;
 return u.onCall===undefined||u.onCall===true;
}
export const workerMaxHp=(age:number)=>Math.round(UNITS.worker.hp*AGE_STAT[age]);
