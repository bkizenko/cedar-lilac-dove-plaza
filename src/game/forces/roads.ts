/**
 * F4 (claude/DESIGN-forces-layer.md section 4.2 item 2): the surfaced-road stage. A beaten route (routeWear corridor) can be
 * surfaced as a paid linear work: stone and wood per metre leave the stores at once, then the bed is laid at
 * FORCES.road.workSecondsPerMetre. A finished road reads as Surface 'surfaced' (carryPace ignores mud there and the wheel
 * bonus is highest), never drifts with traffic and never fades below 'beaten'.
 * Saved as the optional Corridor.surface record; only games with state.forces can create one.
 */
import type {Game} from '../sim';
import type {GameState} from '../types';
import {routeCorridors,corridorWear,roadSurfaced,touchRoutes,routesEnabled,type Corridor} from '../routeWear';
import {FORCES} from './rules';
import {yearSecondsOf} from '../calendarPacing';
import {slopeOfLine} from '../walkSlope';
import {reviewRoads} from './roadPlan';
import {tickRailWork,sanitizeRail} from '../ladder/rail';

export type RoadQuote={stone:number;wood:number;work:number;metres:number};
const forcesOn=(g:Pick<Game,'state'>)=>g.state.forces!==undefined;
const find=(g:Game,id:number)=>routeCorridors(g).find(c=>c.id===id) as Corridor|undefined;

/** Cost and labour to surface a corridor of this length. */
export function roadQuote(metres:number):RoadQuote{
 const m=Math.max(0,Number.isFinite(metres)?metres:0),R=FORCES.road;
 return{stone:Math.ceil(m*R.stonePerMetre),wood:Math.ceil(m*R.woodPerMetre),work:Math.round(m*R.workSecondsPerMetre),metres:Math.round(m)};
}
/** Why this team may not surface this corridor now, or null. */
export function roadIssue(g:Game,team:number,corridorId:number):string|null{
 if(!forcesOn(g))return'Surfaced roads are not part of this world';
 if(!routesEnabled(g))return'Worn routes are switched off';
 const c=find(g,corridorId);if(!c)return'No such route';
 if(c.surface)return roadSurfaced(c)?'This route is already surfaced':'Surfacing is already under way';
 if(corridorWear(c)<FORCES.surface.beatenWear)return'Only a beaten route can be surfaced: keep using it first';
 if(routeCorridors(g).filter(r=>r.surface).length>=FORCES.road.maxRoads)return`At most ${FORCES.road.maxRoads} surfaced roads`;
 const q=roadQuote(c.len),t=g.tribe(team);
 if((t.stone||0)<q.stone)return`Need ${q.stone} stone`;if((t.wood||0)<q.wood)return`Need ${q.wood} wood`;
 return null;
}
/** Pay and start surfacing. Goods leave the stores now; the work runs on the forces:roads tick. */
export function queueRoadSurfacing(g:Game,team:number,corridorId:number):{accepted:boolean;reason:string}{
 const issue=roadIssue(g,team,corridorId);if(issue)return{accepted:false,reason:issue};
 const c=find(g,corridorId)!,q=roadQuote(c.len);
 g.spend(team,{stone:q.stone,wood:q.wood});
 c.surface={v:1,team,progress:0,need:Math.max(1,Math.round(q.work*slopeOfLine(g,c.pts).digging))};
 return{accepted:true,reason:`Surfacing ${q.metres} m of road (${q.stone} stone, ${q.wood} wood, ${q.work}s of work)`};
}
/** Progress 0..1 of a corridor's surfacing, or null when none is ordered. */
export function roadProgress(c:Corridor):number|null{return c.surface?Math.min(1,c.surface.progress/c.surface.need):null;}

