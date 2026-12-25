import type {GameState,Building} from './types';
import {isRivalTeam} from './factions';
/** One Auto for every people. The player's acts while the player leaves it on; every other people always runs its own.
 *  What differs between peoples is their land, ruler, knowledge and difficulty, never which of these rules they have. */
export const autoOn=(g:{state:GameState},team:number)=>team===0?g.state.autoWorkEnabled===true:isRivalTeam(team)&&!!g.state.tribes[team]?.alive;
/** The same, in the worlds whose paths and village rules Auto was written for (every new game). */
export const sharedAuto=(g:{state:GameState},team:number)=>g.state.worldOptions?.flowFieldVersion===1&&autoOn(g,team);
/** Auto speaks up only in the player's own village. */
export const tellPlayer=(g:{banner:(text:string,seconds:number)=>void},team:number,text:string,seconds:number)=>{if(team===0)g.banner(text,seconds);};
/** A review clock for each people: true once every `seconds`, and never again before. */
export function perPeople(){const all=new WeakMap<object,Map<number,number>>();return{due:(s:GameState,team:number,seconds:number)=>{let m=all.get(s);if(!m)all.set(s,m=new Map());if((m.get(team)??-Infinity)>s.time)return false;m.set(team,s.time+seconds);return true;},waiting:(s:GameState,team:number)=>(all.get(s)?.get(team)??-Infinity)>s.time,set:(s:GameState,team:number,at:number)=>{let m=all.get(s);if(!m)all.set(s,m=new Map());m.set(team,at);}};}
/** Owned satellite sites are handled by their own village work planner.
 * Keep capital and unassigned/legacy sites in the imperial construction lane. */
export function capitalWorksites(s:GameState,team:number):Building[]{
 const own=s.buildings.filter(b=>b.team===team&&b.hp>0),st=s.settlements;if(team!==0||!st)return own;
 const ids=new Set([st.capital,...st.halls.filter(r=>!r.intent).map(r=>r.hall)]);
 const halls=own.filter(b=>b.type==='townhall'&&ids.has(b.id));
 if(!halls.some(b=>b.id===st.capital))return own;
 return own.filter(b=>{
  let nearest:Building|undefined,dist=Infinity;
  for(const h of halls){const d=(h.x-b.x)**2+(h.z-b.z)**2;if(d<dist||d===dist&&h.id<(nearest?.id??Infinity)){dist=d;nearest=h;}}
  // Local planner's scope radius is bounded. A remote non-hall structure
  // outside every town's scope still belongs to the imperial lane.
  return !nearest||nearest.id===st.capital||dist>90**2;
 });
}
/** Wall sections go up a few at a time over a long while: they never count as the one building job that must finish before the next home or store is begun. */
export const wallSite=(b:Pick<Building,'type'>)=>b.type==='palisade'||b.type==='stonewall'||b.type==='gate';
/** Auto work maintains a shared-routes village. Full autonomy separately authorizes construction.
 *  Every auto planner that lays a new building for team 0 asks here first; rivals, civs and default/hash worlds are unchanged. Tests of the old growth planner set startsNewBuildings=true. */
export const autoScope={startsNewBuildings:false};
export function autoMayStartBuilding(g:{state:import('./types').GameState},team:number){
 if(team!==0)return true;
 const s=g.state;
 if(!s.fullAutonomy)return autoScope.startsNewBuildings||s.worldOptions?.flowFieldVersion!==1;
 if(!s.autoWorkEnabled||s.placing||s.founding)return false;
 // Every six grown people can keep one building going besides the last. A field takes only seed and is cleared by those who will sow it, so it holds up nobody's roof:
 // with two thousand meals in store and ten beds for thirteen, one uncleared field used to keep every hut waiting for half a year.
 let open=0,grown=0;for(const b of capitalWorksites(s,team))if(b.type!=='farm'&&!wallSite(b)&&!b.planPaused&&!b.sitePreparation?.paused&&(b.build<1||b.plannedCost||b.expansion||b.renovation))open++;
 if(!open)return true;for(const u of s.units)if(u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!(u.maturesAt!==undefined&&u.maturesAt>s.time))grown++;
 return open<Math.floor(grown/6);
}

/** Steady state never means starving: below this many seconds of ready food, Auto work may still lay the food chain (cooking hearth, field) it needs. */
export const STEADY_STATE_FOOD_FLOOR=300;

/** Land, clearing and foundations cost every people the same: the player, and the others wherever the shared Auto runs. */
export const buildsAlike=(g:{state:GameState},team:number)=>team===0||sharedAuto(g,team)&&!landing.has(g.state);
/** A people that has just come ashore brings its first homes with it: they are set down before anybody of theirs has walked the ground. */
const landing=new WeakSet<object>();
export function whileLanding<T>(g:{state:GameState},put:()=>T):T{landing.add(g.state);try{return put();}finally{landing.delete(g.state);}}
