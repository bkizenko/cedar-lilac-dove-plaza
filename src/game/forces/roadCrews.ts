/** Who lays a road, one rule for every people. A road is work: free hands walk to where the bed has reached and lay it on from there.
 * Which road a people lays of its own accord is in roadPlan.ts. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {slopeOfLine} from '../walkSlope';
import {routeCorridors,corridorOwner,corridorLine,corridorWear,roadSurfaced,touchRoutes,addDrawnCorridor,removeCorridor,ROUTE_RULES,type Corridor} from '../routeWear';
import {roadIssue,roadQuote,queueRoadSurfacing} from './roads';
import {availableToPlanner} from '../workCommitments';
import {isDependent,reserveSeconds} from '../settlement';
import {supplyDrops} from '../campAnchor';

export const ROAD_CREW_RULES={reviewSeconds:30,/** years a road may take to repay itself */paybackYears:3,/** seconds of someone's work to win and bring a unit of stone or timber */materialSeconds:2,peoplePerHand:6,maximumHands:3,reachMetres:3.5,homeMealSeconds:200,/** nobody crosses the world to mend a way */hireMetres:260} as const;
const R=ROAD_CREW_RULES,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
/** The player's people act unasked only while Auto work is on; an order given by hand is carried out either way. */
export const actsUnasked=(g:Game,team:number)=>team!==3&&!!g.tribe(team)?.alive&&(team!==0||g.state.autoWorkEnabled===true);

/** Pay for a road and send hands to it. The one door for the player's button, Auto, and every other people's ruler. */
export function orderRoad(g:Game,team:number,corridorId:number):{accepted:boolean;reason:string}{
 const r=queueRoadSurfacing(g,team,corridorId);if(!r.accepted)return r;
 const c=routeCorridors(g).find(c=>c.id===corridorId)!;c.surface!.hands=true;
 staffRoad(g,c);return r;
}
/** Pay for a road where one was drawn, worn way or not, and send hands to it. Any people may use it. */
export function orderDrawnRoad(g:Game,team:number,line:readonly number[]):Corridor{
 const c=addDrawnCorridor(g,line,team),q=roadQuote(c.len);
 g.spend(team,{stone:q.stone,wood:q.wood});c.surface={v:1,team,progress:0,need:Math.max(1,Math.round(q.work*slopeOfLine(g,line).digging)),hands:true,drawn:true};
 staffRoad(g,c);return c;
}
/** Take up a road that is not finished: the goods for the part not yet laid come back. */
export function cancelRoad(g:Game,c:Corridor){
 const s=c.surface;if(!s||roadSurfaced(c))return null;
 const q=roadQuote(c.len),left=1-s.progress/s.need,back={stone:Math.floor(q.stone*left),wood:Math.floor(q.wood*left)},t=g.tribe(s.team);
 for(const u of crewOf(g,c)){delete u.roadWorkId;if(u.order==='hold')u.order='idle';}
 t.stone+=back.stone;t.wood+=back.wood;removeCorridor(g,c.id);return back;
}
/** Take up a road the people no longer want: a finished one goes back to an ordinary path, which fades if nobody walks it. */
export function takeUpRoad(g:Game,team:number,id:number):{accepted:boolean;reason:string}{
 const c=routeCorridors(g).find(c=>c.id===id&&c.surface?.team===team);if(!c)return{accepted:false,reason:'There is no road of ours here'};
 const back=cancelRoad(g,c);if(back)return{accepted:true,reason:`Road given up · ${back.stone} stone, ${back.wood} logs back`};
 delete c.surface;touchRoutes(g);return{accepted:true,reason:'Road taken up. The path will fade if nobody walks it.'};
}
/** True when the b end is the one nearer the stores: the bed is laid from there. */
export function roadFromFarEnd(g:Game,c:Corridor,home:{x:number;z:number}|undefined=supplyDrops(g,c.surface?.team??corridorOwner(c))[0]){return !!home&&Math.hypot(c.bx-home.x,c.bz-home.z)<Math.hypot(c.ax-home.x,c.az-home.z);}
/** Where the bed has reached, starting from the end nearest the stores. */
export function roadHead(g:Game,c:Corridor){
 const line=corridorLine(c,g.state.seed,3,false),n=line.length/2,home=supplyDrops(g,c.surface?.team??corridorOwner(c))[0];
 const back=roadFromFarEnd(g,c,home);
 const f=c.surface?Math.min(1,c.surface.progress/c.surface.need):0,i=Math.min(n-1,Math.floor(f*(n-1))),k=back?n-1-i:i;
 return{x:line[k*2],z:line[k*2+1]};
}
export const crewOf=(g:Game,c:Corridor)=>g.state.units.filter(u=>u.roadWorkId===c.id&&u.team===c.surface?.team&&u.hp>0);
export function staffRoad(g:Game,c:Corridor){
 const s=c.surface!,team=s.team;if(!g.tribe(team)?.alive||reserveSeconds(g,team)<R.homeMealSeconds)return;
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner),want=Math.min(R.maximumHands,Math.max(1,Math.floor(adults.length/R.peoplePerHand)));
 let need=want-crewOf(g,c).length;if(need<=0)return;const p=roadHead(g,c);
 for(const u of adults.filter(u=>!u.militia&&!u.haulage&&!u.huntOnly&&availableToPlanner(u)&&dist(u,p)<R.hireMetres).sort((a,b)=>Number(a.job==='food')-Number(b.job==='food')||dist(a,p)-dist(b,p)||a.id-b.id)){
  if(need<=0)break;if(!g.workBoard.connected(g,u.x,u.z,p.x,p.z))continue;
  g.interruptMission(u);u.roadWorkId=c.id;u.order='hold';u.node=null;u.target=null;need--;
 }
}
export function leaveRoadWork(u:Unit){if(u.roadWorkId!==undefined)delete u.roadWorkId;}
/** One road hand: walk to the head of the road and lay it. True while they are on the job. */
export function roadCrewAI(g:Game,u:Unit,dt:number){
 if(u.roadWorkId===undefined)return false;
 const c=routeCorridors(g).find(c=>c.id===u.roadWorkId),s=c?.surface;
 if(!c||!s||!s.hands||s.team!==u.team||roadSurfaced(c)||u.prisoner||u.boat){delete u.roadWorkId;if(u.order==='hold')u.order='idle';return false;}
 if((u.hunger||0)>40){delete u.roadWorkId;u.order='idle';return false;}
 const p=roadHead(g,c);u.order='hold';
 if(dist(u,p)>R.reachMetres){u.tx=p.x;u.tz=p.z;u.workReason='Walking to the road work';g.steer(u,dt);if((u.stuckT||0)>12){delete u.roadWorkId;u.order='idle';}return true;}
 u.workReason=`Laying road · ${Math.floor(s.progress/s.need*100)}%`;s.progress=Math.min(s.need,s.progress+dt);
 if(roadSurfaced(c)){touchRoutes(g);for(const v of crewOf(g,c)){delete v.roadWorkId;v.order='idle';}if(s.team===0)g.banner('A road is finished. Loaded carts go much faster on it, in any weather.',4);}
 return true;
}
/** Say in a few words how worn or built a way is. */
export const wayWord=(c:Corridor)=>roadSurfaced(c)?'road':corridorWear(c)>=ROUTE_RULES.beaten?'beaten track':corridorWear(c)>=ROUTE_RULES.worn?'track':'path';
