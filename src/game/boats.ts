import {carryWay} from './sea/helm';
import {manPost} from './ships/stations';
import {crewPlaces,deckRise} from './ships/decks';
import {handAI,handOf} from './fighterHands';
import {enginePace} from './sea/bunkers';
import {stayedFor,openLine} from './strayPeople';
import {beginHullLossRecovery,hullLossRecoveryAI} from './hullLossRecovery';
import {seaExplorationOwnsBoat} from './seaExplorationReservations';
import {SAILING_RULES} from './sailingRules';
import {sailForce,sailRigProject,sailingWind} from './boatSailing';
import {offWindAngle,sailPolar,strengthFactor} from './wind';
import {planTemplate,sectionDef} from './ships/sections';
import{BOAT_CLASSES,BOAT_PRACTICE_RULES,boatClass,boatClassIssue,boatServiceProject,type NewBoatClass,type HullOrder}from'./boatClasses';
import{recordHullBuilt}from'./boatPractice';
import{planBoatProfile}from'./ships/profile';
import{workRuntime}from'./workRuntime';
import{hasTaskCommitment}from'./workCommitments';
import{boatExplorationAI,type BoatExploration}from'./boatExploration';
import{vesselLoad}from'./carriedLoad';
import{isDependent}from'./settlement';
import type {Game} from './sim';
import type {Unit,Building} from './types';
import {HAULAGE,beginHaulageWork,resumeHaulageProject} from './haulage';
import {waterNavigation} from './waterTravel';
import {waterChart} from './waterNavigation';
import {driftAt} from './riverCurrents';
import {navalSpeedFactor} from './navalFleet';
import {hullLimit} from './sea/harbour';
import {freightLoads,tradeOfHull} from './shipHold';
export type Riverboat={id:number;team:number;dock:number;x:number;y:number;z:number;facing:number;captain?:number;hp:number;capacity:number;hullClass?:NewBoatClass;exploration?:BoatExploration;sailRig?:import('./sailingRules').SailRig;/** Sectional hull plan id (src/game/ships, P5). Absent = the boat keeps its hullClass and behaves as before. */planId?:string;/** what she is out to do (sea/war.ts) */war?:import('./sea/war').WarOrder;/** how fiercely she burns */leak?:number;burning?:number;/** share of her oars still whole (absent = all) */oars?:number;/** goods taken from other ships, landed at her next harbour */prize?:import('./tradeByWater').HoldLot[]};
export const BOAT_COST={wood:BOAT_CLASSES.riverboat.wood,stone:BOAT_CLASSES.riverboat.stone,seconds:BOAT_CLASSES.riverboat.seconds,seats:BOAT_CLASSES.riverboat.seats};
// Gameplay tuning for more thrust with diminishing gains as resistance rises.
export const ROWING_CREW_EXPONENT = 0.12;
export function canRowRiverboat(g:Game,u:Unit){return u.hp>0&&(!u.prisoner||u.prisoner.phase==='released')&&!isDependent(g,u);}
export function riverboatRowers(g: Game, crew: Unit[]) {
 return crew.filter(u => u.boat?.phase === 'aboard' && canRowRiverboat(g,u)).length;
}
const rigs=new Map<string,{rig:number;oars:boolean;steam:boolean}>();
/** What drives a ship built by plan: how much her rig adds, and whether she has oars. */
export function driveOf(planId?:string){if(!planId)return null;let d=rigs.get(planId);if(!d){const p=planTemplate(planId);if(!p)return null;let rig=1;for(const id of p.sections){const s=sectionDef(id);if(s?.slot==='rig')rig*=s.speed;}
 rigs.set(planId,d={rig,oars:p.sections.some(id=>id==='propulsion.benches'||id==='propulsion.oars'||id==='keel.longDugout'||id==='keel.dugoutPair'||id==='keel.logs'),steam:p.sections.some(id=>id==='propulsion.steam'||id==='propulsion.screw'||id==='propulsion.motor')});}return d;}
