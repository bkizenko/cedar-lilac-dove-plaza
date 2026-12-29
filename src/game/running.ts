import type {Game} from './sim';
import type {Unit} from './types';
import {isDependent} from './settlement';
import {unitCombatRole,formationOf} from './combatDoctrine';
import {UNITS} from './constants';
import {cryCue} from './fightCues';
import {byHand,handOf} from './fighterHands';
import {rollicking} from './raiderMob';
import {hurried} from './looseBody';
import {stageOf} from './company/breaking';

/** People run when it matters, for as long as they have the breath: to a fight, out of one, home from danger, over the last metres of a charge.
 * The same for every people. Breath is never saved: everyone wakes from a load rested. */
export const RUN_RULES={
 /** faster than their usual pace */pace:1.55,riderPace:1.35,/** and slower than it once winded */windedPace:.86,
 /** seconds a grown, unladen person can run flat out, and how long until rested again: standing, walking */lasts:24,riderLasts:45,restStanding:22,restWalking:45,
 /** winded people do not run again before this much breath is back */again:.45,
 /** a load, armour and few or many years shorten it */loadCost:1.1,armourCost:.35,youngCost:.7,
 /** how near a foe is the last stretch of a charge, alone and in ranks */chargeMeters:34,ranksMeters:16,/** shield to shield they keep step longer */wallMeters:9,/** a foe this near makes anyone on the move run */nearMeters:30,/** farther than this from the trouble people still hurry to it */hurryMeters:5,
 /** one shout of "quick!" buys this many seconds at a run, never more than so many ahead, and none from those short of breath */urgeSeconds:1.5,urgeAhead:4,urgeBreath:.3,
 /** a winded arm hits this much softer */weakest:.72,
} as const;
const R=RUN_RULES;
type Breath={wind:number;at:number;running:boolean;winded:boolean};
const breaths=new WeakMap<Unit,Breath>();
const alarmed=/shelter from invaders|Alarm — seeking shelter|getting away|running|Falling back|Running to/;
const urged=new WeakMap<Unit,number>();
/** Hurry this person along for a moment. Pressing again and again helps until their breath runs short. */
export function urge(g:Game,u:Unit):boolean{
 const b=breath(g,u);if(b.winded||b.wind<R.urgeBreath)return false;
 const now=g.state.time,had=urged.get(u)??0;urged.set(u,Math.min(now+R.urgeAhead,(had>now&&had<=now+R.urgeAhead?had:now)+R.urgeSeconds));return true;
}
const near=new WeakMap<Unit,{at:number;d:number}>();
/** How far the nearest armed foe is that this one can know of; looked up twice a second. */
/** Everybody under arms, listed once a step: most of a town never is, and each of them used to look through the whole of it. */
const underArms=new WeakMap<object,{at:number;n:number;list:Unit[]}>();
function armedNow(g:Game):Unit[]{const s=g.state,had=underArms.get(s);if(had&&had.at===s.time&&had.n===s.units.length)return had.list;const list=s.units.filter(e=>e.hp>0&&!(e.type==='worker'&&!e.militia)&&!e.prisoner);underArms.set(s,{at:s.time,n:s.units.length,list});return list;}
function foeMeters(g:Game,u:Unit):number{
 const now=g.state.time,had=near.get(u);if(had&&now>=had.at&&now-had.at<.5)return had.d;let best:number=R.nearMeters**2;
 for(const e of armedNow(g)){if(e.team===u.team||e.hp<=0||e.type==='worker'&&!e.militia||e.rout||e.prisoner||e.shelterId)continue;const d=(e.x-u.x)**2+(e.z-u.z)**2;if(d<best&&g.isFoe(u.team,e.team)&&(u.team!==0||g.visibleAt(e.x,e.z)))best=d;}
 const d=best<R.nearMeters**2?Math.sqrt(best):Infinity;near.set(u,{at:now,d});return d;
}
function wants(g:Game,u:Unit):boolean{
 if(byHand(g,u))return !!handOf(u)!.run; // the player's own fighter runs when the player says so, on the same breath
 if((urged.get(u)??0)>g.state.time&&(urged.get(u)??0)<=g.state.time+R.urgeAhead&&!u.boat&&!u.prisoner)return true;
 if(u.boat||u.haulage||u.prisoner||u.hullRecovery||u.escortId!==undefined)return false;
 if(u.rout)return true;
 if(u.withdraw)return true;
 if(rollicking(g,u))return true;
 const t=u.target,d=t?Math.hypot(t.x-u.x,t.z-u.z):Infinity,gr=formationOf(g,u),ranks=!!gr&&gr.kind!=='loose'&&gr.cohesion>.35&&!u.emergency,close=gr?.kind==='shieldWall'||gr?.kind==='phalanx'?R.wallMeters:R.ranksMeters;
 if(hurried(g,u))return true;
 if((u.order==='attack'||u.order==='attackmove')&&u.range<8&&stageOf(u)!=='steady')return false; // a wavering company does not charge
 if(u.order==='attack'&&t?.kind==='unit'&&t.team!==u.team){
  if(u.range>=8)return d>u.range+(u.emergency?0:2)&&(!!u.emergency||d<u.range+R.chargeMeters);
  return d>u.range+1&&(u.emergency?d>R.hurryMeters:d<(ranks?close:R.chargeMeters));
 }
 if(u.emergency)return Math.hypot(u.tx-u.x,u.tz-u.z)>2;
 if((u.order==='move'||u.order==='attackmove')&&(u.type!=='worker'||u.militia)&&!isDependent(g,u)){const f=foeMeters(g,u);if(f<(u.order==='attackmove'&&ranks?close:R.nearMeters)&&!(u.order==='attackmove'&&f<=u.range))return true;}
 return u.order==='move'&&alarmed.test(u.workReason??'');
}
/** Can be asked any number of times a tick; time alone moves it on. */
function breath(g:Game,u:Unit):Breath{
 const now=g.state.time;let b=breaths.get(u);
 if(!b||now<b.at){b={wind:1,at:now,running:false,winded:false};breaths.set(u,b);return b;}
 const dt=now-b.at;if(dt<=0)return b;b.at=now;
 const rider=unitCombatRole(u)==='mounted';
 // Asked only while they walk: a long silence was spent standing.
 if(dt>1)b.wind=Math.min(1,b.wind+dt/R.restStanding);
 else if(b.running){
  const load=Math.min(1,(u.carry||0)/8),cost=1+load*R.loadCost+(isDependent(g,u)?R.youngCost:0)+(!rider&&(u.speed||5)<(UNITS[u.type]?.speed??5)*.9?R.youngCost:0);
  b.wind=Math.max(0,b.wind-dt*cost/(rider?R.riderLasts:R.lasts));
 }else b.wind=Math.min(1,b.wind+dt/R.restWalking);
 if(b.wind<=0)b.winded=true;else if(b.wind>=R.again)b.winded=false;
 return b;
}
/** Multiplies the usual pace. */
export function runPace(g:Game,u:Unit):number{
 const b=breath(g,u),was=b.running;b.running=!b.winded&&wants(g,u);if(b.running&&!was&&u.order==='attack'&&!isDependent(g,u))cryCue(g,u);
 if(b.running){const load=Math.min(1,(u.carry||0)/8);return (unitCombatRole(u)==='mounted'?R.riderPace:R.pace)*(1-.2*load);}
 return b.winded?R.windedPace:1;
}
/** A hard blow or a leap costs breath too. */
export function tire(g:Game,u:Unit,share:number){const b=breath(g,u);b.wind=Math.max(0,b.wind-share);if(b.wind<=0)b.winded=true;}
export const windOf=(g:Game,u:Unit):number=>{const b=breaths.get(u);return !b||g.state.time<b.at?1:Math.min(1,b.wind+Math.max(0,g.state.time-b.at-1)/R.restStanding);};
export const isRunning=(u:Unit)=>!!breaths.get(u)?.running&&Math.hypot(u.vx,u.vz)>1; // breath is only asked of people who walk, so one who has stopped still has the mark
/** A blow from someone out of breath. */
export const windedBlow=(g:Game,u:Unit)=>{const w=windOf(g,u);return w>=.4?1:R.weakest+(1-R.weakest)*w/.4;};
