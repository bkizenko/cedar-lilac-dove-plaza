/** Beasts of burden. A people that keeps a herd big enough to breed takes a beast out of it now and then to carry: goats with a light harness, donkeys, oxen and horses once there is a stable.
 *  The same order the player gives at the pen, by the same rules, for every people that runs its own work. */
import type {Game} from './sim';
import type {Unit} from './types';
import {sharedAuto} from './autoScope';
import {isDependent,reserveSeconds} from './settlement';
import {availableToPlanner} from './workCommitments';
import {assignHusbandry,penAnimals} from './husbandry';
import {isDraftSpecies} from './animalSpecies';
import {registerTickHook} from './extensions';

export const AUTO_PACK={every:45,/** beasts that stay to breed */breed:3,/** share of the grown people who lead one */share:.12,food:240,wood:24} as const;
const BEASTS=['ox','camel','donkey','horse','cattle','goat'] as const;
const clock=new WeakMap<object,number>();
export function reviewPackAnimals(g:Game,team:number):boolean{
 const t=g.tribe(team);if(!t?.alive||team===3||!sharedAuto(g,team)||t.wood<AUTO_PACK.wood)return false;
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u));
 if(adults.length<6||adults.some(u=>u.husbandryWork?.action==='pack')||adults.filter(u=>u.haulage==='pack').length>=Math.max(1,Math.floor(adults.length*AUTO_PACK.share))||reserveSeconds(g,team)<AUTO_PACK.food)return false;
 const stable=g.state.buildings.some(b=>b.team===team&&b.type==='stables'&&b.hp>0&&g.finished(b)),free=(u:Unit)=>!u.haulage&&!u.militia&&!u.selected&&!u.jobLock&&availableToPlanner(u,'husbandryWork');
 for(const pen of g.state.buildings){if(pen.team!==team||pen.type!=='pen'||pen.hp<=0||!g.finished(pen))continue;const herd=penAnimals(g,pen.id);
  for(const s of BEASTS){if(isDraftSpecies(s)&&!stable||herd.filter(a=>a.species===s).length<=AUTO_PACK.breed)continue;if(assignHusbandry(g,pen.id,'pack',s,free,undefined,team))return true;}}
 return false;
}
registerTickHook('autoPack',g=>{const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=AUTO_PACK.every)return;clock.set(g.state,g.state.time+AUTO_PACK.every);for(const t of g.state.tribes)reviewPackAnimals(g,t.id);});
