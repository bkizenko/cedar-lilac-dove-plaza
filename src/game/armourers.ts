/** Armour for a whole army, not only for the watch: every people that leads itself, and the player's on Auto work, has it made while it is worth its metal and the bread is safe, best fighters first.
 *  Each piece is real work from real goods (armorRules.ts) and is fetched from the store by whoever is to wear it (armorRequests.ts). */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {ARMOR_MAKES,ARMOR_RECIPES,isArmorRecipe,type ArmorRecipe} from './armorRules';
import {ARMOUR_WORTH,armourWorth} from './armourWorth';
import {armourRole} from './armorIssue';
import {wornArmor} from './armor';
import {beginProduction,productionIssue,PRODUCTION_RECIPES} from './production';
import {availableToPlanner} from './workCommitments';
import {isDependent,reserveSeconds} from './settlement';
import {matchesWorkplace} from './workplaceTypes';
import {warUnderWay} from './warLead';
import {releaseGuardDuty} from './guardDuty';
export const ARMOURERS={every:10,/** seconds of food in store */food:240,/** one piece in hand for so many who lack one */perJob:5,most:4,/** this much better, or it is not worth the change */gain:.04,/** metal that stays for tools and weapons in peace */keep:6,/** metres from the shop */reach:60} as const;
const R=ARMOURERS,at=new WeakMap<Game['state'],number>();
const ORDER={knight:0,blade:1,spear:2,horse:3,chariot:4,gun:5,crew:6,light:7,bow:8} as const;
const worn=(g:Game,u:Unit)=>{const w=wornArmor(g,u);return w?Math.max(0,armourWorth(g,u,w.kind))*w.condition:0;};
/** The recipes that would serve him, best first. */
export function armourFor(g:Game,u:Unit):ArmorRecipe[]{const age=g.tribe(u.team).age,has=worn(g,u);return ARMOR_RECIPES.filter(r=>ARMOR_MAKES[r].age<=age).map(r=>[r,armourWorth(g,u,ARMOR_MAKES[r].kind)] as const).filter(([,w])=>w>=ARMOUR_WORTH.least&&w>has+R.gain).sort((a,b)=>b[1]-a[1]).map(([r])=>r);}
function stockOf(g:Game,team:number,k:string){const t=g.tribe(team);return k==='ironMetal'?t.iron:k==='copperMetal'?t.copper:(t.items as Record<string,number>|undefined)?.[k]??0;}
const METAL=new Set(['ironMetal','bronze','steel']);
/** A piece lies ready for him and he has been told to fetch it. */
export const awaitsArmour=(g:Game,u:Unit)=>!!u.armorRequested&&!!g.state.armor?.assets.some(a=>a.team===u.team&&a.condition>.2&&(a.holder.kind==='cache'||a.holder.kind==='ground'&&Math.hypot(a.holder.x-u.x,a.holder.z-u.z)<90)&&armourWorth(g,u,a.kind)*a.condition>worn(g,u)+R.gain);
export function tickArmourers(g:Game){
 const s=g.state,now=s.time,was=at.get(s);if(g.fieldOnly||was!==undefined&&now>=was&&now-was<R.every)return;at.set(s,now);
 for(const t of s.tribes){
  if(!t?.alive||t.id===3||t.id===0&&(!s.autoWorkEnabled||s.advisors?.military==='off'))continue;const team=t.id;
  const men=s.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='worker'&&u.type!=='leader'&&u.type!=='tank'&&!u.boat);if(!men.length)continue;
  // first what lies in the store
  const free=(s.armor?.assets??[]).filter(a=>a.team===team&&a.condition>.2&&(a.holder.kind==='cache'||a.holder.kind==='ground'&&Math.hypot(a.holder.x-(g.campOf(team)?.x??1e9),a.holder.z-(g.campOf(team)?.z??1e9))<90));let lying=free.length;
  for(const u of men){if(!lying)break;if(u.armorRequested||u.drill!=null||team===0&&u.stationOnArrival&&!u.standingGuard)continue;if(free.some(a=>armourWorth(g,u,a.kind)*a.condition>worn(g,u)+R.gain&&armourWorth(g,u,a.kind)>=ARMOUR_WORTH.least)){u.armorRequested=true;lying--;
   // one of the watch leaves his round for it, and is given a round again after
   if(u.standingGuard&&!u.target&&!u.emergency){releaseGuardDuty(g,u.id);u.stationOnArrival=undefined;u.order='hold';}}}
  // then what has to be made
  const war=!!warUnderWay(s,team);if(reserveSeconds(g,team)<R.food*(war?.6:1))continue;
  const lack=men.map(u=>({u,r:armourFor(g,u)})).filter(x=>x.r.length).sort((a,b)=>ORDER[armourRole(a.u)]-ORDER[armourRole(b.u)]||(b.u.combatXP??0)-(a.u.combatXP??0)||a.u.id-b.u.id);
  const busy=(s.production?.projects??[]).filter(p=>p.team===team&&isArmorRecipe(p.recipe)&&!['complete','lost'].includes(p.phase)).length,missing=lack.length-busy-free.length;if(missing<=0||busy>=Math.min(R.most,Math.ceil(lack.length/R.perJob)))continue;
  const shops=s.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b));let begun=false;
  for(const {r} of lack.slice(0,3)){for(const recipe of r){const spec=PRODUCTION_RECIPES[recipe];
    if(Object.entries(spec.inputs).some(([k,n])=>stockOf(g,team,k)<(n??0)+(METAL.has(k)&&!war?R.keep:0)))continue;
    let taken=false;for(const b of shops.filter((b:Building)=>matchesWorkplace(b.type,spec.workplace))){
     const no=productionIssue(g,recipe,b.id,undefined,false,undefined,true);if(no){taken||=/slots contain paid work/.test(no);continue;}
     const hand=s.units.filter(u=>u.team===team&&u.type==='worker'&&!u.militia&&u.hp>u.maxHp*.5&&!isDependent(g,u)&&!u.standingGuard&&!u.selected&&!u.jobLock&&!u.foodRole&&u.carry===0&&!u.emergency&&['idle','gather'].includes(u.order)&&availableToPlanner(u)&&Math.hypot(u.x-b.x,u.z-b.z)<R.reach).sort((a,c)=>Number(a.job==='food')-Number(c.job==='food')||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)).slice(0,4).find(u=>!productionIssue(g,recipe,b.id,u.id));
     if(hand&&beginProduction(g,recipe,b.id,hand.id)){begun=true;break;}
    }
    // the smith has another piece on the anvil: this man waits for his turn rather than for something worse
    if(begun||taken)break;}
   if(begun)break;}
 }
}
