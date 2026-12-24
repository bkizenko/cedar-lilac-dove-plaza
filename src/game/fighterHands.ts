import type {Game} from './sim';
import type {Unit} from './types';
import {fighter,nearestEnemy,orderAssault,withdrawFighters} from './battle';
import {isLeaving} from './battleState';
import {assignFormation,doctrineOf,formationOf} from './combatDoctrine';
import {noteSwing,strikeSide} from './strike';
import {strikeRecovery} from './combatSpacing';
import {swingCue} from './fightCues';
import {SHIELD_BEARERS} from './combatCounters';
import {FORMATION_RULES} from './formations';

/** One fighter moved by the player's own hands, eye to eye with the enemy, and the company that goes with them. The body, the arms, the breath,
 * the wounds and what a blow does are those of the village: only the deciding is the player's. Nothing here is saved. */
export const HAND_RULES={/** a hand that has not moved for this long lets go */letGo:.8,/** half the width a blow sweeps, as a cosine */sweep:.55,/** how near the middle of the view a mark must be to be shot at */aim:.965,
 /** what a raised guard lets through from the front: with a shield, without */shield:.18,guard:.42,guardPace:.55,missRecovery:.65,
 /** the company */companyMeters:26,followBack:3.5,followAhead:7,lineAhead:4,refreshSeconds:.6} as const;
const R=HAND_RULES;
type Point={x:number;z:number};
export type Hand={yaw:number;run:boolean;guard:boolean;strike:boolean;at:number;moved:number;px:number;pz:number;/** last blow that met someone, for the picture */hitAt:number;swungAt:number;said:string};
const hands=new WeakMap<Unit,Hand>();
/** Unit.facing of someone looking along this camera turn. */
export const facingOf=(yaw:number)=>Math.atan2(-Math.sin(yaw),-Math.cos(yaw));
export const handOf=(u:Unit)=>hands.get(u);
export const byHand=(g:Game,u:Unit)=>{const h=hands.get(u);return !!h&&g.state.time-h.at<=R.letGo&&h.at<=g.state.time;};
export function takeHand(g:Game,u:Unit):Hand{
 const h:Hand={yaw:0,run:false,guard:false,strike:false,at:g.state.time,moved:0,px:u.x,pz:u.z,hitAt:-1e9,swungAt:-1e9,said:''};hands.set(u,h);
 g.interruptMission(u);delete u.rout;u.target=null;u.node=null;u.pillage=-1;u.order='hold';u.stationOnArrival=true;u.tx=u.x;u.tz=u.z;u.workReason='You';return h;
}
export function dropHand(g:Game,u:Unit){if(!hands.delete(u)||u.hp<=0)return;u.order='hold';u.stationOnArrival=true;u.target=null;u.tx=u.x;u.tz=u.z;u.workReason='Waiting for orders';}
/** Share of a blow that comes through a raised guard. 1 when nobody holds one up. */
export function guardTurns(g:Game,u:Unit,from:Point):number{const h=hands.get(u);if(!h?.guard||!byHand(g,u)||strikeSide(u,from)!=='front')return 1;h.said='Blocked';h.hitAt=g.state.time;return SHIELD_BEARERS.has(u.type)?R.shield:R.guard;}
export const guarding=(g:Game,u:Unit)=>byHand(g,u)&&!!hands.get(u)!.guard;