/** Oars go in any wind, for as long as they are whole; a sail draws well with the wind behind or beside her and not at all against it. Set against the rig's own figure, which is an ordinary wind. */
export function windDrive(g:Game,b:Riverboat,heading:number):number{
 const d=driveOf(b.planId);if(!d||d.steam)return d?enginePace(b):1;const whole=.3+.7*(b.oars??1);if(d.rig<=1)return d.oars?whole:1;
 const w=sailingWind(g,b),sail=sailPolar(offWindAngle(heading,{toward:w.directionRadians}))*strengthFactor(w.strength);
 return d.oars?Math.max(whole/d.rig,Math.min(1.15,sail)):Math.max(.42,Math.min(1.2,sail));
}
export function riverboatLoadSpeed(g: Game, id: number) {
 const boat = g.state.boats?.find(b => b.id === id && b.hp > 0);
 if (!boat) return 1;
 const crew = boatCrew(g,id).filter(u => u.boat?.phase === 'aboard');
 const rowing = Math.pow(riverboatRowers(g,crew.filter(u=>u.team===boat.team)),ROWING_CREW_EXPONENT);
 const hull = boatClass(boat);
 const hullPace = boat.hullClass
  ? hull.speed * (BOAT_PRACTICE_RULES.minimumConditionSpeed +
    (1-BOAT_PRACTICE_RULES.minimumConditionSpeed)*Math.min(1,boat.hp/hull.maxHp))
  : 1;
 const force=sailForce(g,boat,g.state.units.find(u=>u.id===boat.captain)?.facing??boat.facing);
 return vesselLoad(boat,crew,freightLoads(g,id)).pace * Math.max(rowing*SAILING_RULES.minimumRaisedRowingFraction,rowing+force.bonus-force.drag) * hullPace * navalSpeedFactor(g,boat) * windDrive(g,boat,g.state.units.find(u=>u.id===boat.captain)?.facing??boat.facing);
}
const crewCache=new WeakMap<Game,{time:number;units:Unit[];count:number;boats:Map<number,Unit[]>}>();
export function boatCrew(g:Game,id:number){
 let cache=crewCache.get(g);if(!cache||cache.time!==g.state.time||cache.units!==g.state.units||cache.count!==g.state.units.length){cache={time:g.state.time,units:g.state.units,count:g.state.units.length,boats:new Map()};crewCache.set(g,cache);}
 let crew=cache.boats.get(id);if(!crew){crew=g.state.units.filter(u=>u.boat?.id===id);cache.boats.set(id,crew);}return crew.filter(u=>u.hp>0&&u.boat?.id===id);
}
export function beginRiverboat(g:Game,dock:number,team=0,unitId?:number,hullClass?:NewBoatClass){
 // Existing docks may predate the placement check or have lost launch water.
 const site=g.state.buildings.find(b=>b.id===dock&&b.team===team&&b.type==='dock'&&b.hp>0);
 if(site&&!riverboatWaterPoint(g,site.x,site.z)){
  if(team===0)g.banner('No clear launch water here. Choose another dock or wait for deeper water.',4);
  return false;
 }
 if(hullClass){if((g.state.boats??[]).filter(b=>b.team===team&&b.hp>0).length>=hullLimit(g,team))return false;const pending=g.state.haulageProjects?.find(p=>p.team===team&&p.work.hullOrder?.class===hullClass&&p.work.hullOrder.mode==='build');if(pending)return pending.work.paused?resumeHaulageProject(g,pending.id,unitId,dock):false;const issue=boatClassIssue(g,hullClass,team);if(issue){if(team===0)g.banner(issue,4);return false;}const s=BOAT_CLASSES[hullClass];return beginHaulageWork(g,'canoe',team,dock,unitId,{version:1,class:hullClass,mode:'build',paid:{wood:s.wood,stone:s.stone,cordage:s.cordage}});}
 const t=g.tribe(team);if(t.wood<BOAT_COST.wood||t.stone<BOAT_COST.stone){if(team===0)g.banner('Riverboat needs 40 logs and 4 stone',4);return false;}
 if((g.state.boats||[]).filter(b=>b.team===team&&b.hp>0).length>=hullLimit(g,team)){if(team===0)g.banner('No berth is free for another boat',4);return false;}
 const existing=new Set(g.state.units.filter(u=>u.haulageWork).map(u=>u.id));
 if(!beginHaulageWork(g,'canoe',team,dock,unitId))return false;
 const u=g.state.units.find(u=>u.team===team&&!existing.has(u.id)&&u.haulageWork)!;
 t.wood-=BOAT_COST.wood-HAULAGE.canoe.wood;t.stone-=BOAT_COST.stone-HAULAGE.canoe.stone;u.haulageWork!.vessel=true;u.haulageWork!.duration=BOAT_COST.seconds;const project=g.state.haulageProjects?.find(p=>p.id===u.haulageWork!.projectId);if(project){project.work.vessel=true;project.work.duration=BOAT_COST.seconds;}
 if(team===0)g.banner('Building a five-seat riverboat at the dock',4);return true;
}
export function riverboatWaterPoint(g:Game,x:number,z:number,radius=18){
 for(let r=0;r<=radius;r+=2)for(let i=0;i<(r===0?1:24);i++){
  const a=i*Math.PI/12,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
  if(Math.abs(px)>(g.world.size/2)-5||Math.abs(pz)>(g.world.size/2)-5)continue;
  if(g.height(px,pz)>=g.waterAt(px,pz)+.1)continue;
  // she may lie along the stream or across it
  const wet=([dx,dz]:readonly number[])=>g.height(px+dx,pz+dz)<g.waterAt(px+dx,pz+dz)+.1;
  if([[-1.5,0],[1.5,0],[0,-3],[0,3]].every(wet)||[[0,-1.5],[0,1.5],[-3,0],[3,0]].every(wet))return {x:px,z:pz};
 }
 return null;
}
export function launchRiverboat(g:Game,b:Building,hullClass?:NewBoatClass){
 if(hullClass&&(g.state.boats??[]).filter(p=>p.team===b.team&&p.hp>0).length>=hullLimit(g,b.team))return false;
 const p=riverboatWaterPoint(g,b.x,b.z);if(!p)return false;
 const spec=BOAT_CLASSES[hullClass??'riverboat'];const boat:Riverboat={id:g.id(),team:b.team,dock:b.id,...p,y:g.waterAt(p.x,p.z)+.16,facing:0,hp:spec.maxHp,capacity:spec.seats,...(hullClass?{hullClass}:{})};
 (g.state.boats??=[]).push(boat);if(hullClass)recordHullBuilt(g,b.team,hullClass);return true;
}
export function boardRiverboat(g:Game,id:number,people=g.selectedUnits(),team=0,preserveMission=false,reach=24){
 const b=g.state.boats?.find(b=>b.id===id&&b.team===team&&b.hp>0);if(!b)return 0;if(boatServiceProject(g,id)||sailRigProject(g,id)){if(team===0)g.banner('Finish or abandon this boat’s paid dock service before boarding',4);return 0;}
 let n=0;
 for(const u of people){
  if(boatCrew(g,id).length>=b.capacity)break;
  if(u.hp<=0||u.team!==b.team||u.boat||u.haulage||Math.hypot(u.x-b.x,u.z-b.z)>reach)continue;
  if(!preserveMission)g.interruptMission(u);u.boat={id,phase:'boarding'};crewCache.delete(g);u.haulage='canoe';u.order='hold';u.node=null;u.target=null;g.invalidateRoute(u);n++;
 }
 if(team!==0||preserveMission){/* other peoples, and crews about their own business, need no notice */}
 else if(!n)g.banner('Select nearby residents without carts, sleds or personal canoes to board',4);
 else g.banner(`${n} residents boarding · first aboard takes the helm`,4);
 g.workBoard.reset();return n;
}
/** The water body a hull is in. A hull moored against the bank can sit one or two cells off the sailable map; it belongs to the nearest sailable water within two cells. */
export function boatWaterLabel(nav:{width:number;labels:ArrayLike<number>},cell:number,size:number,x:number,z:number){
 const cx=Math.floor((x+size/2)/cell),cz=Math.floor((z+size/2)/cell);let best=0,bd=Infinity;
 for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){const ix=cx+dx,iz=cz+dz;if(ix<0||iz<0||ix>=nav.width||iz>=nav.width)continue;const l=nav.labels[iz*nav.width+ix];if(!l)continue;const d=dx*dx+dz*dz;if(d<bd){bd=d;best=l;}}
 return best;
}
export function riverboatDestination(g:Game,b:Pick<Riverboat,'x'|'z'>,x:number,z:number,closestWhenUnexplored=false){
 const nav=waterChart(g),cell=g.world.size/nav.width;
 const idx=(px:number,pz:number)=>Math.floor((pz+(g.world.size/2))/cell)*nav.width+Math.floor((px+(g.world.size/2))/cell);
 const label=boatWaterLabel(nav,cell,g.world.size,b.x,b.z);if(!label)return null;
 let best:{x:number;z:number}|null=null,score=Infinity;
 for(let dz=-8;dz<=8;dz++)for(let dx=-8;dx<=8;dx++){
  const px=x+dx*cell,pz=z+dz*cell;if(Math.abs(px)>(g.world.size/2)-5||Math.abs(pz)>(g.world.size/2)-5)continue;
  if(nav.labels[idx(px,pz)]!==label||g.height(px,pz)>=g.waterAt(px,pz)+.3)continue;
  const d=dx*dx+dz*dz;if(d<score){score=d;best={x:px,z:pz};}
 }
 // An order into unexplored ground sails as close as this water allows; a
 // refusal would reveal that hidden ground is not connected water (GW-07).
 if(!best&&closestWhenUnexplored&&!g.exploredAt(x,z))for(let i=0;i<nav.labels.length;i++){
  if(nav.labels[i]!==label)continue;
  const px=-(g.world.size/2)+(i%nav.width+.5)*cell,pz=-(g.world.size/2)+(Math.floor(i/nav.width)+.5)*cell;
  if(Math.abs(px)>(g.world.size/2)-5||Math.abs(pz)>(g.world.size/2)-5||g.height(px,pz)>=g.waterAt(px,pz)+.3)continue;
  const d=(px-x)**2+(pz-z)**2;if(d<score){score=d;best={x:px,z:pz};}
 }
 return best;
}
export function commandRiverboat(g:Game,id:number,x:number,z:number,preserveMission=false){
 const b=g.state.boats?.find(b=>b.id===id&&b.hp>0),u=b&&g.state.units.find(u=>u.id===b.captain&&u.hp>0);if(!b||!u||u.team!==b.team||u.boat?.id!==id||u.boat.phase!=='aboard'||!canRowRiverboat(g,u))return false;if(boatServiceProject(g,id)||sailRigProject(g,id)){g.banner('This hull is reserved for paid dock service',4);return false;}
 const p=riverboatDestination(g,b,x,z,b.team===0&&!preserveMission);if(!p){g.banner('No connected navigable water near that destination',4);return false;}
 if(!preserveMission){delete b.exploration;delete b.war;g.interruptMission(u);}u.order='move';u.tx=p.x;u.tz=p.z;u.target=null;u.node=null;g.invalidateRoute(u);return true;
}
/** Recall sails the same hull to a surviving friendly dock and then lands;
 * cargo stays on its original people until ordinary physical delivery. */
