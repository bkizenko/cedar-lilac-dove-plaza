/**
 * Route gaps (DESIGN-languages-civs-settlements.md motive M2 and section 6.2: "a hall, outpost or waystation closes a route gap, so caravans
 * that turned back now complete"). Only under state.settlements, only for the player's trade carriers on foot.
 *
 * Gap test (pure): along the straight line from the player's store nearest the destination to the destination, every shelter within
 * GAP_RULES.lineReachMetres of the line is projected onto it; the longest stretch between consecutive shelters is the gap. A gap longer than
 * GAP_RULES.maxGapMetres (two and a half days' walk, about 600 m) cannot be crossed: a carrier more than turnBackMetres (half of it) from any
 * shelter turns back with its goods, and the place is recorded as a red gap. Shelters: the player's finished halls, warehouses, frontier
 * posts and docks; built waystations (stage 1+) of the player or of any society not at war with it; the destination's own halls and camp.
 * Raising a hall, post or waystation in the gap closes it (closedAt), and carriers that reach the destination afterwards count as completed.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {ROUTE_RULES} from '../routeWear';
import {stationsOf} from '../waystations';
import {societiesAreFoes} from '../societyRelations';
import {releaseTradeReservation} from '../tradeReservations';
import {fileReport} from '../realm/reports';
import {INCENTIVE_LIMITS,type RouteGapMark} from './incentivesState';

export const GAP_RULES={dayWalkMetres:ROUTE_RULES.dayWalkMetres,maxGapMetres:ROUTE_RULES.dayWalkMetres*2.5,turnBackMetres:ROUTE_RULES.dayWalkMetres*1.25,
 lineReachMetres:70,checkSeconds:1,arrivalMeters:45} as const;
type P={x:number;z:number};
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);

/** Longest unsheltered stretch from a to b (metres) and where it starts and ends. Pure. */
export function longestGap(a:P,b:P,shelters:readonly P[],reach:number=GAP_RULES.lineReachMetres):{gap:number;from:P;to:P;length:number}{
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<1e-6)return{gap:0,from:a,to:b,length:0};
 const ts=[0,1];for(const s of shelters){const t=((s.x-a.x)*dx+(s.z-a.z)*dz)/(len*len);if(t<=0||t>=1)continue;const px=a.x+dx*t,pz=a.z+dz*t;if(Math.hypot(s.x-px,s.z-pz)<=reach)ts.push(t);}
 ts.sort((x,y)=>x-y);let best=0,bi=0;for(let i=1;i<ts.length;i++){const d=(ts[i]-ts[i-1])*len;if(d>best){best=d;bi=i;}}
 const at=(t:number)=>({x:a.x+dx*t,z:a.z+dz*t});return{gap:best,from:at(ts[bi-1]??0),to:at(ts[bi]??1),length:len};
}
export const gapTooLong=(gap:number)=>gap>GAP_RULES.maxGapMetres;

/** Shelter points a traveller of `team` can rest at on the way to `dest` (see the header). */
export function sheltersFor(g:Game,team:number,dest:number):P[]{
 const out:P[]=[];
 for(const b of g.state.buildings){if(b.hp<=0||!g.finished(b))continue;
  if(b.team===team&&['townhall','warehouse','cornerstone','dock'].includes(b.type))out.push(b);else if(b.team===dest&&b.type==='townhall')out.push(b);}
 for(const s of stationsOf(g))if(s.stage>=1&&(s.team===team||!societiesAreFoes(g,team,s.team)))out.push(s);
 const camp=g.tribe(dest)?.alive!==false?g.campOf(dest):undefined;if(camp)out.push(camp);
 return out;
}
/** The destination point of a trade with `dest`: its nearest hall to the player's store, else its camp. */
function destinationOf(g:Game,team:number,dest:number,from:P):P|undefined{
 const halls=g.state.buildings.filter(b=>b.team===dest&&b.type==='townhall'&&b.hp>0&&g.finished(b));
 let best:P|undefined,bd=Infinity;for(const h of halls){const d=dist(h,from);if(d<bd){bd=d;best=h;}}
 return best??g.campOf(dest)??undefined;
}
export type RouteGap={team:number;dest:number;from:P;to:P;gap:number;crossable:boolean;length:number;gapFrom:P;gapTo:P};
/** The gap on the road from `team`'s nearest store to society `dest`. Pure read. Undefined when either end is missing. */
export function routeGap(g:Game,team:number,dest:number):RouteGap|undefined{
 const stores=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)&&['townhall','warehouse'].includes(b.type));if(!stores.length)return undefined;
 const any=destinationOf(g,team,dest,stores[0]);if(!any)return undefined;
 let from=stores[0];for(const s of stores)if(dist(s,any)<dist(from,any))from=s;
 const to=destinationOf(g,team,dest,from)!;const lg=longestGap(from,to,sheltersFor(g,team,dest));
 return{team,dest,from:{x:from.x,z:from.z},to:{x:to.x,z:to.z},gap:Math.round(lg.gap),crossable:!gapTooLong(lg.gap),length:Math.round(lg.length),gapFrom:lg.from,gapTo:lg.to};
}
/** Gaps on the roads the player actually uses: caravan routes and current trade partners. */
export function usedRouteGaps(g:Game,team=0):RouteGap[]{
 const dests=new Set<number>();for(const r of g.state.routes)if(r.caravan&&r.team!==team)dests.add(r.team);
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.tradeTeam>0)dests.add(u.tradeTeam);
 return [...dests].sort((a,b)=>a-b).map(d=>routeGap(g,team,d)).filter((x):x is RouteGap=>!!x);
}

