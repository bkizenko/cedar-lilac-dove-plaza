/** Robbery on the road: where two peoples trade on foot, a few raiders lie in wait half way and take what the carriers bring. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {yearSecondsOf} from '../calendarPacing';
import {setCarriedFood,withdrawCarriedFood} from '../tradeFood';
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
 if(!stolenMarkRoom(g,u))return 0;if(victim.tradeNeedsId!==undefined)g.interruptMission(victim);
 const n=Math.min(most,victim.carry);if(n<=0||!victim.carryType)return 0;
 if(victim.carryType==='food'){const lots=withdrawCarriedFood(victim,n);if(!lots)return 0;setCarriedFood(u,lots);}
 else{victim.carry-=n;u.carry=n;u.carryType=victim.carryType;u.carryFood=undefined;if(victim.carry<=0)victim.carryType=null;}
 markStolenLoad(g,u,victim.team);return n;
}
/** Waiting by the road. True while it decides what this one does. */
export function ambushAI(g:Game,u:Unit,dt:number):boolean{
 const a=u.frontierArrival,r=u.seaRaid;if(!a?.ambush||!r||r.phase!=='raid')return false;
 if(g.state.time>a.ambush.until){r.phase='retreat';return true;}
 let mark:Unit|undefined,low:number=ROAD.sight;
 for(const v of g.state.units)if(v.team!==3&&v.hp>0&&v.carry>0&&v.carryType&&!v.prisoner&&!v.boat&&g.isFoe(3,v.team)&&dist(v,{x:r.goalX,z:r.goalZ})<ROAD.sight*1.6){const d=dist(u,v)+(g.state.units.some(o=>o!==u&&o.raiderBand===u.raiderBand&&o.target===v)?8:0);if(d<low&&g.workBoard.connected(g,u.x,u.z,v.x,v.z)){low=d;mark=v;}}
 if(mark){
  u.target=null;u.order='move';u.tx=mark.x;u.tz=mark.z;u.workReason='Falling on carriers';if(dist(u,mark)>2.2){g.steer(u,dt);return true;}
  const team=mark.team,n=robCarrier(g,u,mark,ROAD.load);if(n){if(team===0)g.banner(`${a.name??'Raiders'} robbed a carrier on the road`,7);r.phase='retreat';}else u.order='hold';return true;
 }
 u.target=null;if(dist(u,{x:r.goalX,z:r.goalZ})>4+u.id%6&&u.stuckT<8){u.order='move';u.tx=r.goalX;u.tz=r.goalZ;u.workReason='Making for the trade road';g.steer(u,dt);}else{u.order='hold';u.workReason='Lying in wait by the road';}
 return true;
}
