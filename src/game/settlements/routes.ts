/**
 * Route cache for the settlements runtime (DESIGN-languages-civs-settlements.md sections 5.2 Distance and Link, 7 Routes, 9 budget).
 *
 * No path search ever runs here. The walking-cost length of the road from a hall to the capital is estimated by sampling the
 * straight line every ROUTE_RULES.stepMeters with the same cost model as influenceField.ts (horizontal metres plus 3 m per metre
 * climbed); open water counts double unless both ends have a dock (a port leg), and a finished bridge is dry ground (travelHeight).
 * The result is cached on the HallRecord (routeMetres, routeRev) and recomputed only when routeRevision changes, which happens when
 * a bridge is finished or lost or a terrain cut is made. When state.realm.routes holds the pair, its metres win.
 * The link score reads trail wear along the same line (trails.ts), so a worn road between the two halls holds the hall.
 */
import type {Game} from '../sim';
import type {Building} from '../types';
import {INFLUENCE_RULES} from '../influenceField';
import {trailCell} from '../trails';
import {routeCorridors,corridorWear,corridorGap,roadSurfaced,roadJoins,ROUTE_RULES as WEAR} from '../routeWear';
import {hash32} from '../rulerCore';
import type {HallRecord} from './schema';

export const ROUTE_RULES={stepMeters:8,maxSamples:200,waterFactor:2,portMeters:60,wornTrail:.5,dockLinkBonus:.5,/** a finished road between two halls makes the way count as this much of its length */roadDistance:.6} as const;

type P={x:number;z:number};
const finishedOf=(g:Game,type:Building['type'],team:number)=>g.state.buildings.filter(b=>b.type===type&&b.team===team&&b.hp>0&&g.finished(b));
/** Changes when a bridge is finished or lost or terrain is cut: the only events that change the walking cost between two halls. */
export function routeRevision(g:Game):number{
 const bridges=g.state.buildings.filter(b=>b.type==='bridge'&&b.hp>0&&g.finished(b)).map(b=>b.id).sort((a,b)=>a-b);
 return hash32('settlement-route',g.terrainRevision(),routeCorridors(g).filter(roadSurfaced).reduce((n,c)=>n+c.id*31+1,0),bridges.length,...bridges.slice(0,64))&0x7fffffff;
}
const isWater=(g:Game,x:number,z:number)=>g.waterAt(x,z)>g.travelHeight(x,z)+.3;
const hasPort=(g:Game,p:P,team:number)=>finishedOf(g,'dock',team).some(d=>Math.hypot(d.x-p.x,d.z-p.z)<=ROUTE_RULES.portMeters);
/** Walking-cost metres from a to b (pure read of terrain, water, bridges and docks; no path search). */
export function estimateRouteMetres(g:Game,a:P,b:P,team=0):number{
 const d=Math.hypot(b.x-a.x,b.z-a.z);if(d<1e-6)return 0;
 const n=Math.max(1,Math.min(ROUTE_RULES.maxSamples,Math.ceil(d/ROUTE_RULES.stepMeters))),step=d/n;
 const port=hasPort(g,a,team)&&hasPort(g,b,team);
 let cost=0,ph=g.travelHeight(a.x,a.z);
 for(let i=1;i<=n;i++){
  const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=g.travelHeight(x,z);
  const climb=Math.max(0,h-ph)*INFLUENCE_RULES.verticalCostMetersPerMeter;ph=h;
  cost+=(isWater(g,x,z)&&!port?step*ROUTE_RULES.waterFactor:step)+climb;
 }
 return Math.round(cost);
}
/** Halls joined by a finished road, straight or over other towns. */
export const joinedByRoad=(g:Game,a:P,b:P)=>roadJoins(g,a,b);
/** 0..1: share of the line between the two halls on worn trail or path, plus a port link when both ends have a dock. */
export function linkScore(g:Game,a:P,b:P,team=0):number{
 if(joinedByRoad(g,a,b))return 1;
 const paths=routeCorridors(g).filter(c=>corridorWear(c)>=WEAR.worn);
 const trails=g.state.trails;const port=hasPort(g,a,team)&&hasPort(g,b,team)?ROUTE_RULES.dockLinkBonus:0;
 if(!trails?.length&&!paths.length)return port;
 const worn=new Set<number>();for(const t of trails??[])if(t.wear>ROUTE_RULES.wornTrail)worn.add(t.cell);
 if(!worn.size&&!paths.length)return port;
 const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.min(ROUTE_RULES.maxSamples,Math.ceil(d/ROUTE_RULES.stepMeters)));let hit=0;
 for(let i=0;i<=n;i++){const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(worn.has(trailCell(x,z,g.world.size))||paths.some(c=>corridorGap(c,x,z)<WEAR.matchMetres))hit++;}
 return Math.min(1,hit/(n+1)+port);
}
/** Route metres for a hall record, from the realm route table, the record's cache, or a fresh estimate (and the cache is updated). */
export function hallRouteMetres(g:Game,rec:HallRecord,hall:P&{id:number},capital:P&{id:number},rev=routeRevision(g)):number{
 const road=()=>joinedByRoad(g,hall,capital)?ROUTE_RULES.roadDistance:1,realm=g.state.realm?.routes.find(r=>(r.a===hall.id&&r.b===capital.id)||(r.a===capital.id&&r.b===hall.id));
 if(realm){if(rec.routeRev!==rev||!(rec.routeMetres>0)){rec.routeMetres=Math.round(realm.metres*road());rec.routeRev=rev;}return rec.routeMetres;}
 if(rec.routeRev===rev&&rec.routeMetres>0)return rec.routeMetres;
 rec.routeMetres=Math.round(estimateRouteMetres(g,hall,capital)*road());rec.routeRev=rev;return rec.routeMetres;
}