const isOutbound=(u:Unit)=>u.team===0&&u.hp>0&&!u.prisoner&&!u.boat&&u.order==='trade'&&!!u.trade&&u.tradeTeam>0;
const counted=new WeakMap<Game,Set<number>>();
/** One check per second: outbound carriers deep in an uncrossable gap turn back with their goods; closed gaps are noted; arrivals counted. */
export function tickRouteGaps(g:Game){
 const st=g.state.settlements;if(!st)return;
 const gaps=st.gaps??[],now=g.state.time;
 for(const u of g.state.units){
  if(!isOutbound(u))continue;
  const key=`0:${u.tradeTeam}`,mark=gaps.find(m=>m.key===key);
  const shelters=sheltersFor(g,0,u.tradeTeam);
  const dest=destinationOf(g,0,u.tradeTeam,u);
  if(dest&&dist(u,dest)<=GAP_RULES.arrivalMeters){
   if(mark?.closedAt!==undefined){let set=counted.get(g);if(!set){set=new Set();counted.set(g,set);}if(!set.has(u.id)){set.add(u.id);mark.completed=(mark.completed??0)+1;}}
   continue;
  }
  let near=Infinity;for(const s of shelters)near=Math.min(near,dist(u,s));
  if(near<=GAP_RULES.turnBackMetres)continue;
  const rg=routeGap(g,0,u.tradeTeam);if(!rg||rg.crossable)continue;
  // turn back: the goods ride home on the carrier (the same release as tradeAI's turn-back)
  releaseTradeReservation(g,u);u.trade=null;u.procurement=undefined;u.customOffer=undefined;const destTeam=u.tradeTeam;u.tradeTeam=0;u.order='return';
  u.workReason=`No shelter for ${rg.gap} m: turned back`;
  if(mark){mark.turnedBack++;mark.at=now;mark.x=u.x;mark.z=u.z;mark.gap=rg.gap;delete mark.closedAt;}
  else{gaps.push({key,team:destTeam,x:u.x,z:u.z,gap:rg.gap,at:now,turnedBack:1});if(gaps.length>INCENTIVE_LIMITS.gaps)gaps.shift();st.gaps=gaps;
   const name=g.tribe(destTeam)?.name??'a neighbour',mid={x:(rg.gapFrom.x+rg.gapTo.x)/2,z:(rg.gapFrom.z+rg.gapTo.z)/2};
   const text=`No shelter for ${rg.gap} m on the road to ${name}: caravans turn back here. A hall, outpost or waystation in the gap would let them through.`;
   if(!fileReport(g,{scope:{kind:'realm'},severity:'notice',cause:'settlements:routeGap',text,jump:mid}))g.banner(text,5);}
 }
 for(const m of gaps){if(m.closedAt!==undefined)continue;const rg=routeGap(g,0,m.team);if(rg&&rg.crossable)m.closedAt=now;}
}
export type GapView=RouteGapMark&{open:boolean};
/** The red gaps for the map: every recorded turn-back with whether it is still open. */
export const gapViews=(g:Game):GapView[]=>(g.state.settlements?.gaps??[]).map(m=>({...m,open:m.closedAt===undefined}));