export function recallRiverboat(g:Game,id:number){
 const b=g.state.boats?.find(b=>b.id===id&&b.hp>0),captain=b&&g.state.units.find(u=>u.id===b.captain&&u.hp>0);if(!b||!captain)return false;if(boatServiceProject(g,id)||sailRigProject(g,id))return landRiverboat(g,id);
 const docks=g.state.buildings.filter(d=>d.team===b.team&&d.type==='dock'&&g.finished(d)).sort((a,c)=>Number(c.id===b.dock)-Number(a.id===b.dock)||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z));
 for(const dock of docks){const p=riverboatWaterPoint(g,dock.x,dock.z),dest=p&&riverboatDestination(g,b,p.x,p.z);if(!p||!dest||Math.hypot(dest.x-p.x,dest.z-p.z)>8)continue;
  b.exploration={originX:dest.x,originZ:dest.z,nextReviewAt:g.state.time,returning:true,reason:'recall',landOnReturn:true};captain.order='move';captain.tx=dest.x;captain.tz=dest.z;g.invalidateRoute(captain);return true;
 }
 delete b.exploration;captain.order='hold';captain.workReason='Recall needs a friendly dock on this connected water · crew and cargo retained';g.invalidateRoute(captain);return false;
}
export function landRiverboat(g:Game,id:number,preferred?:{x:number;z:number}){
 const b=g.state.boats?.find(b=>b.id===id&&b.hp>0);if(!b)return false;
 delete b.exploration;const crew=boatCrew(g,id);let n=0;
 for(const u of crew){
  let point:{x:number;z:number}|null=preferred&&Math.hypot(preferred.x-b.x,preferred.z-b.z)<=10&&g.walkable(preferred.x,preferred.z)&&g.height(preferred.x,preferred.z)>g.waterAt(preferred.x,preferred.z)+.3?preferred:null;
  if(preferred&&!point)continue;
  for(let r=2;r<=10&&!point;r+=1)for(let i=0;i<24;i++){
   const a=i*Math.PI/12,x=b.x+Math.cos(a)*r,z=b.z+Math.sin(a)*r;
   if(g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.3&&[[-1,0],[1,0],[0,-1],[0,1]].every(([dx,dz])=>g.walkable(x+dx,z+dz))){point={x,z};break;}
  }
  if(!point)continue;
  u.boat={id,phase:'landing',...point};u.order='hold';g.invalidateRoute(u);n++;
 }
 if(n){b.captain=undefined;if(b.team===0&&!tradeOfHull(g,id))g.banner('Landing party disembarking; the boat stays moored here',4);}
 else if(b.team===0)g.banner('Bring the boat within 10 m of a gentle landing shore',4);
 return n>0;
}
/** Between ship and shore a steep bank stops ordinary walking. After a moment they climb it by hand, straight across. Returns true while they do. */
const bank=new WeakMap<Unit,{x:number;z:number;at:number;phase:string}>();
export function scramble(g:Game,u:Unit,to:{x:number;z:number},dt:number,reach:number){
 const phase=u.boat?.phase??'',old=bank.get(u),now=g.state.time;
 if(!old||old.phase!==phase||Math.hypot(old.x-u.x,old.z-u.z)>.6&&now-old.at<4||now<old.at){bank.set(u,{x:u.x,z:u.z,at:now,phase});return false;}
 const d=Math.hypot(to.x-u.x,to.z-u.z);if(now-old.at<4||d>reach||d<.01)return false;
 const step=Math.min(d,1.3*dt);u.x+=(to.x-u.x)*step/d;u.z+=(to.z-u.z)*step/d;u.y=Math.max(g.travelHeight(u.x,u.z),g.waterAt(u.x,u.z)-.6);u.facing=Math.atan2(to.x-u.x,to.z-u.z);u.stuckT=0;return true;
}
/** People on foot who see their boat below a bank they cannot walk down: by hand, unless something built is in the way. */
export const downTheBank=(g:Game,u:Unit,to:{x:number;z:number},dt:number)=>Math.hypot(to.x-u.x,to.z-u.z)<=14&&openLine(g,u,to)&&scramble(g,u,to,dt,14);
/** A hull that has got no further for a while: thrown up on the shore it is shoved back to the nearest water, and the last lengths to a landing are poled. True when it is where it was going. */
function workFree(g:Game,u:Unit,dt:number):boolean{
 if(stayedFor(g,u)<R_FREE.after)return false;const depth=(x:number,z:number)=>g.waterAt(x,z)-g.height(x,z);let to:{x:number;z:number}|undefined;
 if(depth(u.x,u.z)<.15){for(let r=1;r<=R_FREE.metres&&!to;r++)for(let i=0;i<24&&!to;i++){const x=u.x+Math.cos(i*Math.PI/12)*r,z=u.z+Math.sin(i*Math.PI/12)*r;if(depth(x,z)>=.5)to={x,z};}}
 else if(Math.hypot(u.tx-u.x,u.tz-u.z)<=R_FREE.metres&&Array.from({length:14},(_,i)=>(i+1)/14).every(f=>depth(u.x+(u.tx-u.x)*f,u.z+(u.tz-u.z)*f)>=.15))to={x:u.tx,z:u.tz};
 if(!to)return false;const d=Math.hypot(to.x-u.x,to.z-u.z),step=Math.min(d,dt);if(d>1e-3){u.x+=(to.x-u.x)*step/d;u.z+=(to.z-u.z)*step/d;u.y=g.waterAt(u.x,u.z);u.facing=Math.atan2(to.x-u.x,to.z-u.z);g.paths.delete(u.id);}
 return Math.hypot(u.tx-u.x,u.tz-u.z)<.5;
}
const R_FREE={after:15,metres:14} as const;
export function riverboatAI(g:Game,u:Unit,dt:number){
 if(hullLossRecoveryAI(g,u,dt))return true;
 const ride=u.boat;if(!ride)return false;
 const b=g.state.boats?.find(b=>b.id===ride.id&&b.hp>0);
 if(!b){beginHullLossRecovery(g,u,ride.id);return hullLossRecoveryAI(g,u,dt);}
 if(ride.phase==='boarding'){
  u.tx=b.x;u.tz=b.z;u.workReason='Boarding riverboat';
  if(Math.hypot(u.x-b.x,u.z-b.z)>1.5&&!scramble(g,u,b,dt,24)){g.steer(u,dt);return true;}
  if(Math.hypot(u.x-b.x,u.z-b.z)>1.5)return true;
  ride.phase='aboard';u.order='hold';if(u.team===b.team&&canRowRiverboat(g,u))b.captain??=u.id;g.invalidateRoute(u);
 }
 if(ride.phase==='landing'){
  u.tx=ride.x!;u.tz=ride.z!;u.workReason='Disembarking';
  if(Math.hypot(u.x-u.tx,u.z-u.tz)>1||!g.walkable(u.x,u.z)||g.height(u.x,u.z)<=g.waterAt(u.x,u.z)+.3){if(!scramble(g,u,{x:u.tx,z:u.tz},dt,14))g.steer(u,dt);return true;}
  u.boat=undefined;u.haulage=undefined;u.order='idle';u.node=null;g.invalidateRoute(u);g.workBoard.reset();return true;
 }
 if(boatServiceProject(g,b.id)||sailRigProject(g,b.id)){if(b.captain===u.id)u.order='hold';u.workReason='Moored for paid hull service · crew and cargo retained';return true;}
 if(b.captain===u.id&&(u.team!==b.team||!canRowRiverboat(g,u))){delete b.captain;u.order='hold';}
 if(b.captain===u.id){
  const exploring=boatExplorationAI(g,b,u);
  if(!exploring)u.workReason=u.order==='move'?(b.sailRig?.raised?'Sailing and rowing':'Rowing riverboat'):'At the helm · click a water destination';
  // a blow taken in the fight can leave the helmsman reckoned at the sea floor; the ship would lie there for ever
  if(u.y<b.y-.6)u.y=b.y;
  if(u.order==='move'&&(workFree(g,u,dt)||g.steer(u,dt))){u.order='hold';}
 }else{u.workReason='Aboard riverboat';if(handOf(u))handAI(g,u,dt);}
 return true;
}
/** Mooring reach of a hull's own finished dock: a ferry is tied up there, not carried off by the current. */
export const RIVERBOAT_MOORING_METRES=14;
/** The current moves a hull only while it is under way or truly adrift. A hull tied up at its own dock,
 * one people are walking to board, or one whose helm is holding station for orders stays put; a drift
 * step never carries a hull over a fall it could not be rowed back up. */
