/** An army that crosses the water. When no dry way leads to the enemy's hall, the host goes in the ships there are: as many people as there are seats, no more.
 * The ships beach where the scouts have seen a landing, wait there, and bring the survivors home. Used by every people's war council and by the player's own call to raid. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {boardRiverboat,boatCrew,type Riverboat} from '../boats';
import {boatClass} from '../boatClasses';
import {tradeOfHull} from '../shipHold';
import {courseTo,type HallSite} from '../tradeByWater';
import {dockAt} from './harbour';
export const LANDING={reach:190,least:4,callHome:170,waitSeconds:1500}as const;
type P={x:number;z:number};const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
export type SeaWay={ships:Riverboat[];seats:number;sea:P;land:P};
/** Ships at the quay and a landing we know by that hall. */
export function seaWay(g:Game,team:number,hall:HallSite):SeaWay|null{
 const ships=(g.state.boats??[]).filter(b=>b.team===team&&b.hp>boatClass(b).maxHp*.4&&!b.war&&!b.exploration&&!tradeOfHull(g,b.id)&&!boatCrew(g,b.id).length&&dockAt(g,b,team)).sort((a,b)=>b.capacity-a.capacity||a.id-b.id);
 const seats=ships.reduce((n,b)=>n+b.capacity,0);if(seats<LANDING.least)return null;const c=courseTo(g,team,ships[0],hall);return c?{ships,seats,sea:c.farSea,land:c.farLand}:null;
}
/** Everybody who finds a seat goes down to the ships. Returns those who go; the rest stay at home. */
export function embarkHost(g:Game,army:Unit[],way:SeaWay):Unit[]{
 const gone:Unit[]=[];let left=army.filter(u=>!u.boat&&!u.haulage);
 way.ships.forEach((b,i)=>{if(left.length<1)return;const crew=left.filter(u=>dist(u,b)<=LANDING.reach).sort((p,q)=>dist(p,b)-dist(q,b)).slice(0,b.capacity);if(!crew.length||!boardRiverboat(g,b.id,crew,b.team,true,LANDING.reach))return;
  const on=crew.filter(u=>u.boat?.id===b.id);for(const u of on){u.cameBy=b.id;u.workReason='Going down to the ships';}gone.push(...on);left=left.filter(u=>!on.includes(u));
  b.war={v:1,kind:'land',x:way.sea.x+(i%3)*3,z:way.sea.z+Math.floor(i/3)*3,lx:way.land.x,lz:way.land.z,until:g.state.time+LANDING.waitSeconds,own:true};});
 return gone;
}
const clocks=new WeakMap<object,number>();
/** The war is over, or lost: whoever came by ship goes back to it. */
export function tickLandings(g:Game){
 if((clocks.get(g.state)??0)>g.state.time)return;clocks.set(g.state,g.state.time+3);
 for(const b of g.state.boats??[]){const w=b.war;if(w?.kind!=='wait'||b.hp<=0)continue;
  const mine=g.state.units.filter(u=>u.hp>0&&u.cameBy===b.id&&u.team===b.team&&!u.prisoner);if(!mine.length){delete b.war;continue;}
  const fighting=mine.some(u=>!u.boat&&(u.host!==undefined||u.massRaidTarget!==undefined||u.pillage>=0||u.conflictIntent!==undefined||u.target))&&w.until>g.state.time&&mine.length>2;if(fighting)continue;
  w.called??=g.state.time;let out=0;
  for(const u of mine){if(u.boat){continue;}out++;u.massRaidTarget=undefined;u.pillage=-1;u.attackDestination=null;u.returnAfterCombat=undefined;u.demobilizing=undefined;u.recalled=undefined;
   if(dist(u,b)<=24)boardRiverboat(g,b.id,[u],b.team,true,24);else if(u.order!=='move'||dist({x:u.tx,z:u.tz},{x:w.lx??b.x,z:w.lz??b.z})>6){u.order='move';u.target=null;u.node=null;u.tx=w.lx??b.x;u.tz=w.lz??b.z;u.workReason='Back to the ships';g.invalidateRoute(u);}}
  const aboard=boatCrew(g,b.id).filter(u=>u.boat?.phase==='aboard').length;
  if(aboard&&(!out||g.state.time-w.called>LANDING.callHome))b.war={v:1,kind:'home',until:g.state.time+900};
 }
 for(const u of g.state.units)if(u.cameBy!==undefined&&!u.boat){const b=g.state.boats?.find(b=>b.id===u.cameBy&&b.hp>0&&b.war);if(!b)delete u.cameBy;}
}
