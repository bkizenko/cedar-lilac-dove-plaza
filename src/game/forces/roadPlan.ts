/** Which road is worth laying unasked, one rule for the player's people (with Auto on) and every other people.
 *  A road is only laid between two places people really go between: from one settlement to another, never out to a workplace. It is planned whole,
 *  from end to end, starts from a road we already have where there is one, and is not begun if it would stop short. */
import type {Game} from '../sim';
import {routeCorridors,corridorGap,roadJoins,roadSurfaced,routeRevision,ROUTE_RULES,type Corridor} from '../routeWear';
import {planDrawnRoad,layDrawnRoad,type DrawnRoad} from '../drawnRoad';
import {carrierOf} from './pace';
import {roadQuote} from './roads';
import {actsUnasked,crewOf,staffRoad,ROAD_CREW_RULES} from './roadCrews';
import {FORCES,type Carrier} from './rules';
import {reserveSeconds} from '../settlement';
import {rivalTradeReserve} from '../rivalTrade';
import {yearSecondsOf} from '../calendarPacing';
import {UNITS} from '../constants';
import {societyRelation} from '../societyRelations';
import {slopeOfLine} from '../walkSlope';

export const ROAD_PLAN_RULES={/** a walk ends in the yard of a hall, or beside a quarry or landing */hallYard:45,workYard:22,/** nearer than this is one place */leastMetres:28,mostMetres:700,
 /** more than one journey within living memory */townTrips:1.2,/** from this age towns are joined unasked, as far as this */engineAge:6,neighbourMetres:330,/** seconds before a way that could not be planned is looked at again */tryAgain:240,plansPerReview:2,cacheSeconds:30} as const;
const R=ROAD_PLAN_RULES;
type Pt={x:number;z:number};
export type Place=Pt&{id:number;kind:'hall'|'quarry'|'landing';team:number};
export type RoadChoice={from:Place;to:Place;score:number;plan:DrawnRoad};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),yard=(p:Place)=>p.kind==='hall'?R.hallYard:R.workYard;