function applyBoatDrift(g:Game,b:Riverboat,dt:number,captain?:Unit){
 if(!(dt>0))return;
 if(captain?captain.order!=='move':boatCrew(g,b.id).length>0)return;
 if(!captain&&(tradeOfHull(g,b.id)||g.state.coastalVoyages?.some(v=>v.boatId===b.id&&v.phase!=='complete'&&v.phase!=='lost')))return; // made fast at the landing while its crew are ashore
 if(!captain){const dock=g.state.buildings.find(d=>d.id===b.dock&&d.team===b.team&&d.type==='dock'&&d.hp>0&&g.finished(d));if(dock&&Math.hypot(dock.x-b.x,dock.z-b.z)<=RIVERBOAT_MOORING_METRES)return;}
 const d=driftAt(g,b.x,b.z);if(!d.x&&!d.z)return;
 const x=b.x+d.x*dt,z=b.z+d.z*dt;
 if(g.height(x,z)>=g.waterAt(x,z)+.3||g.waterAt(b.x,b.z)-g.waterAt(x,z)>.5)return;
 const nav=waterNavigation(g,true),cell=g.world.size/nav.width,half=g.world.size/2;
 const idx=(px:number,pz:number)=>Math.floor((pz+half)/cell)*nav.width+Math.floor((px+half)/cell);
 const i=idx(x,z);if(i<0||i>=nav.labels.length||!nav.labels[i]||nav.labels[i]!==nav.labels[idx(b.x,b.z)])return;
 b.x=x;b.z=z;
}

