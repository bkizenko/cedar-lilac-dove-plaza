import {breadFirst} from '../firstYears';
import type {Game} from '../sim';
import type {Unit} from '../types';
import {isDependent,reserveSeconds} from '../settlement';
import {governsItself} from '../warLead';
import {beginWeaponWork} from '../warfare';
import {supplyDrops} from '../campAnchor';
import {QUIVER_RULES,arrowsOf,bowman,fillQuiver} from './quiver';
import {hasShield,mayCarryShield,shieldOfAge,takeShield} from './shields';
import {SHIELD_BEARERS} from '../combatCounters';

/** Every people keeps its bowmen in arrows and its foot in shields: the same rule for a village on Auto and for all others. Someone told by the player makes them by the same bench and the same cost. */
export const ARMS_SUPPLY={reviewSeconds:12,/** food in hand before a hand is spared for it in peace */peaceFood:240,/** and with an enemy about */warFood:60,/** most kept in store */mostArrows:360,mostShields:12,woodFloor:14} as const;
type S={armsGoods?:1};
const reviewed=new WeakMap<Game,number>();
/** Worlds from before arrows and shields were things: everyone has what they already seemed to have. */
function handOut(g:Game){
 const s=g.state as S;if(s.armsGoods===1)return;s.armsGoods=1;
 for(const t of g.state.tribes){if(!t?.alive||t.id===3)continue;const bows=(t.bows||0)+g.state.units.filter(u=>u.team===t.id&&u.hp>0&&u.type==='archer').length,towers=g.state.buildings.filter(b=>b.team===t.id&&b.hp>0&&b.type==='watchtower').length;
  const n=bows*12+towers*QUIVER_RULES.perTower;if(n)(t.items??={}).arrows=(t.items.arrows??0)+n;}
 for(const u of g.state.units)if(u.hp>0&&SHIELD_BEARERS.has(u.type)&&!u.shield)u.shield={kind:shieldOfAge(g.tribe(u.team)?.age??1),condition:1};
}
const soldier=(u:Unit)=>u.hp>0&&!u.prisoner&&!u.boat&&(u.militia||u.type!=='worker');
export function tickArmsSupply(g:Game,spare:(g:Game,u:Unit)=>boolean){
 const now=g.state.time,due=reviewed.get(g)??-1;if(now<due&&due-now<=ARMS_SUPPLY.reviewSeconds)return;reviewed.set(g,now+ARMS_SUPPLY.reviewSeconds);handOut(g);
 for(const t of g.state.tribes){
  if(!t?.alive||t.id===3)continue;const mine=g.state.units.filter(u=>u.team===t.id&&u.hp>0),men=mine.filter(soldier),s=t.items??={};
  // Whoever stands by the stores takes what is missing.
  const drops=men.some(u=>bowman(u)&&arrowsOf(u)<QUIVER_RULES.full||mayCarryShield(u)&&!hasShield(u))?supplyDrops(g,t.id):[];
  for(const u of men){if(!drops.some(d=>Math.hypot(d.x-u.x,d.z-u.z)<14))continue;if(bowman(u))fillQuiver(g,u);else takeShield(s,u);}
  if(!governsItself(g.state,t.id))continue;
  const war=g.state.units.some(e=>e.hp>0&&e.team!==t.id&&(e.militia||e.type!=='worker')&&g.isFoe(t.id,e.team)&&men.some(u=>Math.hypot(u.x-e.x,u.z-e.z)<60)),food=reserveSeconds(g,t.id);
  if(food<(war?ARMS_SUPPLY.warFood:ARMS_SUPPLY.peaceFood)||(t.wood||0)<ARMS_SUPPLY.woodFloor||!war&&breadFirst(g,t.id))continue;
  const making=(k:string)=>mine.filter(u=>u.weaponWork?.kind===k).length;
  const bows=men.filter(bowman).length+Math.min(6,t.bows||0),towers=g.state.buildings.filter(b=>b.team===t.id&&b.hp>0&&b.type==='watchtower'&&g.finished(b)).length;
  const want=Math.min(ARMS_SUPPLY.mostArrows,bows*QUIVER_RULES.perBow+towers*QUIVER_RULES.perTower);
  const free=(u:Unit)=>!isDependent(g,u)&&spare(g,u);if(!mine.some(free))continue;
  if((s.arrows??0)+making('arrows')*QUIVER_RULES.batch<want&&making('arrows')<(war?3:1)){if(beginWeaponWork(g,'arrows',t.id,undefined,free))continue;}
  const bare=men.filter(u=>mayCarryShield(u)&&!hasShield(u)).length+Math.min(4,t.spears||0),have=(s.hideShield??0)+(s.woodShield??0)+(s.bronzeShield??0);
  if(have+making('shield')<Math.min(ARMS_SUPPLY.mostShields,bare)&&making('shield')<(war?2:1))beginWeaponWork(g,'shield',t.id,undefined,free);
 }
}
