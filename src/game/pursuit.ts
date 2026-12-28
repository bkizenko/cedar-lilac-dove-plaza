/** Beaten raiders are not let go: people under arms run after them as far as they can be reached, and until they fall.
 *  A few more go than flee, never the whole village; the others stand down. One rule for every people. Nothing is saved: who chases whom is worked out anew at each look. */
import type {Game} from './sim';
import type {Unit} from './types';
import {protectedStandingService,withdrawingRaider} from './demobilization';
import {isLeaving} from './battleState';
import {isDependent} from './settlement';
import {chaseHook} from './pursuitHook';
import {passiveRaidScout} from './defenseVisitors';
import {activeRaider,explicitArmedOrder,protectedDefenseDuty,villageCenters} from './defense';
import {livePrisonerGuardIds} from './prisonerGuardQueries';
import {urge} from './running';
import {registerTickHook} from './extensions';
import {underOrder} from './standingOrder';
import {onGuardDuty} from './guardDuty';

export const PURSUIT={/** seconds between looks */every:1,/** they set out when the beaten are this near home, or have just been fought */from:75,/** for each who flees */share:1.3,more:1,/** at least this healthy */fit:.55,/** those further from the beaten than this do not set out */reach:70,/** nobody follows for longer than this without coming nearer */patience:45,/** riders see and run further */horse:{from:125,reach:150}} as const;
type Chase={foe:number;since:number;best:number;/** what a soldier did before */was?:Pick<Unit,'order'|'tx'|'tz'|'stationOnArrival'>};
const chases=new WeakMap<Game['state'],{at:number;who:Map<number,Chase>}>();
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
const beaten=(e:Unit)=>e.hp>0&&!e.prisoner&&!e.shelterId&&!e.boat&&(withdrawingRaider(e)&&!e.campReport||isLeaving(e)||!!e.rout);
/** Raiders who have caught their breath out there and will come again. */
const waiting=(g:Game,e:Unit,team:number)=>e.team===3&&armed(e)&&e.hp>0&&!e.prisoner&&!e.boat&&!passiveRaidScout(e)&&activeRaider(g,e,team)&&['idle','hold','move'].includes(e.order);
const rider=(u:Unit)=>u.type==='cavalry';
/** Soldiers by trade all go after a beaten enemy; called-up villagers only as many as it takes. */
const soldier=(g:Game,u:Unit)=>protectedStandingService(g,u)||!u.militia&&!['worker','leader','gunner'].includes(u.type);
/** Pursuit never owns someone returning a loan or serving a newer duty. */
function available(g:Game,u:Unit,keepers:ReadonlySet<number>){
 return u.hp>0&&armed(u)&&!u.prisoner&&!u.boat&&!isLeaving(u)&&!u.shelterId&&!u.demobilizing&&!u.recalled&&!u.disbanding&&
  !isDependent(g,u)&&!protectedDefenseDuty(g,u)&&!u.standingGuard&&!onGuardDuty(g,u)&&!u.playerTactical&&!keepers.has(u.id)&&!underOrder(u);
}
/** Who is running after whom now, for one people. */
export const chasing=(g:Game,team:number)=>[...(chases.get(g.state)?.who??[])].filter(([id])=>g.state.units.some(u=>u.id===id&&u.team===team)).length;
/** Called-up villagers are sent home by the alarm itself; a soldier goes back to what he did. */
function home(u:Unit,c:Chase){u.target=null;if(u.emergency)return;if(!c.was){u.order='idle';return;}Object.assign(u,c.was);if(u.order==='hold'){u.order='move';u.stationOnArrival=true;}u.workReason='The raiders are gone';}
export function tickPursuit(g:Game){
 if(g.fieldOnly)return;let s=chases.get(g.state);if(!s)chases.set(g.state,s={at:0,who:new Map()});const now=g.state.time;if(now<s.at&&s.at-now<=PURSUIT.every)return;s.at=now+PURSUIT.every;
 const flee=g.state.units.filter(e=>beaten(e)||e.team===3&&waiting(g,e,0)),keepers=livePrisonerGuardIds(g.state.units);if(!flee.length&&!s.who.size)return;const by=new Map(g.state.units.map(u=>[u.id,u]));
 for(const [id,c] of s.who){
  const u=by.get(id),e=by.get(c.foe);
  if(!u||!available(g,u,keepers)||u.order!=='attack'||u.target&&u.target!==e){s.who.delete(id);continue;}
  const d=e?dist(u,e):Infinity;if(d<c.best-1){c.best=d;c.since=now;}
  if(!e||!beaten(e)&&!(waiting(g,e,u.team)||e.team===3&&e.order==='attack'&&e.hp>0&&!e.prisoner)||u.hp<u.maxHp*.35||u.rout||now-c.since>PURSUIT.patience||!g.workBoard.connected(g,u.x,u.z,e.x,e.z)){s.who.delete(id);if(u.order==='attack'&&(!u.target||u.target===e))home(u,c);continue;}
  u.target=e;
  if(u.emergency)u.emergency.until=Math.max(u.emergency.until,now+5);if(d>5)urge(g,u);
 }
 for(const team of new Set(g.state.units.filter(u=>u.hp>0&&u.team!==3).map(u=>u.team))){
  const centres=villageCenters(g,team),mine=flee.filter(e=>g.isFoe(team,e.team)&&(team!==0||g.visibleAt(e.x,e.z)));if(!mine.length)continue;
  const far=mine.filter(e=>centres.some(c=>dist(c,e)<=PURSUIT.horse.from)||[...s.who.values()].some(c=>c.foe===e.id)),near=far.filter(e=>beaten(e)&&(centres.some(c=>dist(c,e)<=PURSUIT.from)||[...s.who.values()].some(c=>c.foe===e.id)));if(!far.length)continue;
  const want=Math.ceil(near.length*PURSUIT.share)+PURSUIT.more;let have=[...s.who].filter(([id,c])=>by.get(id)?.team===team&&near.some(e=>e.id===c.foe)).length;const regulars=g.state.units.some(u=>u.team===team&&soldier(g,u)&&u.hp>0&&!s!.who.has(u.id));if(have>=want&&!regulars)continue;
  const ready=g.state.units.filter(u=>u.team===team&&available(g,u,keepers)&&!s.who.has(u.id)&&(!explicitArmedOrder(g,u)||u.order==='attack'&&u.target?.kind==='unit'&&beaten(u.target))&&u.hp>=u.maxHp*PURSUIT.fit&&!(u.selected&&u.order==='move'))
   .filter(u=>rider(u)||near.length>0).map(u=>({u,e:(rider(u)?far:near).slice().sort((a,b)=>dist(u,a)-dist(u,b))[0]})).filter(q=>dist(q.u,q.e)<=(rider(q.u)?PURSUIT.horse.reach:PURSUIT.reach)).sort((a,b)=>dist(a.u,a.e)-dist(b.u,b.e));
  for(const {u,e} of ready){if(have>=want&&!soldier(g,u))continue;if(!g.workBoard.connected(g,u.x,u.z,e.x,e.z))continue;
   // spread over those who flee: the nearest of those with fewest behind them
   const behind=(q:Unit)=>[...s.who.values()].filter(c=>c.foe===q.id).length,to=(rider(u)?far:near).slice().sort((a,b)=>behind(a)-behind(b)||dist(u,a)-dist(u,b))[0];
   const was={order:u.order,tx:u.tx,tz:u.tz,stationOnArrival:u.stationOnArrival};if(u.emergency)u.emergency.until=Math.max(u.emergency.until,now+10);
   u.order='attack';u.target=to;u.node=null;u.stuckT=0;u.workReason='After the raiders';s.who.set(u.id,{foe:to.id,since:now,best:dist(u,to),...(u.emergency?{}:{was})});have++;}
 }
}
registerTickHook('pursuit',tickPursuit);
chaseHook.of=(g,u)=>{
 if(u.demobilizing||u.recalled||u.order!=='attack')return undefined;
 const foe=chases.get(g.state)?.who.get(u.id)?.foe;
 return u.target?.id===foe?foe:undefined;
};