export function syncRiverboats(g:Game,dt=0){
 if(dt>0&&Math.floor(g.state.time)!==Math.floor(g.state.time-dt))leaveStrangeBoats(g);
 for(const b of g.state.boats||[]){
  const aboard=boatCrew(g,b.id).filter(u=>u.boat?.phase==='aboard');
  let captain=aboard.find(u=>u.id===b.captain&&u.team===b.team&&canRowRiverboat(g,u));
  if(!captain){captain=aboard.find(u=>u.team===b.team&&canRowRiverboat(g,u));if(captain){b.captain=captain.id;captain.order='hold';}}
  if(captain&&b.planId)carryWay(g,b,captain,g.travelSpeed(captain),dt);
  if(captain){b.x=captain.x;b.z=captain.z;b.facing=captain.facing;}
  else {delete b.captain;if(!boatCrew(g,b.id).some(u=>u.boat?.phase==='boarding'))delete b.exploration;}
  applyBoatDrift(g,b,dt,captain);
  if(captain){captain.x=b.x;captain.z=b.z;}
  b.y=g.waterAt(b.x,b.z)+.16;if(captain&&b.planId&&planTemplate(b.planId)?.medium!=='underwater')captain.y=b.y+deckRise(b,0);
  let seat=0;const at=crewPlaces(b),under=planTemplate(b.planId??'')?.medium==='underwater'/* below, in the hull */,plan=b.planId?boatClass(b):undefined,across=plan&&plan.beam>=4?3:2,rows=Math.max(1,Math.ceil((aboard.length-1)/across)),step=plan?Math.min(1.2,plan.length*.7/rows):0;
  for(let i=0;i<aboard.length;i++){
   const u=aboard[i];if(u===captain)continue;
   if(at&&!under&&manPost(g,b,u,seat,dt)){seat++;continue;}
   if(at&&!under&&seat<at.length){const p=at[seat++],s=Math.sin(b.facing),c=Math.cos(b.facing);u.x=b.x+c*p.side+s*p.along;u.z=b.z-s*p.side+c*p.along;u.y=b.y+p.rise;u.facing=p.row?b.facing+Math.PI:b.facing;u.vx=0;u.vz=0;continue;}
   if(plan){const k=seat++,row=Math.floor(k/across),side=(k%across-(across-1)/2)*Math.min(1.1,plan.beam*.55/(across-1)),z=(row-(rows-1)/2)*step;u.x=b.x+Math.cos(b.facing)*side+Math.sin(b.facing)*z;u.z=b.z-Math.sin(b.facing)*side+Math.cos(b.facing)*z;u.y=under?b.y-2.6:b.y+deckRise(b,z);u.facing=b.facing;u.vx=0;u.vz=0;continue;}
   const offset=(i-2)*.8;if(b.hullClass){const k=seat++,side=b.hullClass==='scoutCanoe'?0:(k%2?1:-1)*.8,z=b.hullClass==='scoutCanoe'?-1.2:(Math.floor(k/2)-1.5)*1.2;u.x=b.x+Math.cos(b.facing)*side+Math.sin(b.facing)*z;u.z=b.z-Math.sin(b.facing)*side+Math.cos(b.facing)*z;}else{u.x=b.x+Math.sin(b.facing)*offset;u.z=b.z+Math.cos(b.facing)*offset;}u.y=b.y;u.facing=b.facing;u.vx=0;u.vz=0;
  }
 }
}

