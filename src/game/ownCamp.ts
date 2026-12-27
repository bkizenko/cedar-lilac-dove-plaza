/** A camp of one's own. The people picked walk no further than where they stand: they put up a tent for the stores, a fire and shelters, and live off the land round it.
 *  It is the smallest outpost there is: poles and hides instead of a tower, no hall behind it. Six people who stay may make it a town, like any other outpost. */
import type {Game} from './sim';
import type {BldType,Building,GameState,Unit} from './types';
import {BUILDINGS} from './constants';
import {isDependent} from './settlement';
import {queueConstruction} from './constructionQueue';
import {hasTaskCommitment} from './workCommitments';
import {lifeEvent} from './communities';
import {registerStateSanitizer,registerTickHook} from './extensions';
import {roomIssue} from './settlements/outpost';

export const OWN_CAMP={/** logs for the poles of the first tent */wood:10,/** how far from the camp its people work */reach:60,/** metres from the nearest hall or outpost */gap:64,people:24,every:5} as const;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export const campHome=(g:Game,u:Unit):Building|undefined=>u.camper===undefined?undefined:g.state.buildings.find(b=>b.id===u.camper&&b.hp>0&&b.team===u.team&&b.type==='cornerstone');
const goes=(g:Game,u:Unit,team=0)=>u.team===team&&u.hp>0&&u.type!=='leader'&&!u.prisoner&&!u.boat&&!isDependent(g,u);
/** Those who would stay, and the middle of where they stand. */
export function campers(g:Game,ids:readonly number[],team=0):{people:Unit[];x:number;z:number}|null{
 const want=new Set(ids),people=g.state.units.filter(u=>want.has(u.id)&&goes(g,u,team)).slice(0,OWN_CAMP.people);if(!people.length)return null;
 const x=people.reduce((s,u)=>s+u.x,0)/people.length,z=people.reduce((s,u)=>s+u.z,0)/people.length,mid=people.reduce((a,b)=>dist(a,{x,z})<=dist(b,{x,z})?a:b);return{people,x:mid.x,z:mid.z};
}
/** Why no camp can stand here; null when it can. */
export function campIssue(g:Game,ids:readonly number[],team=0,at?:{x:number;z:number}):string|null{
 const c=campers(g,ids,team);if(!c)return'Pick grown people';if(!c.people.some(u=>u.type==='worker'))return'Take a villager along';
 if(!g.state.buildings.some(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)))return'Raise the first hall at home';
 const near=roomIssue(g,team,'cornerstone',at??c,OWN_CAMP.gap);if(near)return near;
 if(g.tribe(team).wood<OWN_CAMP.wood)return`Needs ${OWN_CAMP.wood} wood`;
 return null;
}
export function makeCamp(g:Game,ids:readonly number[],team=0,/** where, when not at their feet */at?:{x:number;z:number},/** said when they settle */word?:string):{accepted:boolean;reason:string;id?:number}{
 const no=(reason:string)=>({accepted:false,reason}),issue=campIssue(g,ids,team,at);if(issue)return no(issue);
 const who=campers(g,ids,team)!,c={...who,...(at??{})},hands=c.people.filter(u=>u.type==='worker'),t=g.tribe(team),lead=hands[0];
 const spot=g.findDryFoundation('cornerstone',c.x,c.z,16,(x,z)=>g.placementValid('cornerstone',x,z,team)&&g.workBoard.connected(g,lead.x,lead.z,x,z));if(!spot)return no('No level dry ground here');
 const put=(type:BldType,x:number,z:number,credit=0):Building|null=>{const seen=new Set(g.state.buildings.map(b=>b.id));t.wood+=credit;const ok=g.placeBuilding(type,x,z,team,undefined,undefined,false,0,undefined,true),b=g.state.buildings.find(b=>!seen.has(b.id));if(!ok||!b||b.plannedCost){t.wood-=credit;if(b)g.state.buildings=g.state.buildings.filter(o=>o!==b);return null;}return b;};
 const camp=put('cornerstone',spot.x,spot.z,BUILDINGS.cornerstone.wood-OWN_CAMP.wood);if(!camp)return no(g.state.banner||'No camp can stand here');
 camp.ownCamp=1;camp.maxHp=120;camp.hp=Math.min(camp.hp,40);const sites=[camp];
 for(const u of c.people){if(!hasTaskCommitment(u)||u.type!=='worker')g.interruptMission(u);u.camper=camp.id;u.jobLock=false;u.job=null;if(u.type!=='worker'){u.order='hold';u.node=null;u.target=null;}}
 // the fire, then shelters for all, as far as the stores allow
 const round=(type:BldType,k:number)=>{for(let i=0;i<10;i++){const a=(k+i*.37)*2.1,r=7+i*.8,p={x:spot.x+Math.cos(a)*r,z:spot.z+Math.sin(a)*r};if(!g.placementValid(type,p.x,p.z,team)||!g.canAfford(team,{wood:BUILDINGS[type].wood,stone:BUILDINGS[type].stone}))continue;const b=put(type,p.x,p.z);if(b){if(type==='hut'&&b.fabric){b.fabric.built.camp=true;b.fabric.built.era=0;}sites.push(b);}return;}};
 round('hearth',0);for(let k=1,n=Math.min(4,Math.ceil(c.people.length/Math.max(1,BUILDINGS.hut.pop)));k<=n;k++)round('hut',k);
 if(team===0)for(const b of sites)queueConstruction(g,b,hands);
 else hands.forEach((u,i)=>{const b=sites[i%sites.length];u.order='build';u.node=b;u.tx=b.x;u.tz=b.z;});
 lifeEvent(g,team,word??`${c.people.length===1?(lead.name??'Someone')+' makes':c.people.length+' people make'} a camp of their own`,spot.x,spot.z);
 return{accepted:true,reason:'Making camp',id:camp.id};
}
/** Call them home: the tents may stay. */
export function leaveOwnCamp(g:Game,id:number){let n=0;for(const u of g.state.units)if(u.camper===id){delete u.camper;n++;if(u.hp>0&&u.team===0){const h=g.state.buildings.find(b=>b.id===u.homeHall&&b.hp>0)??g.campOf(0);g.interruptMission(u);u.order='move';u.node=null;u.target=null;u.tx=h.x+3;u.tz=h.z+5;u.workReason='Going home';}}return n;}
const clock=new WeakMap<object,number>();
/** Who has a camp comes back to it when there is nothing to do; a camp that is gone sends them home. */
registerTickHook('ownCamp',g=>{
 const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=OWN_CAMP.every)return;clock.set(g.state,g.state.time+OWN_CAMP.every);
 for(const u of g.state.units){if(u.camper===undefined)continue;const c=campHome(g,u);
  if(!c||u.prisoner){const b=g.state.buildings.find(b=>b.id===u.camper&&b.hp>0&&b.type==='townhall');if(b)u.homeHall=b.id;delete u.camper;continue;}
  if(u.type==='worker'&&!u.jobLock&&!u.selected&&!u.carry&&!hasTaskCommitment(u)&&!u.emergency&&['idle','hold'].includes(u.order)&&dist(u,c)>OWN_CAMP.reach*.5){u.order='move';u.node=null;u.target=null;u.tx=c.x+3;u.tz=c.z+3;u.workReason='Going back to camp';}}
});
registerStateSanitizer('ownCamp',(s:object)=>{const g=s as GameState;for(const u of g.units??[])if(u.camper!==undefined&&(!Number.isSafeInteger(u.camper)||u.camper<1))delete u.camper;for(const b of g.buildings??[])if(b.ownCamp!==undefined&&(b.ownCamp!==1||b.type!=='cornerstone'))delete b.ownCamp;});
