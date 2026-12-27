/** After raid upon raid some families have had enough: they take what they can carry and make a camp high up, where raiders seldom come. They remain of their people, and come down again when it has been quiet for long.
 *  The same for every people; the player's own only while the village runs itself. */
import type {Game} from './sim';
import type {Unit} from './types';
import {autoOn,whileLanding} from './autoScope';
import {isRivalTeam} from './factions';
import {raidPush} from './raidMemory';
import {availableToPlanner} from './workCommitments';
import {isDependent} from './settlement';
import {leaveOwnCamp,makeCamp} from './ownCamp';
import {registerTickHook} from './extensions';

export const HILLS={every:60,/** how unsafe home must feel */push:.5,/** and how safe again before they come home */calm:.12,/** metres from the hall */from:80,to:230,/** metres above the hall */up:5,least:9,share:.3} as const;
type Refuge=Unit&{hillFled?:1};
/** The highest dry ground within a day's walk with room for tents. */
export function hillSpot(g:Game,team:number):{x:number;z:number}|null{
 const h=g.campOf(team),y=g.height(h.x,h.z);let best:{x:number;z:number}|null=null,top=y+HILLS.up;
 for(let r=HILLS.from;r<=HILLS.to;r+=15)for(let k=0;k<28;k++){const a=k/28*6.283+r,x=h.x+Math.cos(a)*r,z=h.z+Math.sin(a)*r;if(!g.withinWorld(x,z,8))continue;const e=g.height(x,z);if(e<=top||!g.walkable(x,z)||team===0&&!g.exploredAt(x,z)||!g.placementValid('cornerstone',x,z,team)||!g.workBoard.connected(g,h.x,h.z+7,x,z))continue;top=e;best={x,z};}
 return best;
}
export function reviewHills(g:Game,team:number):'fled'|'home'|null{
 const push=raidPush(g,team),people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner) as Refuge[],up=people.filter(u=>u.hillFled&&u.camper!==undefined);
 if(up.length&&push<=HILLS.calm){for(const id of new Set(up.map(u=>u.camper!)))leaveOwnCamp(g,id);for(const u of up)delete u.hillFled;return'home';}
 if(push<HILLS.push||people.length<HILLS.least||up.length>=people.length*HILLS.share)return null;
 const go=people.filter(u=>u.type==='worker'&&!u.militia&&!u.selected&&!u.jobLock&&u.camper===undefined&&!u.carry&&!isDependent(g,u)&&availableToPlanner(u)).slice(0,3);if(go.length<2)return null;
 // Those who flee look for a place where nobody has been: that their people never walked the ground is no hindrance.
 const make=<T>(f:()=>T)=>team===0?f():whileLanding(g,f),at=make(()=>hillSpot(g,team));if(!at)return null;const r=make(()=>makeCamp(g,go.map(u=>u.id),team,at,`${team===0?'Families leave':`Families of ${g.tribe(team).name} leave`} for the hills, away from the raids`));if(!r.accepted)return null;
 for(const u of go)(u as Refuge).hillFled=1;return'fled';
}
const clock=new WeakMap<object,number>();
registerTickHook('hillRefuge',g=>{const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=HILLS.every)return;clock.set(g.state,g.state.time+HILLS.every);if(!(g.state as {raidMemory?:unknown}).raidMemory)return;for(const t of g.state.tribes)if(t.alive&&(isRivalTeam(t.id)||t.id===0&&autoOn(g,0)))reviewHills(g,t.id);});
