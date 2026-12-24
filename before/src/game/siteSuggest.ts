// HOUSE2 (BT13-2): a manual player whose near ring is packed was told "build a hut" with nowhere to put it (findOpenSpot gave null 30/30 for 3400 s). This is the read-only answer:
// the nearest real, reachable, valid site for a building (deterministic scan, no RNG, cached per game state for a few seconds) and a plain phrase for where it is. Shared-routes worlds only; elsewhere null.
import type {Game} from './sim';
import type {BldType} from './types';
import {spacingClear,placementKeepsEntrances} from './entrances';
import {siteReachable} from './settlements/siteReach';

const cache=new WeakMap<Game['state'],Map<string,{until:number;at:{x:number;z:number}|null}>>();
const TILE=2;
/** Nearest valid, reachable site for `type` round the camp (6-80 m), or null when there is none (or this is not a shared-routes world). Cached for 15 game seconds. */
export function suggestSite(g:Game,type:BldType,team=0):{x:number;z:number}|null{
 if(g.state.worldOptions?.flowFieldVersion!==1||team!==0)return null;
 let m=cache.get(g.state);if(!m){m=new Map();cache.set(g.state,m);}
 const hit=m.get(type);if(hit&&hit.until>g.state.time&&hit.until-15<=g.state.time)return hit.at;
 const camp=g.campOf(0);let at:{x:number;z:number}|null=null,tries=0;
 outer:for(let r=6;r<=80;r+=3)for(let i=0;i<24;i++){
  const a=i/24*Math.PI*2+r*.37,sx=Math.round((camp.x+Math.cos(a)*r)/TILE)*TILE,sz=Math.round((camp.z+Math.sin(a)*r)/TILE)*TILE;
  if(type==='hearth'&&g.state.buildings.some(o=>o.type==='hearth'&&o.team===team&&o.hp>0&&Math.hypot(o.x-sx,o.z-sz)<9))continue;
  if(!g.exploredAt(sx,sz)||!spacingClear(g,type,sx,sz)||!placementKeepsEntrances(g,type,sx,sz)||!g.placementValid(type,sx,sz,team))continue;
  if(tries++>=8)break outer;
  if(siteReachable(g,{x:camp.x,z:camp.z},{x:sx,z:sz})){at={x:sx,z:sz};break outer;}
 }
 m.set(type,{until:g.state.time+15,at});return at;
}
const DIRS=['east','south-east','south','south-west','west','north-west','north','north-east'];
/** "about 34 m north-east of the camp" for a site, from the camp. */
export function siteWords(g:Game,at:{x:number;z:number}):string{
 const c=g.campOf(0),dx=at.x-c.x,dz=at.z-c.z,d=Math.round(Math.hypot(dx,dz)/2)*2;
 const k=((Math.round(Math.atan2(dz,dx)/(Math.PI/4))%8)+8)%8;
 return `about ${d} m ${DIRS[k]} of the camp`;
}
/** Sentence for a tip: where a `type` can go, or that no open ground is left. Empty outside shared-routes worlds. */
export function siteTip(g:Game,type:BldType,label:string):string{
 if(g.state.worldOptions?.flowFieldVersion!==1)return '';
 const at=suggestSite(g,type);
 return at?` Open ground for ${label}: ${siteWords(g,at)} (click there).`:` No open, reachable ground for ${label} was found within 80 m of the camp: pull down an unused hearth or storehouse, or explore further.`;
}
