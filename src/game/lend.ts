/** Somebody is asked away from ordinary work for a short while (a patch of seed, a try at something new) and afterwards goes back to exactly that work. */
import type {Game} from './sim';
import type {Unit} from './types';
import {isDependent} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {isRivalTeam} from './factions';
type Was={order:Unit['order'];job:Unit['job'];lock:boolean;node:Unit['node']};
const was=new WeakMap<Unit,Was>();
/** Does this people find work for itself? */
export const selfRun=(g:Game,team:number)=>team===0?g.state.autoWorkEnabled!==false:isRivalTeam(team);
/** Free, or only on ordinary daily work. `picked`: the player pointed at this very person. `anyKind`: soldiers too. */
export function canLend(g:Game,u:Unit,team:number,picked=false,anyKind=false):boolean{
 return u.team===team&&u.hp>u.maxHp*.35&&(anyKind?u.type!=='leader':u.type==='worker'&&!u.militia)&&!u.prisoner&&!isDependent(g,u)&&!u.emergency&&!u.recalled&&!u.resting&&!u.shelterId&&!u.boat&&!u.expedition&&!u.envoy&&!u.scout&&!u.visit&&!u.trade&&!u.foundingJourney&&!u.tributeJourney&&u.buildOrder===undefined&&!u.constructionQueue&&u.drill==null&&u.escortId===undefined&&!u.standingGuard
  &&(u.carry??0)===0&&!Object.values(u.itemCargo??{}).some(n=>(n??0)>0)&&!hasTaskCommitment(u)&&(picked||!u.jobLock||u.job==='food'&&u.order==='gather')&&['idle','hold','gather'].includes(u.order)&&(picked||!u.stationOnArrival);
}
export function lend(g:Game,u:Unit){const keep:Was={order:u.order,job:u.job,lock:u.jobLock,node:u.node};g.interruptMission(u);was.set(u,keep);u.node=null;u.target=null;u.order='hold';g.invalidateRoute(u);}
export function giveBack(g:Game,u:Unit){
 const w=was.get(u);was.delete(u);u.workReason=undefined;const self=selfRun(g,u.team);
 if(w&&w.order==='gather'&&(w.lock||!self)){u.order='gather';u.job=w.job;u.jobLock=w.lock;u.node=w.node&&(!('amount'in w.node)||w.node.amount>0)?w.node:null;if(!u.node)u.order='idle';}
 else u.order=w?.order==='hold'&&!self?'hold':'idle';
}
