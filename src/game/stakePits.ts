/** Covered pits with stakes, and the ground where the dead lie. */
import type {Game} from './sim';
import type {Building,GameState,Unit} from './types';
import {buildingCost} from './construction';
import {sharedAuto} from './autoScope';
import {isRivalTeam} from './factions';
import {isDependent,reserveSeconds} from './settlement';
import {registerStateSanitizer,registerTickHook} from './extensions';
import {raidPush,wrath} from './raidMemory';

export const STAKE_PIT={/** metres from the middle at which a foot goes through */mouth:1.35,/** share of full health, and more */share:.32,hurt:14,/** seconds to climb out */held:5,/** how many it takes before it lies open */takes:2,/** seconds until it can be covered again, with no enemy this near */open:120,quiet:40,every:.2,/** a self-run people digs this many */dug:6} as const;
export const GRAVES={/** metres from which people lay their dead here */reach:140,/** those who fight in sight of them hold longer: share less fear */heart:.12,sight:80} as const;
const R=STAKE_PIT,clock=new WeakMap<object,number>(),plan=new WeakMap<object,number>(),held=new WeakMap<Unit,number>();
export const pitHolds=(g:Pick<Game,'state'>,u:Unit)=>{const t=held.get(u);return t!==undefined&&t>g.state.time&&t<=g.state.time+R.held;};
export const pitOpen=(g:Pick<Game,'state'>,b:Building)=>(b.pit?.n??0)>=R.takes;
export function tickStakePits(g:Game){
 const s=g.state,due=clock.get(s)??0;if(s.time<due&&due-s.time<=R.every)return;clock.set(s,s.time+R.every);
 let any=false;for(const b of s.buildings){if(b.type!=='stakePit'||b.hp<=0||!g.finished(b))continue;any=true;
  if(pitOpen(g,b)){if(s.time-b.pit!.at>R.open&&!s.units.some(u=>u.hp>0&&g.isFoe(b.team,u.team)&&Math.hypot(u.x-b.x,u.z-b.z)<R.quiet))delete b.pit;continue;}
  for(const u of s.units){if(Math.abs(u.x-b.x)>R.mouth||Math.abs(u.z-b.z)>R.mouth||u.hp<=0||u.prisoner||u.boat||u.wallStand||!g.isFoe(b.team,u.team)||pitHolds(g,u))continue;
   held.set(u,s.time+R.held);b.pit={n:(b.pit?.n??0)+1,at:s.time};g.applyCombatDamage(b.team,u,u.maxHp*R.share+R.hurt);g.addBurst(b.x,b.y+.4,b.z,'#7a6547',10);g.onSfx('fell',{x:b.x,z:b.z});if(pitOpen(g,b))break;}
 }
 void any;const next=plan.get(s)??0;if(s.time<next&&next-s.time<=30)return;plan.set(s,s.time+30);for(const t of s.tribes)if(t.alive)digPits(g,t.id);
}
/** A people that runs itself and has been struck at home puts pits where the attackers came from. */
function digPits(g:Game,team:number){
 if(!sharedAuto(g,team)||!isRivalTeam(team)&&!g.state.fullAutonomy||reserveSeconds(g,team)<300)return;const m=(g.state as GameState&{raidMemory?:Record<string,{by:number}[]>}).raidMemory?.[team];
 if(!m?.some(x=>wrath(g,team,x.by)>.3))return;let adults=0,pits=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&!isDependent(g,u))adults++;for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&b.type==='stakePit'){pits++;if(!g.finished(b))return;}
 if(adults<8||pits>=Math.min(R.dug,1+Math.floor(raidPush(g,team)*6+adults/12))||!g.canAfford(team,buildingCost('stakePit',g,team)))return;
 const home=g.campOf(team),foe=g.state.units.find(u=>u.hp>0&&g.isFoe(team,u.team)&&Math.hypot(u.x-home.x,u.z-home.z)<200),a=foe?Math.atan2(foe.z-home.z,foe.x-home.x):(g.state.seed%628)/100+pits*1.7;
 for(let k=0;k<9;k++){const q=a+(k%2?1:-1)*Math.ceil(k/2)*.22,x=home.x+Math.cos(q)*(30+pits%3*4),z=home.z+Math.sin(q)*(30+pits%3*4);if(g.placementValid('stakePit',x,z,team)&&g.placeBuilding('stakePit',x,z,team))return;}
}
/** Somebody of this people has died. */
const rested=new WeakSet<Unit>();
export function layToRest(g:Game,u:Unit){if(rested.has(u))return;rested.add(u);let best:Building|undefined,low:number=GRAVES.reach;for(const b of g.state.buildings)if(b.type==='graves'&&b.team===(u.originTeam??u.team)&&b.hp>0&&g.finished(b)){const d=Math.hypot(b.x-u.x,b.z-u.z);if(d<low){low=d;best=b;}}if(best)best.buried=Math.min(100000,(best.buried??0)+1);}
/** People fighting in sight of their dead. */
export function amongTheirDead(g:Game,u:Unit){return g.state.buildings.some(b=>b.type==='graves'&&b.team===u.team&&b.hp>0&&(b.buried??0)>0&&Math.hypot(b.x-u.x,b.z-u.z)<GRAVES.sight);}
registerTickHook('stakePits',g=>tickStakePits(g));
registerStateSanitizer('stakePits',(s:object)=>{for(const b of ((s as {buildings?:Building[]}).buildings??[])){if(b.pit!==undefined&&(!b.pit||!Number.isFinite(b.pit.n)||!Number.isFinite(b.pit.at)))delete b.pit;if(b.buried!==undefined&&(!Number.isSafeInteger(b.buried)||b.buried<0))delete b.buried;}});
