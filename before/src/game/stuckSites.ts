import type {Game} from './sim';
import type {Building,BldType} from './types';
import {BUILDINGS} from './constants';
import {buildingCost} from './construction';
import {releaseConstructionWorker} from './constructionOwnership';
import {siteReachable} from './settlements/siteReach';
import {reserveSeconds} from './settlement';

/** FAM2 / BT14-8: far Auto sites stuck at build 0 (a quarry 66-72 m out for 1500+ s, a farm 34 m out for 860 s). Shared-routes Auto worlds only.
 * An unfinished Auto-placed working site of these types with no progress, whose walking route from the nearest hearth is far longer than the straight line
 * (or that has stood untouched this long while food is healthy), is cancelled and its materials returned; its spot is remembered so the planner picks another
 * outcrop or spot, and a stone search party goes looking when no other outcrop is known. Runtime-only: nothing is saved. */
export const STUCK_SITE_RULES={checkSeconds:30,minAgeSeconds:240,maxAgeSeconds:1500,healthyReserveSeconds:240,avoidMetres:22,types:['quarry','lumber','hut','house','warehouse'] as BldType[]} as const;
export const autoSiteRules=(g:Game)=>g.state.worldOptions?.flowFieldVersion===1&&g.state.autoWorkEnabled===true;
const seen=new WeakMap<Game['state'],Map<number,number>>();
const abandoned=new WeakMap<Game['state'],{x:number;z:number;type:BldType}[]>();
let nextCheck=new WeakMap<Game['state'],number>();
export const abandonedSites=(g:Game,type?:BldType)=>(abandoned.get(g.state)??[]).filter(a=>!type||a.type===type);
export const nearAbandonedSite=(g:Game,type:BldType,x:number,z:number)=>abandonedSites(g,type).some(a=>Math.hypot(a.x-x,a.z-z)<STUCK_SITE_RULES.avoidMetres);
export function noteAbandonedSite(g:Game,b:Building){let l=abandoned.get(g.state);if(!l){l=[];abandoned.set(g.state,l);}l.push({x:b.x,z:b.z,type:b.type});if(l.length>24)l.shift();}
/** Cancel an unprogressed site: its paid materials come back, anyone assigned to it goes back to the work board. */
export function giveUpSite(g:Game,b:Building):boolean{
 if(b.hp<=0||g.finished(b)||b.build>0.001)return false;
 if(!b.plannedCost){const c=buildingCost(b.type,g,b.team) as Record<string,number>;const t=g.tribe(b.team) as unknown as Record<string,number>;for(const k of ['food','wood','stone','copper','iron'])t[k]=(t[k]||0)+(c[k]||0);}
 for(const u of g.state.units){
  if(u.team!==b.team)continue;
  if(u.node===b||u.buildOrder===b.id){releaseConstructionWorker(g,u);if(u.buildOrder===b.id)u.buildOrder=undefined;u.node=null;u.order=u.carry>0?'return':'idle';u.workCheckAt=0;}
 }
 b.hp=0;g.state.walkDirty=true;g.workBoard.reset();return true;
}
export function reviewStuckSites(g:Game):boolean{
 if(!autoSiteRules(g))return false;
 const now=g.state.time,due=nextCheck.get(g.state);if(due!==undefined&&due>now&&due<=now+STUCK_SITE_RULES.checkSeconds)return false;nextCheck.set(g.state,now+STUCK_SITE_RULES.checkSeconds);
 let m=seen.get(g.state);if(!m){m=new Map();seen.set(g.state,m);}
 let done=false,homes:Building[]|null=null;
 for(const b of g.state.buildings){
  if(b.team!==0||b.hp<=0||!STUCK_SITE_RULES.types.includes(b.type)||g.finished(b)||b.build>0.001||b.renovation||b.sitePreparation&&b.sitePreparation.cancelledAt===undefined&&b.sitePreparation.completedAt===undefined){m.delete(b.id);continue;}
  const first=m.get(b.id);if(first===undefined||first>now){m.set(b.id,now);continue;}
  const age=now-first;if(age<STUCK_SITE_RULES.minAgeSeconds)continue;
  homes??=g.state.buildings.filter(o=>o.team===0&&o.hp>0&&(o.type==='townhall'||o.type==='hearth')&&g.finished(o));
  let from:{x:number;z:number}|null=null,hd=Infinity;for(const o of homes){const d=Math.hypot(o.x-b.x,o.z-b.z);if(d<hd){hd=d;from=o;}}
  from??=g.campOf(0);if(!from)continue;
  const unreachable=!siteReachable(g,from,b),stale=age>=STUCK_SITE_RULES.maxAgeSeconds&&!b.plannedCost&&reserveSeconds(g,0)>=STUCK_SITE_RULES.healthyReserveSeconds;
  if(!unreachable&&!stale)continue;
  if(!giveUpSite(g,b))continue;
  noteAbandonedSite(g,b);m.delete(b.id);done=true;
  g.banner(`A ${BUILDINGS[b.type]?.name?.toLowerCase()||'building'} site could not be reached or started in time and its materials were returned`,6);
 }
 return done;
}