/** Service works on the same owned hull at this actual shore workplace. */
export function hullServicePhysicalIssue(g:Game,id:number,dock:Building,team:number){const b=g.state.boats?.find(b=>b.id===id&&b.team===team&&b.hp>0&&b.hullClass);if(!b)return'The original owned hull is unavailable';if(sailRigProject(g,id))return'Finish the paid sail fitting first';if(dock.team!==team||dock.type!=='dock'||!g.finished(dock))return'Finish an owned service dock';if(Math.hypot(b.x-dock.x,b.z-dock.z)>BOAT_PRACTICE_RULES.serviceMooringMeters)return'Moor the actual boat at this dock';if(seaExplorationOwnsBoat(g,id))return'Finish or recall the sea exploration before reserving this hull for service';if(g.state.coastalVoyages?.some(v=>v.boatId===id&&!['complete','lost'].includes(v.phase)))return'Finish or recall the paid voyage before reserving this hull for service';if(b.exploration||boatCrew(g,id).some(u=>u.boat?.phase==='aboard'&&u.order==='move'||hasTaskCommitment(u,'boat')||u.visit||u.trade))return'Finish the crew’s voyage and stop the hull at the dock first';return null;}
export function beginBoatService(g:Game,id:number,dockId:number,team=0,unitId?:number){const b=g.state.boats?.find(b=>b.id===id&&b.team===team&&b.hullClass&&b.hp>0),dock=g.state.buildings.find(d=>d.id===dockId);if(!b||!dock)return false;const pending=boatServiceProject(g,id);if(pending)return pending.work.paused?resumeHaulageProject(g,pending.id,unitId,dockId):false;const issue=hullServicePhysicalIssue(g,id,dock,team);if(issue){if(team===0)g.banner(issue,4);return false;}const s=boatClass(b);if(b.hp>=s.maxHp-1e-8)return false;const missing=1-b.hp/s.maxHp,order:HullOrder={version:1,class:b.hullClass!,mode:'service',boatId:id,startHp:b.hp,paid:{wood:Math.max(1,Math.ceil(s.wood*missing*BOAT_PRACTICE_RULES.serviceCostFraction)),stone:0,cordage:Math.max(1,Math.ceil(s.cordage*missing*BOAT_PRACTICE_RULES.serviceCostFraction))},...(b.planId&&planBoatProfile(b.planId)?{planId:b.planId}:{})};return beginHaulageWork(g,'canoe',team,dockId,unitId,order);}
export function completeHullService(g:Game,dock:Building,order:HullOrder){if(order.mode!=='service'||hullServicePhysicalIssue(g,order.boatId!,dock,dock.team))return false;const b=g.state.boats!.find(b=>b.id===order.boatId&&b.team===dock.team&&b.hullClass===order.class)!;if(!b)return false;const maximum=boatClass(b).maxHp;b.hp=Math.min(maximum,b.hp+(maximum-order.startHp!));if(b.hp>=maximum-1e-8)b.hp=maximum;return true;}
export function abandonBoatService(g:Game,id:number,team=0){const p=boatServiceProject(g,id);if(!p||p.team!==team)return false;const u=g.state.units.find(u=>u.id===p.actorId);if(u?.haulageWork?.projectId===p.id){u.haulageWork=undefined;if(u.order==='hold')u.order='idle';}const j=workRuntime(g);j.finish(`haulage:${p.id}`,true);j.forget(`haulage:${p.id}`);g.state.haulageProjects=g.state.haulageProjects!.filter(q=>q!==p);g.workBoard.reset();return true;}