/** A road nobody keeps breaks up: when those who laid it are gone, or no town stands near either end any more, and nobody has walked it for a generation, frost and roots take the stones and it is a track again. */
export const ROAD_NEGLECT={/** years without a traveller: a laid road outlives those who laid it by a generation */years:30,/** metres from an end to a hall that still looks after it */near:160} as const;
export function neglectedRoads(g:Game):number{
 let n=0;for(const c of routeCorridors(g)){const s=c.surface;if(!s||s.progress<s.need||g.state.time-c.last<ROAD_NEGLECT.years*yearSecondsOf(g.state))continue;
  const kept=g.tribe(s.team)?.alive!==false&&g.state.buildings.some(b=>b.type==='townhall'&&b.hp>0&&(Math.hypot(b.x-c.ax,b.z-c.az)<ROAD_NEGLECT.near||Math.hypot(b.x-c.bx,b.z-c.bz)<ROAD_NEGLECT.near));
  if(!kept){delete c.surface;n++;}}
 if(n)touchRoutes(g);return n;
}
const looked=new WeakMap<Game,number>();
const pending=new WeakMap<Game,number>();
/** Advances open surfacing projects about once per sim second (at most maxRoads records). Returns at once without state.forces. */
export function forcesRoadsTick(g:Game,dt:number){
 if(!forcesOn(g)||!(dt>0))return;
 const acc=(pending.get(g)||0)+dt;if(acc<1){pending.set(g,acc);return;}pending.set(g,0);
 let done=false;
 for(const c of routeCorridors(g)){const s=c.surface;if(!s)continue;
  if(s.hands&&s.progress<s.need)continue; // laid by the people sent to it (roadCrews.ts)
  if(s.progress>=s.need){if(s.rail&&tickRailWork(c,acc)){done=true;if(s.rail.team===0)g.banner?.('Rail laid. A train runs as soon as an engine, 8 pig iron and 24 logs are in store',4);}continue;}
  s.progress=Math.min(s.need,s.progress+acc);
  if(s.progress>=s.need){done=true;if(s.team===0)g.banner?.('Road surfaced: carts keep their pace here in any weather',4);}}
 if(done)touchRoutes(g);
 if(g.state.time-(looked.get(g)??-1e9)>30){looked.set(g,g.state.time);neglectedRoads(g);}
 reviewRoads(g); // who lays roads, and which ways are worth one (roadPlan.ts)
}
/** Drops malformed Corridor.surface records and every surface record in a game without the layer. Never throws. */
export function sanitizeRoadSurfaces(s:GameState){
 const r=(s as {routeWear?:{corridors?:unknown}}).routeWear,list=r&&Array.isArray(r.corridors)?r.corridors as Record<string,unknown>[]:null;if(!list)return;
 const on=(s as {forces?:unknown}).forces!==undefined;
 for(const c of list){if(!c||typeof c!=='object'||c.surface===undefined)continue;
  const v=c.surface as Record<string,unknown>|null,ok=on&&!!v&&typeof v==='object'&&v.v===1&&Number.isSafeInteger(v.team)&&typeof v.need==='number'&&Number.isFinite(v.need)&&v.need>0&&typeof v.progress==='number'&&Number.isFinite(v.progress);
  if(!ok){delete c.surface;continue;}
  c.surface={v:1,team:v!.team,need:v!.need,progress:Math.max(0,Math.min(v!.need as number,v!.progress as number)),...(v!.hands===true?{hands:true as const}:{}),...(v!.drawn===true?{drawn:true as const}:{}),...(v!.rail!==undefined?{rail:v!.rail as {team:number;progress:number;need:number}}:{})};}
 sanitizeRail(s);
 const open=new Set(list.filter(c=>c&&(c.surface as {hands?:true}|undefined)?.hands).map(c=>c.id)),units=(s as {units?:{roadWorkId?:unknown}[]}).units;
 if(Array.isArray(units))for(const u of units)if(u&&u.roadWorkId!==undefined&&!open.has(u.roadWorkId))delete u.roadWorkId;
}