/** The foe this one would strike or shoot now: for a blow whoever stands before them, for a shot whoever the middle of the view rests on. */
export function markOf(g:Game,u:Unit,yaw:number):Unit|null{
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw),far=u.range>=8;let best:Unit|null=null,low=Infinity;
 for(const f of g.state.units){
  if(f.hp<=0||f.team===u.team||f.prisoner||f.shelterId||!g.isFoe(u.team,f.team)||!g.visibleAt(f.x,f.z))continue;
  const dx=f.x-u.x,dz=f.z-u.z,d=Math.hypot(dx,dz)||.01;if(d>u.range+f.r+(far?0:.5))continue;
  const c=(dx*fx+dz*fz)/d;if(c<(far?d<4?.8:R.aim:R.sweep))continue;
  const s=far?(1-c)*60+d*.05:d-(c-R.sweep);if(s<low){low=s;best=f;}
 }
 return best;
}
/** The player's own fighter does in this tick what the hands say. True: no other thinking for this one. */
export function handAI(g:Game,u:Unit,dt:number):boolean{
 const h=hands.get(u);if(!h)return false;
 if(!byHand(g,u)||u.prisoner||u.hp<=0||u.rout){hands.delete(u);return false;}
 u.cd=Math.max(0,u.cd-dt);u.facing=facingOf(h.yaw);u.order='hold';u.target=null;
 const step=Math.hypot(u.x-h.px,u.z-h.pz);if(dt>0){u.vx=(u.x-h.px)/dt;u.vz=(u.z-h.pz)/dt;}u.stride+=step*3.6;h.moved=dt>0?step/dt:0;h.px=u.x;h.pz=u.z;u.tx=u.x;u.tz=u.z;
 if(h.strike&&!h.guard&&u.cd<=0){
  const t=markOf(g,u,h.yaw),far=u.range>=8;
  if(t){u.target=t;u.cd=strikeRecovery(g,u,t);const before=t.hp;if(u.type==='archer'||u.type==='ranger')g.fireArrow(u,t);else g.dealDamage(u,t);noteSwing(g,u);swingCue(g,u);h.swungAt=g.state.time;if(!far&&t.hp<before){h.hitAt=g.state.time;h.said=t.hp<=0||t.rout?'Down':'Hit';}}
  else if(!far){u.cd=u.rof*R.missRecovery;swingCue(g,u);h.swungAt=g.state.time;h.said='';}
 }
 return true;
}