export function roadPlaces(g:Game,team:number):Place[]{
 const out:Place[]=[];
 for(const b of g.state.buildings){if(b.hp<=0||!g.finished(b)||b.team===3)continue;
  if(b.type==='townhall'&&(b.team===team||g.tribe(b.team)?.alive&&!g.tribe(b.team)?.hostile))out.push({id:b.id,x:b.x,z:b.z,kind:'hall',team:b.team});
}
 return out;
}
/** Journeys remembered between two places, both ways, by anyone; goods on the way from one of our towns to another count too. */
export function tripsBetween(g:Game,a:Place,b:Place){
 let n=0;const A=yard(a),B=yard(b);
 for(const c of routeCorridors(g)){const p={x:c.ax,z:c.az},q={x:c.bx,z:c.bz};if(gap(p,a)<A&&gap(q,b)<B||gap(q,a)<A&&gap(p,b)<B)n+=c.trips;}
 for(const p of g.state.production?.projects??[]){const d=p.autoTownDelivery;if(d&&(d.from===a.id&&d.to===b.id||d.from===b.id&&d.to===a.id))n+=1;}
 return n;
}
/** The way most walked between two places now, or the straight line. */
function waysBetween(g:Game,a:Place,b:Place):readonly number[]{
 let best:readonly number[]=[a.x,a.z,b.x,b.z],most=0;const A=yard(a),B=yard(b);for(const c of routeCorridors(g)){const p={x:c.ax,z:c.az},q={x:c.bx,z:c.bz};if(c.trips>most&&(gap(p,a)<A&&gap(q,b)<B||gap(q,a)<A&&gap(p,b)<B)){most=c.trips;best=c.pts;}}
 return best;
}
/** Seconds saved on a metre of road by the way this people really travels: little on foot, much behind a cart. */
export function savedPerMetre(g:Game,team:number){
 let sum=0,n=0;const one=(k:Carrier)=>{const s=FORCES.load[k].surface;return(1/s.trail-1/s.surfaced)/UNITS.worker.speed;};
 for(const u of g.state.units){if(u.team!==team||u.hp<=0||u.type!=='worker')continue;const k=carrierOf(u);if(!k)continue;sum+=one(k);n++;}
 return n?sum/n:one('person');
}
export function roadWorth(g:Game,team:number,metres:number,trips:number,slope:{digging:number;saved:number}={digging:1,saved:0}){
 const q=roadQuote(metres);return{savedPerYear:trips*Math.LN2/ROUTE_RULES.halfLifeSeconds*metres*(savedPerMetre(g,team)+slope.saved/UNITS.worker.speed)*yearSecondsOf(g.state),cost:q.work*slope.digging+(q.stone+q.wood)*ROAD_CREW_RULES.materialSeconds};
}
const joined=(g:Game,a:Place,b:Place)=>roadJoins(g,a,b,Math.min(yard(a),yard(b)));
/** A people of engines does not wait until a track is worn: it joins its own towns, and the town of a neighbour it knows and is not at odds with. Counted as a few journeys. */
function opensUp(g:Game,team:number,to:Place,metres:number){
 if(g.tribe(team).age<R.engineAge||metres>R.neighbourMetres||to.kind!=='hall')return 0;if(to.team===team)return R.townTrips+.3;
 const a=societyRelation(g,team,to.team),b=societyRelation(g,to.team,team);return a.known&&!a.hostile&&!b.hostile&&a.trust>=.05&&a.grievance<.15&&b.grievance<.15?R.townTrips+.3:0;
}
/** Pairs people travel between, each with what a road there is worth (1 and over is worth it). Halls first, then work. */
function pairs(g:Game,team:number){
 const places=roadPlaces(g,team),mine=places.filter(p=>p.kind==='hall'&&p.team===team),out:{from:Place;to:Place;score:number}[]=[];
 for(const from of mine)for(const to of places){
  if(to.kind==='hall'&&to.team===team&&to.id<=from.id)continue;
  const d=gap(from,to);if(d<R.leastMetres||d>R.mostMetres)continue;
  // a quarry or landing is served from the hall it lies nearest
  if(to.kind!=='hall'&&mine.some(h=>gap(h,to)<d))continue;
  const trips=Math.max(tripsBetween(g,from,to),opensUp(g,team,to,d));if(trips<R.townTrips)continue;
  const w=roadWorth(g,team,d,trips,slopeOfLine(g,waysBetween(g,from,to))),paid=w.savedPerYear*ROAD_CREW_RULES.paybackYears/w.cost;
  out.push({from,to,score:to.kind==='hall'?1+trips*.05+paid:paid});}
 return out.sort((a,b)=>b.score-a.score||a.from.id-b.from.id||a.to.id-b.to.id);
}
/** Where a road out of this place should begin: the nearest point to the other end of any finished road that already serves it. */
function startOf(g:Game,a:Place,b:Pt):Pt{
 let best:Pt=a,d=gap(a,b)-6;
 for(const c of routeCorridors(g)){if(!roadSurfaced(c))continue;
  for(let i=0;i<c.pts.length;i+=2){const p={x:c.pts[i],z:c.pts[i+1]},e=gap(p,b);if(e<d&&roadJoins(g,a,p,yard(a))){best=p;d=e;}}}
 return best;
}
type Memory={rev:number;at:number;stock:string;wish:{choice?:RoadChoice;why:string};failed:Map<string,number>};
const memory=new WeakMap<Game['state'],Map<number,Memory>>();
/** The road this people would lay next, or in a few words why there is none. Read by Auto, by every ruler, and by the brain that looks ahead. */
export function roadWish(g:Game,team:number):{choice?:RoadChoice;why:string}{
 if(!g.state.forces)return{why:'roads are not part of this world'};
 let all=memory.get(g.state);if(!all)memory.set(g.state,all=new Map());const old=all.get(team),t=g.tribe(team),rev=routeCorridors(g).filter(c=>c.surface).length;
 const stock=`${Math.floor(t.stone/10)}|${Math.floor(t.wood/10)}`;
 if(old&&old.rev===rev&&old.stock===stock&&g.state.time>=old.at&&g.state.time-old.at<R.cacheSeconds)return old.wish;
 const failed=old?.failed??new Map<string,number>(),wish:{choice?:RoadChoice;why:string}={why:'nobody travels between two places often enough yet'};let plans=0;
 for(const p of pairs(g,team)){
  if(p.score<=1)break;if(joined(g,p.from,p.to))continue;
  const key=`${p.from.id}:${p.to.id}`;if((failed.get(key)??-1)>g.state.time)continue;
  if(plans++>=R.plansPerReview)break;
  const from=startOf(g,p.from,p.to),to=startOf(g,p.to,from),plan=planDrawnRoad(g,[from,to],team,R.mostMetres,R.hallYard-8);
  if(plan.issue===null&&!plan.note){
   if(t.stone-plan.stone<rivalTradeReserve(g,team,'stone')*.5||t.wood-plan.wood<rivalTradeReserve(g,team,'wood')*.5){wish.why='a road there would take stone or timber we need';continue;}
   wish.choice={...p,plan};wish.why='';break;}
  if(/needs/.test(plan.issue??'')){wish.why=plan.issue!;continue;}
  failed.set(key,g.state.time+R.tryAgain);wish.why=plan.note||plan.issue||wish.why;}
 all.set(team,{rev,at:g.state.time,stock,wish,failed});return wish;
}
export const bestRoad=(g:Game,team:number)=>roadWish(g,team).choice;
export const roadUnderWay=(g:Game,team:number)=>routeCorridors(g).some(c=>c.surface?.team===team&&!roadSurfaced(c));
/** Lay the best road there is. '' when it is begun or one is already being laid; otherwise the reason. */
export function layBestRoad(g:Game,team:number):{road:Corridor|null;why:string}{
 if(roadUnderWay(g,team))return{road:null,why:''}; // finish one before starting another
 const w=roadWish(g,team);if(!w.choice)return{road:null,why:w.why};
 const r=layDrawnRoad(g,w.choice.plan,team);if(!r.road)return{road:null,why:r.reason};
 memory.get(g.state)?.delete(team);
 if(team===0)g.banner(`Our people are laying a road to the ${w.choice.to.kind==='hall'?'next town':w.choice.to.kind}.`,4);
 return{road:r.road,why:''};
}
/** How many of the places people travel between are already joined, 0 to 1. */
export function roadShare(g:Game,team:number){
 const all=pairs(g,team).filter(p=>p.score>1||joined(g,p.from,p.to));return all.length?all.filter(p=>joined(g,p.from,p.to)).length/all.length:0;
}
const reviews=new WeakMap<Game['state'],number>();
export function reviewRoads(g:Game){
 if(!g.state.forces||g.state.time<(reviews.get(g.state)??0))return;reviews.set(g.state,g.state.time+ROAD_CREW_RULES.reviewSeconds);
 for(const c of routeCorridors(g))if(c.surface?.hands&&!roadSurfaced(c)&&crewOf(g,c).length<ROAD_CREW_RULES.maximumHands)staffRoad(g,c);
 for(const t of g.state.tribes)if(actsUnasked(g,t.id)&&reserveSeconds(g,t.id)>=ROAD_CREW_RULES.homeMealSeconds*1.5)layBestRoad(g,t.id);
}

