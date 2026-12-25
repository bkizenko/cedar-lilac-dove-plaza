/** Which buildings show a work cue (chimney smoke / window or furnace glow) right now. Pure logic over the simulation: presentation only.
 *  A cue shows while a person is really working a production batch (or weapon / copper study) at a finished building whose
 *  WORK_POSES entry has cue 'smoke' or 'glow'; it is off when nobody works there. Hearth and oven are skipped here because
 *  world.ts `syncSmoke` already draws their smoke from the same state (lit hearth, baking batch), so they would smoke twice. */
import type {Game} from './sim';
import {WORK_POSES,activeWorkplace,indexWorkplaces,type WorkCue,type WorkAnim} from './workPose';
import type {GraphicsQuality} from './graphics';

export const CUE_DRAWN_ELSEWHERE:ReadonlySet<string>=new Set(['hearth','oven']);
export type CueSource={id:number;type:string;x:number;y:number;z:number;w:number;d:number;cue:'smoke'|'glow';/** a kitchen fire, not a works */home?:boolean};
/** Max simultaneous cue buildings per graphics tier. Low shows almost none. */
export const WORK_CUE_CAPS:Readonly<Record<GraphicsQuality,{sources:number;puffsPerSource:number}>>=Object.freeze({low:{sources:2,puffsPerSource:3},med:{sources:10,puffsPerSource:5},high:{sources:24,puffsPerSource:7}});

/** The cue a building type would show while worked (none for types with no cue or drawn elsewhere). */
export function cueOfType(type:string):WorkCue{if(CUE_DRAWN_ELSEWHERE.has(type))return 'none';return WORK_POSES[type]?.cue??'none';}

/** Active cue sources: one per distinct finished building with a working person. `visible` filters out unseen buildings. */
export function workCueSources(g:Game,visible:(x:number,z:number)=>boolean=()=>true,/** the drawing has real chimneys */chimneys:(id:number)=>boolean=()=>false,/** homes with a fire in: people inside and a cold or dark hour */homeFires=false):CueSource[]{
 const out:CueSource[]=[],seen=new Set<number>(),index=indexWorkplaces(g);
 for(const u of g.state.units){
  if(u.hp<=0)continue;const b=activeWorkplace(g,u,index);if(!b||seen.has(b.id))continue;seen.add(b.id);
  const cue:WorkCue=chimneys(b.id)&&!CUE_DRAWN_ELSEWHERE.has(b.type)?'smoke':cueOfType(b.type);if(cue==='none'||!g.finished(b)||!visible(b.x,b.z))continue;
  out.push({id:b.id,type:b.type,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,cue});if(cue==='smoke'&&cueOfType(b.type)==='glow')out.push({id:b.id,type:b.type,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,cue:'glow'});
 }
 // stations that run by themselves while they are fed: power, atom, water
 for(const b of g.state.buildings)if((b.service?.until??0)>g.state.time&&!seen.has(b.id)&&chimneys(b.id)&&g.finished(b)&&visible(b.x,b.z)){seen.add(b.id);out.push({id:b.id,type:b.type,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,cue:'smoke'});}
 if(homeFires){const home=new Set<number>();for(const u of g.state.units)if(u.hp>0&&u.shelterId!==undefined&&!seen.has(u.shelterId)&&chimneys(u.shelterId))home.add(u.shelterId);
  if(home.size)for(const b of g.state.buildings)if(home.has(b.id)&&g.finished(b)&&visible(b.x,b.z))out.push({id:b.id,type:b.type,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,cue:'smoke',home:true});}
 return out;
}
/** Keep at most the tier's cap, nearest to the camera first. */
export function capCueSources(list:CueSource[],q:GraphicsQuality,cx:number,cz:number):CueSource[]{
 const cap=WORK_CUE_CAPS[q].sources;if(list.length<=cap)return list;
 return list.slice().sort((a,b)=>(a.home?1:0)-(b.home?1:0)||Math.hypot(a.x-cx,a.z-cz)-Math.hypot(b.x-cx,b.z-cz)).slice(0,cap);
}

/** Work-animation clip for a building's `anim`, used only when the recipe has no clip of its own. Names with no clip return undefined (generic craft). */
const ANIM_CLIP:Partial<Record<WorkAnim,string>>={stir:'stir',weave:'weave',grind:'grind',knead:'knead',scrape:'scrape',chop:'chop',tend:'tend'};
export const clipForWorkAnim=(a:WorkAnim|undefined):string|undefined=>a?ANIM_CLIP[a]:undefined;