// -- the company ------------------------------------------------------------------------------------------------------------
export type CompanyOrder='follow'|'hold'|'charge'|'back'|'line';
export const COMPANY_ORDERS:readonly [CompanyOrder,string][]=[['follow','Follow me'],['hold','Hold'],['charge','Charge'],['back','Fall back'],['line','Form line']];
export type Company={leader:Unit;ids:Set<number>;order:CompanyOrder;slots:Map<number,Point>|null;at:number};
const able=(u:Unit)=>u.hp>0&&u.team===0&&fighter(u)&&!u.rout; // those falling back in order still listen
/** Those who go with this fighter: the ones picked together with them, else their own company, else whoever stands near. */
export function companyFor(g:Game,leader:Unit,picked:readonly Unit[]=[]):Company{
 const group=formationOf(g,leader)?.memberIds,near=(l:Unit[])=>l.sort((a,b)=>Math.hypot(a.x-leader.x,a.z-leader.z)-Math.hypot(b.x-leader.x,b.z-leader.z)).slice(0,FORMATION_RULES.maximumMembers-1);
 const all=g.state.units.filter(u=>u!==leader&&able(u)),chosen=picked.length>1?all.filter(u=>picked.includes(u)):group?all.filter(u=>group.includes(u.id)):all.filter(u=>Math.hypot(u.x-leader.x,u.z-leader.z)<R.companyMeters);
 return{leader,ids:new Set(near(chosen).map(u=>u.id)),order:'hold',slots:null,at:-1e9};
}
export const companyOf=(g:Game,c:Company)=>g.state.units.filter(u=>c.ids.has(u.id)&&u!==c.leader&&able(u));
const ahead=(yaw:number)=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});
/** Ranks round the leader, looking where the leader looks. */
function ranks(g:Game,c:Company,yaw:number,us:Unit[],by:number):void{
 const f=ahead(yaw),x=c.leader.x+f.x*by,z=c.leader.z+f.z*by,slots=us.length>=FORMATION_RULES.minimumMembers?assignFormation(g,us,x,z,false,doctrineOf(g)?.preferred,true,facingOf(yaw)):undefined;
 const right={x:-f.z,z:f.x};c.slots=new Map(us.map((u,i)=>[u.id,slots?{x:slots[i].ox,z:slots[i].oz}:{x:right.x*(i-(us.length-1)/2)*2,z:right.z*(i-(us.length-1)/2)*2}]));
}
function go(g:Game,u:Unit,x:number,z:number,fight:boolean,why:string){
 const p=g.nearestWalk(u,x,z)??{x,z};u.assault=undefined;u.pillage=-1;u.target=null;u.node=null;u.stationOnArrival=true;u.tx=p.x;u.tz=p.z;u.order=fight?'attackmove':'move';u.attackDestination=fight?{x:p.x,z:p.z}:null;u.workReason=why;g.invalidateRoute(u);
}
/** Give the company one plain order. Returns how many heard it. */
export function orderCompany(g:Game,c:Company,order:CompanyOrder,yaw:number):number{
 const us=companyOf(g,c);if(!us.length)return 0;c.order=order;c.slots=null;c.at=g.state.time;
 if(order==='back')return withdrawFighters(g,us,'order');
 for(const u of us)g.interruptMission(u);
 if(order==='charge'){
  // At those the leader looks at, else at whoever is nearest.
  const f=ahead(yaw),l=c.leader;let mark:Unit|null=null,low=Infinity;
  for(const e of g.state.units){if(e.hp<=0||e.team===0||e.prisoner||isLeaving(e)||!g.isFoe(0,e.team)||!g.visibleAt(e.x,e.z))continue;const dx=e.x-l.x,dz=e.z-l.z,d=Math.hypot(dx,dz);if(d>60)continue;const s=d*(1.6-(dx*f.x+dz*f.z)/(d||1));if(s<low){low=s;mark=e;}}
  const at=mark??nearestEnemy(g,us);if(!at){c.order='follow';return orderCompany(g,c,'follow',yaw);}
  return orderAssault(g,us,{x:at.x,z:at.z});
 }
 if(order==='hold'){for(const u of us){u.order='hold';u.stationOnArrival=true;u.target=null;u.assault=undefined;u.attackDestination=null;u.tx=u.x;u.tz=u.z;u.workReason='Holding here';g.invalidateRoute(u);}return us.length;}
 ranks(g,c,yaw,us,order==='line'?R.lineAhead:-R.followBack);
 for(const u of us){const s=c.slots!.get(u.id)!,by=order==='line'?R.lineAhead:-R.followBack,f=ahead(yaw);go(g,u,c.leader.x+f.x*by+s.x,c.leader.z+f.z*by+s.z,true,order==='line'?'Forming a line':'Following');}
 return us.length;
}
/** While they follow: keep the ranks behind the leader. Whoever is in a fight finishes it. */
export function tickCompany(g:Game,c:Company,yaw:number){
 if(c.order!=='follow'||g.state.time-c.at<R.refreshSeconds&&g.state.time>=c.at)return;c.at=g.state.time;
 const us=companyOf(g,c).filter(u=>u.order!=='attack');if(!us.length||!c.slots)return;
 const f=ahead(yaw),back=R.followBack;
 // The ranks turn with the leader only when the leader walks: looking round does not make forty people run in a circle.
 const moving=(hands.get(c.leader)?.moved??0)>1;if(moving&&us.length>=FORMATION_RULES.minimumMembers)ranks(g,c,yaw,us,-back);
 for(const u of us){const s=c.slots.get(u.id);if(!s||!moving&&u.order==='hold')continue;const x=c.leader.x-f.x*back+s.x,z=c.leader.z-f.z*back+s.z;if(Math.hypot(u.x-x,u.z-z)>1.4&&Math.hypot(u.tx-x,u.tz-z)>1)go(g,u,x,z,true,'Following');}
}
/** Who takes over when the leader is struck down: the nearest of the company still standing. */
export function nextLeader(g:Game,c:Company):Unit|null{
 const l=c.leader;let best:Unit|null=null,d=Infinity;for(const u of companyOf(g,c)){const q=Math.hypot(u.x-l.x,u.z-l.z);if(q<d){d=q;best=u;}}return best;
}
