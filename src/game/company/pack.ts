import type {Game} from '../sim';
import type {Unit} from '../types';
import {assignCompanies,callShape,doctrineOf,formationOf} from '../combatDoctrine';
import {FORMATION_PROFILES} from '../formations';
import {commanderOf,commandersState,type Commander} from '../commanders';
import {isLeaving,isRouted} from '../battleState';
import {eachNear,moments} from '../strike';
import {tellPace} from '../looseBody';
import {releaseGuardDuty} from '../guardDuty';
import {orderAssault} from '../battle';
import {raiseLeader} from './life';

/** Companies packed up for the road: one column, four abreast, the leader at its head, shooters and guns behind the foot. One order moves all of it.
 * Unfolded, it is a battle line that looks where it was told to. The same for every people. */
export const PACK={least:4,/** a foe this near and the column opens by itself */alarm:34,/** what makes them hurry into line */drilled:.25,foe:70} as const;
type P={x:number;z:number};
const fit=(u:Unit)=>u.hp>0&&!u.prisoner&&u.boat?.phase!=='aboard'&&u.gunId===undefined/* its crew stays with the gun */&&(u.type!=='worker'||!!u.militia);
/** Leaders of these people, and everybody who marches under them. */
export function wholeCompanies(g:Game,units:readonly Unit[]):{men:Unit[];heads:Commander[]}{
 const heads=[...new Set(units.map(u=>commanderOf(g,u.id)).filter((c):c is Commander=>!!c&&c.kind==='army'))],ids=new Set([...units.map(u=>u.id),...heads.flatMap(c=>[c.unitId,...c.memberIds])]);
 return {men:g.state.units.filter(u=>ids.has(u.id)&&fit(u)),heads};
}
export const isPacked=(g:Game,u:Unit)=>commanderOf(g,u.id)?.packed!==undefined;
export const allPacked=(g:Game,units:readonly Unit[])=>{const walk=units.filter(u=>u.gunId===undefined);return walk.length>0&&walk.every(u=>isPacked(g,u));};
const middle=(l:readonly Unit[]):P=>({x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length});
const foesNear=(g:Game,team:number,at:P,r:number)=>{let n=0,x=0,z=0,d=Infinity;eachNear(g,at.x,at.z,r,(o,q)=>{if(o.team===team||!fit(o)||isLeaving(o)||!g.isFoe(team,o.team)||team===0&&!g.visibleAt(o.x,o.z))return;n++;x+=o.x;z+=o.z;d=Math.min(d,q);});return n?{n,x:x/n,z:z/n,d}:undefined;};
/** Send them to their places; `fight` keeps them ready to strike on the way. */
function toPlaces(g:Game,men:readonly Unit[],slots:readonly {ox:number;oz:number}[],at:P,why:string){
 men.forEach((u,i)=>{releaseGuardDuty(g,u.id);delete u.standingGuard;g.interruptMission(u);
  const p=g.nearestWalk(u,at.x+slots[i].ox,at.z+slots[i].oz)??{x:at.x+slots[i].ox,z:at.z+slots[i].oz};
  u.target=null;u.node=null;u.pillage=-1;u.attackDestination=null;u.stationOnArrival=true;u.order='move';u.tx=p.x;u.tz=p.z;u.workReason=why;g.invalidateRoute(u);});
}
/** Gather into one column where they stand, looking the way they look. */
export function packUp(g:Game,units:readonly Unit[]):{accepted:boolean;reason:string}{
 const listening=units.filter(u=>fit(u)&&!isRouted(u));if(!doctrineOf(g)?.formations||listening.length<PACK.least)return{accepted:false,reason:`At least ${PACK.least} fighters make a column`};
 const free=listening.filter(u=>!commanderOf(g,u.id)),led=listening.length>free.length;if(!led||free.length>=8)raiseLeader(g,free);
 const {men,heads}=wholeCompanies(g,listening),go=men.filter(u=>!isRouted(u));if(!heads.length)return{accepted:false,reason:'Nobody can lead them now'};
 for(const c of heads)c.packed=g.state.time;
 const m=middle(go);let sx=0,sz=0;for(const u of go){sx+=Math.sin(u.facing);sz+=Math.cos(u.facing);}const face=Math.atan2(sx,sz),deep=Math.ceil(go.length/4)*FORMATION_PROFILES.column.spacing/2,at={x:m.x+Math.sin(face)*deep,z:m.z+Math.cos(face)*deep};
 const slots=assignCompanies(g,go,at.x,at.z,'column',true,false,face);if(!slots){for(const c of heads)delete c.packed;return{accepted:false,reason:'They cannot form up now'};}
 callShape(g,go);toPlaces(g,go,slots,at,'Falling in for the march');return{accepted:true,reason:`${go.length} in one column`};
}
/** Open into the battle line: the middle of the front at `at`, looking along `facing`. */
export function unfold(g:Game,units:readonly Unit[],at:P,facing:number):{accepted:boolean;reason:string}{
 const {men,heads}=wholeCompanies(g,units),go=men.filter(u=>!isRouted(u));if(!go.length)return{accepted:false,reason:'They will not listen now'};
 for(const c of heads)delete c.packed;
 const shape=doctrineOf(g)?.preferred,slots=assignCompanies(g,go,at.x,at.z,shape==='column'?'line':shape,true,false,facing);if(!slots)return{accepted:false,reason:'They cannot form up now'};
 callShape(g,go);toPlaces(g,go,slots,at,'Taking their place in the line');
 const drill=go.reduce((n,u)=>n+(u.discipline??0),0)/go.length;if(drill>=PACK.drilled||foesNear(g,go[0].team,middle(go),PACK.foe))tellPace(g,go,true);
 return{accepted:true,reason:`${go.length} form a line`};
}
/** A column that meets the enemy opens by itself, towards him. */
export function tickPacked(g:Game,by:ReadonlyMap<number,Unit>){
 for(const c of commandersState(g)?.roster??[]){
  if(c.packed===undefined)continue;const lead=by.get(c.unitId);if(!lead||c.status!=='serving'){delete c.packed;continue;}
  const men=[lead,...c.memberIds.map(id=>by.get(id)).filter((u):u is Unit=>!!u)];
  if(men.some(u=>u.order==='attack'&&!!u.target)){fightOn(g,c,men);continue;}
  const struck=men.some(u=>g.state.time-(moments.get(u)?.hurtAt??-9)<1.5),foe=foesNear(g,c.team,lead,PACK.alarm);
  if(foe&&lead.order==='attackmove'){delete c.packed;orderAssault(g,men.filter(u=>!isLeaving(u)),foe);continue;}
  if(foe&&(struck||lead.order==='hold'&&foe.d<PACK.alarm*.7)){const m=middle(men);unfold(g,men,{x:m.x+(foe.x-m.x)/(Math.hypot(foe.x-m.x,foe.z-m.z)||1)*3,z:m.z+(foe.z-m.z)/(Math.hypot(foe.x-m.x,foe.z-m.z)||1)*3},Math.atan2(foe.x-m.x,foe.z-m.z));}
 }
}
function fightOn(g:Game,c:Commander,men:readonly Unit[]){delete c.packed;const gr=formationOf(g,men[0]);if(gr?.kind==='column')gr.kind=doctrineOf(g)?.preferred??'line';}
