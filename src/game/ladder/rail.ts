/**
 * LATE2: rail as a road surface (Industrial Age, ladder E worlds only). A finished F4 surfaced road can be laid with iron rail: pig iron, bricks
 * (the bed) and timber sleepers per metre leave the team's stores at once, then the track is laid at RAIL_RULES.workSecondsPerMetre. Wheeled carriers
 * (hand carts and draft carts) run faster on a finished rail than on any road. The record is the optional Corridor.surface.rail field, so no
 * save-format change; a game without ladder E (or without the forces layer) never creates or honours one. Same rule for every society (the
 * check and the spend take a team), though rivals do not surface roads at all yet, so the player is the only society that lays rail today.
 */
import type {Game} from '../sim';
import type {GameState} from '../types';
import {routeCorridors,roadSurfaced,touchRoutes,type Corridor} from '../routeWear';
import {INDUSTRY_RULES} from './industry';

export const RAIL_RULES={version:1,
 /** Per metre of route: pig iron rail, bricks for the bed and cuttings, timber sleepers. */
 pigIronPerMetre:.2,brickPerMetre:.15,woodPerMetre:.12,
 /** Labour per metre (sim seconds). */
 workSecondsPerMetre:2.4,
 /** Wheeled carriers move this much faster on finished rail than their surfaced-road pace. */
 paceGain:1.4,
 /** At most this many rail projects (open or finished) per game. */
 maxRails:24,
 /** Steam engines a society must hold in store to lay rail (the traction the line is built for). */
 enginesHeld:1} as const;

export type RailQuote={pigIron:number;brick:number;wood:number;work:number;metres:number};
export function railQuote(metres:number):RailQuote{
 const m=Math.max(0,Number.isFinite(metres)?metres:0),R=RAIL_RULES;
 return{pigIron:Math.ceil(m*R.pigIronPerMetre),brick:Math.ceil(m*R.brickPerMetre),wood:Math.ceil(m*R.woodPerMetre),work:Math.round(m*R.workSecondsPerMetre),metres:Math.round(m)};
}
const find=(g:Game,id:number)=>routeCorridors(g).find(c=>c.id===id) as Corridor|undefined;
/** True once a corridor's rail is laid. */
export const railLaid=(c:Corridor)=>!!c.surface?.rail&&c.surface.rail.progress>=c.surface.rail.need;
/** Rails and wheels are pig iron first, and worked iron from the store for what is missing. */
export const railMetal=(g:Game,team:number)=>(((g.tribe(team).items??{}) as Record<string,number|undefined>).pigIron||0)+Math.max(0,Math.floor(g.tribe(team).iron||0));
export function payRailMetal(g:Game,team:number,n:number){const t=g.tribe(team),it=(t.items??={}) as Record<string,number>;
 // plenty of worked iron: that is rolled into rails, and the pig iron is left for engines and dynamos
 if((t.iron||0)>=n+200){g.spend(team,{iron:n});return;}
 const pig=Math.min(n,it.pigIron||0);it.pigIron=(it.pigIron||0)-pig;if(n>pig)g.spend(team,{iron:n-pig});}
/** Why this team may not lay rail on this corridor now, or null. */
export function railIssue(g:Game,team:number,corridorId:number):string|null{
 if(g.state.ladderE!==1)return'This world has no rail';
 if(g.state.forces===undefined)return'Surfaced roads are not part of this world';
 const t=g.tribe(team);if(!t)return'No such society';
 if(t.age<INDUSTRY_RULES.industrialAge)return'Rail needs the Industrial Age';
 const c=find(g,corridorId);if(!c)return'No such route';
 if(!roadSurfaced(c))return'Rail is laid on a finished surfaced road: surface the route first';
 if(c.surface!.rail)return railLaid(c)?'This route already has rail':'Rail is already being laid';
 if(routeCorridors(g).filter(r=>r.surface?.rail).length>=RAIL_RULES.maxRails)return`At most ${RAIL_RULES.maxRails} rail lines`;
 const it=(t.items??{}) as Record<string,number|undefined>,q=railQuote(c.len);
 if((it.steamEngine||0)<RAIL_RULES.enginesHeld)return`Rail needs ${RAIL_RULES.enginesHeld} steam engine in store for traction`;
 if(railMetal(g,team)<q.pigIron)return`Need ${q.pigIron} pig iron or iron`;
 if((it.brick||0)<q.brick)return`Need ${q.brick} bricks`;
 if((t.wood||0)<q.wood)return`Need ${q.wood} wood`;
 return null;
}
/** Pay and start laying rail. Goods leave the stores now; the work runs on the forces:roads tick. */
export function queueRail(g:Game,team:number,corridorId:number):{accepted:boolean;reason:string}{
 const issue=railIssue(g,team,corridorId);if(issue)return{accepted:false,reason:issue};
 const c=find(g,corridorId)!,q=railQuote(c.len),t=g.tribe(team),it=t.items as Record<string,number>;
 payRailMetal(g,team,q.pigIron);it.brick=(it.brick||0)-q.brick;g.spend(team,{wood:q.wood});
 c.surface!.rail={team,progress:0,need:Math.max(1,q.work)};
 return{accepted:true,reason:`Laying ${q.metres} m of rail (${q.pigIron} pig iron, ${q.brick} bricks, ${q.wood} wood, ${q.work}s of work)`};
}
/** Progress 0..1 of a corridor's rail, or null when none is ordered. */
export function railProgress(c:Corridor):number|null{const r=c.surface?.rail;return r?Math.min(1,r.progress/r.need):null;}
/** Advances one corridor's rail by dt seconds; returns true when it just finished. Called from the forces roads tick. */
export function tickRailWork(c:Corridor,dt:number):boolean{
 const r=c.surface?.rail;if(!r||r.progress>=r.need)return false;
 r.progress=Math.min(r.need,r.progress+dt);return r.progress>=r.need;
}
export {touchRoutes};
/** Keeps only well-formed rail records, and only in ladder E worlds with a finished road under them. Never throws. */
export function sanitizeRail(s:GameState){
 const rw=(s as {routeWear?:{corridors?:unknown}}).routeWear,list=rw&&Array.isArray(rw.corridors)?rw.corridors as Record<string,unknown>[]:null;if(!list)return;
 const on=(s as {ladderE?:unknown}).ladderE===1;
 for(const c of list){const sf=c&&typeof c==='object'?c.surface as Record<string,unknown>|undefined:undefined;if(!sf||typeof sf!=='object'||sf.rail===undefined)continue;
  const r=sf.rail as Record<string,unknown>|null,done=typeof sf.progress==='number'&&typeof sf.need==='number'&&sf.progress>=sf.need;
  const ok=on&&done&&!!r&&typeof r==='object'&&Number.isSafeInteger(r.team)&&typeof r.need==='number'&&Number.isFinite(r.need)&&r.need>0&&typeof r.progress==='number'&&Number.isFinite(r.progress);
  if(!ok){delete sf.rail;continue;}
  const gap=typeof r!.gap==='number'&&Number.isFinite(r!.gap)&&r!.gap>0?{gap:r!.gap}:{};
  sf.rail={...gap,team:r!.team,need:r!.need,progress:Math.max(0,Math.min(r!.need as number,r!.progress as number))};}
}
