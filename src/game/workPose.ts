/** One data-driven table of how a person works at each kind of building. Presentation only: nothing here changes orders,
 *  recipes, stock or saves. `workFace.ts` reads `station` and `mode` to walk a worker to the work spot inside the footprint;
 *  the scene reads `hideBody`, `cue` and `anim` (via `workPresentation`) for the look of the work.
 *
 *  mode 'enclosed': a real room. The worker steps in through the wall, is hidden while the room's door is closed around the
 *                   work (`hideBody`) and the building shows a smoke or light cue instead.
 *  mode 'open':     an open-air station (forge hearth, oven mouth, quern, threshing floor). The worker stands inside the
 *                   footprint at the work spot, facing the work, and stays visible. */
import {AGE_TYPES,buildingLook} from './ages/table';
import type {Game} from './sim';
import type {Building,Unit} from './types';

export type WorkAnim='hammer'|'stir'|'weave'|'grind'|'knead'|'scrape'|'chop'|'sort'|'write'|'tend';
export type WorkCue='smoke'|'glow'|'none';
export type WorkPose={mode:'enclosed'|'open';
 /** 0 = at the wall, 1 = at the building centre: how far in from the wall the station lies */
 station:number;
 /** the worker faces the building centre (the work) rather than the wall they entered by */
 face:'centre'|'wall';
 hideBody:boolean;cue:WorkCue;anim:WorkAnim};

const E=(anim:WorkAnim,cue:WorkCue,station=.62,hideBody=true):WorkPose=>({mode:'enclosed',station,face:'centre',hideBody,cue,anim});
const O=(anim:WorkAnim,cue:WorkCue,station=.5):WorkPose=>({mode:'open',station,face:'centre',hideBody:false,cue,anim});

const OWN_POSES:Record<string,WorkPose>={
 townhall:E('write','smoke',.6),
 workshop:E('hammer','smoke',.6),
 smokehouse:E('tend','smoke',.6),
 tanner:E('scrape','none',.6),
 tailor:E('weave','glow',.6),
 butcher:E('chop','none',.6),
 fibreWorkshop:E('weave','glow',.6),
 potter:E('knead','glow',.6),
 kiln:E('tend','smoke',.55,false),
 forge:O('hammer','glow',.45),
 oven:O('tend','smoke',.45),
 grindingStone:O('grind','none',.35),
 threshingFloor:O('sort','none',.3),
 dryrack:O('sort','none',.4),
 hearth:O('stir','smoke',.3),
 press:O('grind','none',.4),
 pen:O('tend','none',.35),
 ironworks:O('hammer','glow',.4),
 brickworks:O('tend','smoke',.4),
 colliery:O('sort','none',.4),
 machineShop:E('hammer','glow',.6),
};
/** Later-age workplaces: the pose of the building they are drawn like, or tending in the open where that one has no bench. */
export const WORK_POSES:Readonly<Record<string,WorkPose>>=Object.freeze({...OWN_POSES,...Object.fromEntries(AGE_TYPES.map(t=>[t,OWN_POSES[buildingLook(t)]??O('sort','none',.35)]))});
export const workPoseFor=(type:string):WorkPose|undefined=>WORK_POSES[type];
/** Types whose worker stands inside the footprint (every table entry); the physical room still needs a big enough footprint. */
export const POSE_WORKPLACES:ReadonlySet<string>=new Set(Object.keys(WORK_POSES));

/** Per-presentation-pass index. Preserve the unindexed first-match behavior,
 * even if a legacy packet contains two projects for one worker. Never cache
 * across simulation frames or state swaps. */
export function indexWorkplaces(g:Game){
 const projects=new Map<number,number>(),buildings=new Map<number,Building>();
 for(const p of g.state.production?.projects??[])if(p.actorId!==null&&p.actorId!==undefined&&p.phase==='working'&&!p.blockedReason&&!projects.has(p.actorId))projects.set(p.actorId,p.workplace);
 for(const b of g.state.buildings)if(b.hp>0&&!buildings.has(b.id))buildings.set(b.id,b);
 return{projects,buildings};
}
export type WorkplaceIndex=ReturnType<typeof indexWorkplaces>;
/** The building where this person is actually in a working production batch, if any. */
export function activeWorkplace(g:Game,u:Unit,index?:WorkplaceIndex):Building|undefined{
 const workplace=index?index.projects.get(u.id):g.state.production?.projects.find(p=>p.actorId===u.id&&p.phase==='working'&&!p.blockedReason)?.workplace;
 const id=workplace??(u.weaponWork&&!u.weaponWork.paused?u.weaponWork.workplace:u.copperStudy&&!u.copperStudy.paused&&u.copperStudy.phase==='working'?u.copperStudy.workplace:undefined);
 return id===undefined?undefined:index?index.buildings.get(id):g.state.buildings.find(b=>b.id===id&&b.hp>0);
}
export type WorkPresentation={hidden:boolean;cue:WorkCue;anim:WorkAnim;building:Building};
/** What the scene should show for this person right now, or null when they are not working in a posed building. */
export function workPresentation(g:Game,u:Unit,index?:WorkplaceIndex):WorkPresentation|null{
 const b=activeWorkplace(g,u,index);if(!b)return null;const pose=workPoseFor(b.type);if(!pose)return null;
 const inside=Math.abs(u.x-b.x)<=b.w*.4&&Math.abs(u.z-b.z)<=b.d*.4;
 return{hidden:pose.mode==='enclosed'&&pose.hideBody&&inside&&g.finished(b)&&Math.min(b.w,b.d)>=3.6,cue:pose.cue,anim:pose.anim,building:b};
}
export const hiddenIndoors=(g:Game,u:Unit,index?:WorkplaceIndex)=>!!workPresentation(g,u,index)?.hidden;
