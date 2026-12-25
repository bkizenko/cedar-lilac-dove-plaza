import type {Game} from './sim';
import type {Unit} from './types';
import {peacefulFrontierVisitor} from './frontierRaids';
import {interceptingCarrier} from './bands/road';
import {cue} from './fightCues';

/** Raiders are a crowd, not a column. They gather where they land, come on spread wide, each at their own pace, and run the last stretch shouting.
 * Hosts of settled peoples march in ranks and never pass through here. */
export const MOB_RULES={/** metres either side of the straight way */wide:17,/** closer than this each simply goes for what they want */closeMeters:24,/** the last stretch is run */rushMeters:75,/** paces differ by this much either way */uneven:.13,/** wait this long at most for the rest to land */gatherSeconds:14,gatherMeters:45} as const;
const R=MOB_RULES;
const luck=(n:number,salt:number)=>((Math.imul(n^salt,2654435761)>>>0)%1000)/1000;
/** One of a band on its way in, unburdened. */
export function inMob(u:Unit):boolean{
 const r=u.seaRaid;return u.team===3&&!!r&&r.phase==='raid'&&u.frontierArrival?.phase!=='approach'&&!peacefulFrontierVisitor(u)&&r.plan?.intent!=='scout'&&!u.rout&&!u.withdraw&&u.homeCamp===undefined;
}
const goal=(u:Unit)=>({x:u.seaRaid!.goalX,z:u.seaRaid!.goalZ});
export function rollicking(g:Game,u:Unit):boolean{
 if(!inMob(u)||u.carry>0||u.order==='hold')return false;const p=goal(u),d=Math.hypot(p.x-u.x,p.z-u.z);
 // A road party waits quietly. Save the run for an actual interception.
 if(u.frontierArrival?.ambush)return interceptingCarrier(u);
 if(d>R.rushMeters)return false;
 if(!roared.has(u.seaRaid!)){const id=u.seaRaid!.plan?.bandId;for(const v of g.state.units)if(v.seaRaid&&(v===u||id!==undefined&&v.seaRaid.plan?.bandId===id))roared.add(v.seaRaid);cue(g,'fight:roar',u,{team:u.team});}
 return true;
}
const roared=new WeakSet<object>();
export const mobPace=(u:Unit)=>inMob(u)?1+(luck(u.id,7)*2-1)*R.uneven:1;
/** Where this one heads while the town is still some way off. */
export function mobAim(g:Game,u:Unit,tx:number,tz:number):{x:number;z:number}|null{
 if(!inMob(u)||u.frontierArrival?.ambush||u.order==='attack'&&u.target?.kind==='unit')return null;
 const dx=tx-u.x,dz=tz-u.z,d=Math.hypot(dx,dz);if(d<=R.closeMeters)return null;
 // Beside the goal, along a line that does not turn as they walk.
 const a=Math.atan2(goal(u).x-u.seaRaid!.x,goal(u).z-u.seaRaid!.z),side=(luck(u.id,3)*2-1)*R.wide,x=tx+Math.cos(a)*side,z=tz-Math.sin(a)*side;
 return g.walkable(x,z)&&g.workBoard.connected(g,u.x,u.z,x,z)?{x,z}:null;
}
const firstAshore=new WeakMap<object,number>(),bands=new WeakMap<Game,Map<number,number>>();
/** True while this one should still wait on the shore for the others. */
export function gathering(g:Game,u:Unit):boolean{
 const id=u.seaRaid?.plan?.bandId;if(id===undefined||!inMob(u)||!u.frontierArrival||firstAshore.get(u)===-1)return false;
 const m=bands.get(g)??new Map<number,number>();bands.set(g,m);const now=g.state.time;let since=m.get(id);if(since===undefined||since>now){since=now;m.set(id,now);}
 const late=now-since<R.gatherSeconds&&g.state.units.some(v=>v!==u&&v.hp>0&&v.seaRaid?.plan?.bandId===id&&v.frontierArrival?.phase==='approach');
 const met=g.state.units.some(v=>v.hp>0&&v.team!==3&&g.isFoe(3,v.team)&&Math.hypot(v.x-u.x,v.z-u.z)<22);
 if(late&&!met)return true;
 firstAshore.set(u,-1);return false;
}