/* ------------------------------------------------------------------ going by road */
type Net={rev:number;state:unknown;roads:{pts:number[];at:number[]}[];links:[number,number,number,number][]};
const nets=new WeakMap<Game,Net>();
const place=(r:Net['roads'][number],s:number):Pt=>{let i=0;while(i<r.at.length-2&&r.at[i+1]<s)i++;const f=(s-r.at[i])/(r.at[i+1]-r.at[i]||1);return{x:r.pts[i*2]+(r.pts[i*2+2]-r.pts[i*2])*f,z:r.pts[i*2+1]+(r.pts[i*2+3]-r.pts[i*2+1])*f};};
function onto(r:Net['roads'][number],p:Pt){
 let best=Infinity,s=0;const q=r.pts;
 for(let i=0;i+3<q.length;i+=2){const dx=q[i+2]-q[i],dz=q[i+3]-q[i+1],f=Math.max(0,Math.min(1,((p.x-q[i])*dx+(p.z-q[i+1])*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(p.x-q[i]-dx*f,p.z-q[i+1]-dz*f);if(d<best){best=d;s=r.at[i/2]+Math.hypot(dx,dz)*f;}}
 return{gap:best,s};
}
function netOf(g:Game):Net{
 const rev=routeRevision(g),old=nets.get(g);if(old&&old.rev===rev&&old.state===g.state)return old;
 const roads=routeCorridors(g).filter(roadSurfaced).map(c=>{const pts=c.pts,at=[0];for(let i=2;i<pts.length;i+=2)at.push(at.at(-1)!+Math.hypot(pts[i]-pts[i-2],pts[i+1]-pts[i-1]));return{pts,at};}),links:Net['links']=[];
 roads.forEach((a,i)=>{for(const s of [0,a.at.at(-1)!]){const p=place(a,s);roads.forEach((b,j)=>{if(i===j)return;const o=onto(b,p);if(o.gap<ROUTE_RULES.matchMetres)links.push([i,s,j,o.s],[j,o.s,i,s]);});}});
 const net={rev,state:g.state,roads,links};nets.set(g,net);return net;
}
/** The way by road between two places when it is quicker than going straight, as points to walk; null when it is not. `gain` is how much
 *  faster this traveller goes on a road than off it. Pure read; whether every step is open is for the walker to check. */
export function wayByRoad(g:Game,a:Pt,b:Pt,gain:number,slack=1):Pt[]|null{
 if(!g.state.forces||gain<=1)return null;const net=netOf(g),n=net.roads.length;if(!n)return null;
 const crow=gap(a,b);if(crow<20)return null;const limit=crow*slack*.97;
 type Node={road:number;s:number;cost:number;from:Node|null};
 // people cut in at a slant, not square to the road
 const reach=(r:Net['roads'][number],p:Pt)=>{const o=onto(r,p),slant=o.gap/Math.sqrt(gain*gain-1),top=r.at.at(-1)!;return[o.s,Math.max(0,o.s-slant),Math.min(top,o.s+slant)].map(s=>({s,gap:gap(place(r,s),p)}));};
 const ends=net.roads.map(r=>reach(r,b)),open:Node[]=[],done=new Set<string>();
 net.roads.forEach((r,i)=>{for(const o of reach(r,a))if(o.gap<limit)open.push({road:i,s:o.s,cost:o.gap,from:null});});
 let best:Node|null=null,bestCost=limit;
 while(open.length){
  open.sort((p,q)=>q.cost-p.cost);const c=open.pop()!;if(c.cost>=bestCost)break;const key=`${c.road}:${Math.round(c.s)}`;if(done.has(key))continue;done.add(key);
  for(const out of ends[c.road]){const total=c.cost+Math.abs(out.s-c.s)/gain+out.gap;if(total<bestCost){bestCost=total;best={road:c.road,s:out.s,cost:total,from:c};}}
  for(const [i,s,j,t] of net.links)if(i===c.road)open.push({road:j,s:t,cost:c.cost+Math.abs(s-c.s)/gain+gap(place(net.roads[i],s),place(net.roads[j],t)),from:{road:i,s,cost:0,from:c}});
 }
 if(!best)return null;
 const stops:Node[]=[];for(let k:Node|null=best;k;k=k.from)stops.push(k);stops.reverse();
 const way:Pt[]=[];for(let k=0;k<stops.length;k++){const n=stops[k],r=net.roads[n.road],p=stops[k-1];
  if(p&&p.road===n.road){const back=n.s<p.s,mid:Pt[]=[];r.at.forEach((s,i)=>{if(s>Math.min(p.s,n.s)+.5&&s<Math.max(p.s,n.s)-.5)mid.push({x:r.pts[i*2],z:r.pts[i*2+1]});});if(back)mid.reverse();way.push(...mid);}
  way.push(place(r,n.s));}
 way.push({x:b.x,z:b.z});return way.filter((p,i)=>!i||gap(p,way[i-1])>.3||i===way.length-1);
}
export const roadGainOf=(k:Carrier)=>FORCES.load[k].surface.surfaced/FORCES.load[k].surface.offTrail;
/** Whether a road serves this spot. */
export const onRoadNet=(g:Game,p:Pt,reach=R.hallYard)=>routeCorridors(g).some(c=>roadSurfaced(c)&&corridorGap(c,p.x,p.z)<reach);