export function boatConstructionIssue(g:Game,kind:keyof typeof BOAT_CLASSES,dockId?:number,team=0){const t=g.tribe(team),s=BOAT_CLASSES[kind];if(!t)return'No living boat owner';const pending=g.state.haulageProjects?.find(p=>p.team===team&&p.work.vessel&&!p.work.sailRigOrder&&(p.work.hullOrder?.class??'riverboat')===kind&&p.work.hullOrder?.mode!=='service');if(pending)return pending.work.paused?null:'The paid hull already has an active builder';const issue=boatClassIssue(g,kind,team);if(issue)return issue;const docks=g.state.buildings.filter(b=>b.team===team&&b.type==='dock'&&g.finished(b)&&(dockId===undefined||b.id===dockId));if(!docks.length)return'Finish an actual dock for hull work';if(t.wood<s.wood||t.stone<s.stone||(t.items?.cordage??0)<s.cordage)return`Need ${s.wood} logs, ${s.stone} stone${s.cordage?` and ${s.cordage} delivered cordage`:''}`;if(!g.state.units.some(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!u.haulage&&!u.buildOrder&&!u.resting&&!u.shelterId&&!hasTaskCommitment(u)&&!u.jobLock&&u.carry===0&&['idle','hold','gather'].includes(u.order)&&docks.some(b=>g.interactionSpot(u,b))))return'Need an empty-handed available adult and a reachable dock bench';return null;}
export function boatServiceQuote(b:Riverboat){if(!b.hullClass)return null;const s=boatClass(b),missing=Math.max(0,1-b.hp/s.maxHp);return{wood:Math.max(1,Math.ceil(s.wood*missing*BOAT_PRACTICE_RULES.serviceCostFraction)),stone:0,cordage:Math.max(1,Math.ceil(s.cordage*missing*BOAT_PRACTICE_RULES.serviceCostFraction)),seconds:BOAT_PRACTICE_RULES.serviceWorkSeconds};}

/** Whoever has changed sides, or whose ship is gone, does not stay aboard it: they step onto the nearest shore, or are brought home. */
export function leaveStrangeBoats(g:Game){
 for(const u of g.state.units){if(!u.boat||u.hp<=0)continue;const b=g.state.boats?.find(b=>b.id===u.boat!.id);if(b&&b.team===u.team)continue;
  let at:{x:number;z:number}|undefined;for(let r=2;r<=140&&!at;r+=3)for(let i=0;i<16;i++){const a=i*Math.PI/8,x=u.x+Math.cos(a)*r,z=u.z+Math.sin(a)*r;if(g.withinWorld(x,z,2)&&g.walkable(x,z)){at={x,z};break;}}
  if(!at){const h=g.campOf(u.team),spot=h&&g.nearestWalk({...u,x:h.x,z:h.z} as Unit,h.x,h.z);if(!spot)continue;at=spot;}
  u.boat=undefined;u.haulage=undefined;u.x=at.x;u.z=at.z;u.y=g.height(at.x,at.z);u.order='idle';u.node=null;u.target=null;u.workReason='';g.invalidateRoute(u);crewCache.delete(g);
 }
}
