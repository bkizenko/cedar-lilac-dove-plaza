/** Robbery on the road: where two peoples trade on foot, a few raiders lie in wait half way and take what the carriers bring. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {yearSecondsOf} from '../calendarPacing';
import {bandById,paidOff} from './state';
import {setCarriedFood,validCarriedFood,withdrawCarriedFood} from '../tradeFood';
import {markStolenLoad,stolenMarkRoom} from '../stolenCargo';

export const ROAD={/** carriers this near are run down */sight:42,waitSeconds:260,load:8,/** a road is known by traffic within this share of a year */fresh:.7,leastMetres:110} as const;
type Point={x:number;z:number};
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export type Road={from:number;to:number;at:Point;trips:number;carriers:number;guards:number};
/** Roads that goods really went by lately, each with the best place to wait: far from both halls. */
export function roadsOf(g:Game):Road[]{
 const year=yearSecondsOf(g.state),by=new Map<string,Road>();
 for(const o of g.state.tradeNeeds?.offers??[]){
  if(o.water||!['loading','outbound','returning','complete'].includes(o.phase)||g.state.time-(o.startedAt??o.createdAt)>year*ROAD.fresh)continue;
  const home=g.campOf(o.from);if(!home||dist(home,o.hall)<ROAD.leastMetres)continue;const key=o.from+':'+o.to,old=by.get(key);
  if(old){old.trips++;old.carriers=Math.max(old.carriers,o.carriers.length);old.guards=Math.max(old.guards,o.escortsArmed);continue;}
  let at:Point|null=null;for(let k=0;k<30&&!at;k++){const f=.5+(k%2?-1:1)*Math.floor(k/6)*.04,a=k*2.4,r=(k%6)*5,x=home.x+(o.hall.x-home.x)*f+Math.sin(a)*r,z=home.z+(o.hall.z-home.z)*f+Math.cos(a)*r;
   if(g.walkable(x,z)&&!g.state.buildings.some(b=>b.hp>0&&b.team!==3&&dist(b,{x,z})<55))at={x,z};}
  if(at)by.set(key,{from:o.from,to:o.to,at,trips:1,carriers:o.carriers.length,guards:o.escortsArmed});
 }
 return [...by.values()].sort((a,b)=>b.trips-a.trips||a.from-b.from);
}
/** Take part of what this carrier brings; the rest stays with them. */
export function robCarrier(g:Game,u:Unit,victim:Unit,most:number):number{
 // Do not break a paid trade unless this person can actually take its load.
 if(u.carry>0||!Number.isFinite(most)||most<=0||!(victim.carry>0)||!victim.carryType||
    !validCarriedFood(victim)||!stolenMarkRoom(g,u))return 0;
 if(victim.tradeNeedsId!==undefined)g.interruptMission(victim);
 const n=Math.min(most,victim.carry);if(n<=0||!victim.carryType)return 0;
 if(victim.carryType==='food'){const lots=withdrawCarriedFood(victim,n);if(!lots)return 0;setCarriedFood(u,lots);}
 else{victim.carry-=n;u.carry=n;u.carryType=victim.carryType;u.carryFood=undefined;if(victim.carry<=0)victim.carryType=null;}
 markStolenLoad(g,u,victim.team);return n;
}
// Pursuit is a move, not a combat target. Reacquire on each decision, including after load.
const pursuing=new WeakMap<Unit,Unit>();
export const interceptingCarrier=(u:Unit)=>u.order==='move'&&pursuing.has(u);
/** Waiting by the road. True while it decides what this one does. */
export function ambushAI(g:Game,u:Unit,dt:number):boolean{
 const a=u.frontierArrival,r=u.seaRaid;if(!a?.ambush||!r||r.phase!=='raid')return false;
 pursuing.delete(u);
 if(g.state.time>a.ambush.until){r.phase='retreat';u.target=null;return true;}
 // The road can also be used by a third people who paid this band to stay away.
 const band=bandById(g,u.raiderBand),goal={x:r.goalX,z:r.goalZ};
 let mark:Unit|undefined,low=Infinity;
 for(const v of g.state.units){
  if(v.team===3||v.hp<=0||!(v.carry>0)||!v.carryType||v.prisoner||v.boat||v.shelterId!==undefined||
     !g.isFoe(3,v.team)||dist(v,goal)>=ROAD.sight*1.6||(band&&paidOff(g,band,v.team)))continue;
  const d=dist(u,v);
  if(d>=ROAD.sight||d>=low)continue;
  // Prefer a free load when two are close. A companion never hides a visible carrier.
  const taken=g.state.units.some(o=>o!==u&&o.raiderBand===u.raiderBand&&o.hp>0&&
    o.order==='move'&&o.seaRaid?.phase==='raid'&&pursuing.get(o)===v);
  const score=d+(taken?8:0);
  if(score<low&&g.workBoard.connected(g,u.x,u.z,v.x,v.z)){low=score;mark=v;}
 }
 if(mark){
  u.target=null;u.order='move';u.tx=mark.x;u.tz=mark.z;u.workReason='Falling on carriers';
  // Check contact at the end of the stride too, before the next person moves.
  if(dist(u,mark)>2.2){
   pursuing.set(u,mark);
   g.steer(u,dt);
   if(dist(u,mark)>2.2)return true;
   pursuing.delete(u);
  }
  const team=mark.team,n=robCarrier(g,u,mark,ROAD.load);if(n){if(team===0)g.banner(`${a.name??'Raiders'} robbed a carrier on the road`,7);r.phase='retreat';}else u.order='hold';return true;
 }
 // Once one of them has struck or been driven off the road is warned: nobody waits on for carriers who will not come.
 if(g.state.units.some(o=>o!==u&&o.raiderBand===u.raiderBand&&o.hp>0&&o.seaRaid?.phase==='retreat'&&o.frontierArrival?.ambush)){r.phase='retreat';u.target=null;return true;}
 u.target=null;if(dist(u,goal)>4+u.id%6&&u.stuckT<8){u.order='move';u.tx=r.goalX;u.tz=r.goalZ;u.workReason='Making for the trade road';g.steer(u,dt);}else{u.order='hold';u.workReason='Lying in wait by the road';}
 return true;
}
