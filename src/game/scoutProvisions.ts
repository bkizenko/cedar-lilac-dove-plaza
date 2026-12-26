import type {Game} from './sim';
import type {Unit} from './types';
import {FOOD_PER_PERSON_SECOND,foodDemand} from './settlement';
import {predisposition} from './people';
import {receiveFood} from './pantry';
import {supplyDrops,supplyApproach,supplyReached,atSupplyDrop,type SupplyDrop} from './campAnchor';
import {recordCoastalReview} from './coastalStrategy';
import {SALT_USE,takeKeepingFood} from './ladder/saltUses';
export const SCOUT_PROVISION_RULES={budgetSeconds:600,homeMealSeconds:450,homeWaterSeconds:180,returnReserveSeconds:90,minimumReturnSeconds:120,waterLitersPerSecond:.008,departureHealthFraction:.6,departureMaximumThirstSeconds:60} as const;
/** How much of the food a village must hold back before one of its own goes to look at far country, as a share. Of ten people one is missed; of forty hardly. */
export const scoutHomeShare=(g:Game,team:number)=>Math.min(1,Math.max(.35,12/Math.max(1,g.popNow(team))));
export type ScoutProvisions={version:1;food:number;water:number;foodUsed:number;waterUsed:number;started:number};
export const scoutIndependentNeeds=(u:Unit)=>!!u.scoutProvisions;
const rate=(u:Unit)=>FOOD_PER_PERSON_SECOND*predisposition(u).appetite;
export function loadScoutProvisions(g:Game,u:Unit,budget?:{budgetSeconds:number;homeMealSeconds:number;homeWaterSeconds:number}){
 if(budget&&(![budget.budgetSeconds,budget.homeMealSeconds,budget.homeWaterSeconds].every(n=>Number.isFinite(n)&&n>0&&n<=600)))return false;
 if(u.scoutProvisions)return true;
 if(!atSupplyDrop(g,u,u.team))return false;
 const rules={...SCOUT_PROVISION_RULES,...budget},t=g.tribe(u.team),food=rate(u)*rules.budgetSeconds,water=g.state.survivalVersion===1?rules.waterLitersPerSecond*rules.budgetSeconds:0;
 const others=g.state.units.filter(p=>p.team===u.team&&p.hp>0&&p.id!==u.id&&!p.expedition&&!p.visit&&!scoutIndependentNeeds(p)).length;
 if(t.food-food<foodDemand(g,u.team)*rules.homeMealSeconds*(budget?1:scoutHomeShare(g,u.team))||g.state.survivalVersion===1&&(t.survival?.waterLiters||0)-water<others*rules.waterLitersPerSecond*rules.homeWaterSeconds){recordCoastalReview(g,u.team,'scout-loading','Collect actual scouting provisions while retaining home meals and water');return false;}
 // salted, dried or smoked food is light: a pack of it lasts a quarter longer, so the scout ranges farther
 const kept=food*SALT_USE.pack<=100&&takeKeepingFood(g,u.team,food*SALT_USE.pack);if(!kept)g.spend(u.team,{food});if(t.survival)t.survival.waterLiters-=water;
 u.scoutProvisions={version:1,food:kept?food*SALT_USE.pack:food,water,foodUsed:0,waterUsed:0,started:g.state.time};recordCoastalReview(g,u.team,'scout-pack-loaded');return true;
}
type ScoutHome={drop:SupplyDrop;spot:{x:number;z:number}};
const returnHomes=new WeakMap<Unit,{state:Game['state'];until:number;revision:number;home?:ScoutHome}>();
/** Find an actual reachable cache, not the ancestral capital. Cache this
 * frontage briefly so a returning scout does not resurvey all stores at FPS. */
export function scoutHomeApproach(g:Game,u:Unit):ScoutHome|undefined{
 const revision=g.navigationRevision(),cached=returnHomes.get(u);
 if(cached?.state===g.state&&cached.revision===revision&&cached.until>g.state.time&&(!cached.home||cached.home.drop.kind==='camp'||cached.home.drop.hp>0&&cached.home.drop.team===u.team))return cached.home;
 const drops=supplyDrops(g,u.team).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z));
 let home:ScoutHome|undefined;
 for(const drop of drops){const spot=supplyApproach(g,u,drop);if(spot){home={drop,spot};break;}}
 returnHomes.set(u,{state:g.state,until:g.state.time+2,revision,home});return home;
}
export function scoutPackedSeconds(g:Game,u:Unit){
 const p=u.scoutProvisions;if(!p)return SCOUT_PROVISION_RULES.budgetSeconds;
 return Math.min(p.food/rate(u),g.state.survivalVersion===1?p.water/SCOUT_PROVISION_RULES.waterLitersPerSecond:Infinity);
}
export function scoutTravelSeconds(u:Unit,distance:number){return distance/Math.max(1,u.speed*.6);}
export function scoutReturnBudgetLow(g:Game,u:Unit){
 if(!u.scoutProvisions)return false;
 const home=scoutHomeApproach(g,u);
 const seconds=home?Math.max(SCOUT_PROVISION_RULES.minimumReturnSeconds,scoutTravelSeconds(u,Math.hypot(u.x-home.spot.x,u.z-home.spot.z))+SCOUT_PROVISION_RULES.returnReserveSeconds):Infinity;
 return scoutPackedSeconds(g,u)<=seconds||u.hp<u.maxHp*.6;
}
/** A retained pack survives interruption. It is refunded only at an actual own
 * supply approach, or transferred/lost with the actual captured/dead body. */
export function tickScoutProvisions(g:Game,dt:number){for(const u of g.state.units){const p=u.scoutProvisions;if(!p)continue;const stock=g.tribe(u.team).survival;
 // A dead sea-exploration crewmate's pack is reconciled aboard by its voyage.
 if(u.seaExplorationId!==undefined&&u.hp<=0)continue;
 if(u.hp<=0||u.prisoner){if(u.prisoner){const food=Math.min(p.food,Math.max(0,12-u.prisoner.food)),water=Math.min(p.water,Math.max(0,4-u.prisoner.waterLiters));u.prisoner.food+=food;u.prisoner.waterLiters+=water;p.food-=food;p.water-=water;}if(stock)stock.waterLostLiters+=p.water;u.scoutProvisions=undefined;continue;}
 const need=rate(u)*dt,waterNeed=g.state.survivalVersion===1?SCOUT_PROVISION_RULES.waterLitersPerSecond*dt:0,packed=Math.min(p.food,need),water=Math.min(p.water,waterNeed);p.food-=packed;p.water-=water;p.foodUsed+=packed;p.waterUsed+=water;
 // A land scout can eat berries it actually gathered, but never invent
 // forage or treat unprocessed grain/stone as food. Cargo consumed on the
 // road cannot subsequently be credited at the cache or yield seed samples.
 const foraged=u.scout&&u.carryType==='food'&&u.carryFood==='berries'?Math.min(u.carry,Math.max(0,need-packed)):0;
 if(foraged>0){u.carry-=foraged;if(u.carry<1e-8){u.carry=0;u.carryType=null;u.carryFood=undefined;}}
 const food=packed+foraged;if(u.campTrip){u.campTrip.foodUsed=p.foodUsed;u.campTrip.waterUsed=p.waterUsed;}if(stock)stock.waterConsumedLiters+=water;
 const hunger=u.hunger||0,thirst=u.thirstSeconds||0;u.hunger=Math.max(0,hunger+(food+1e-8<need?dt:-dt*3));u.thirstSeconds=Math.max(0,thirst+(water+1e-8<waterNeed?dt:-dt*3));u.hp=Math.max(0,u.hp-Math.max(0,Math.max(0,u.hunger-60)-Math.max(0,hunger-60))*u.maxHp*predisposition(u).appetite/160-Math.max(0,Math.max(0,u.thirstSeconds-180)-Math.max(0,thirst-180))*u.maxHp/1800);
 if(u.scout&&!u.scout.returning||u.campTrip||u.seaExplorationId!==undefined)continue;
 returnScoutPackAtCache(g,u);
}}
export function validScoutProvisions(p:unknown,time:number){if(!p||typeof p!=='object')return false;const row=p as ScoutProvisions;return row.version===1&&['food','water','foodUsed','waterUsed','started'].every(k=>typeof row[k as keyof ScoutProvisions]==='number'&&Number.isFinite(row[k as keyof ScoutProvisions])&&row[k as keyof ScoutProvisions]>=0)&&row.food+row.foodUsed<=100&&row.water+row.waterUsed<=20&&row.started<=time;}

/** Refund only a living carrier physically at an actually owned supply entrance. */
export function returnScoutPackAtCache(g:Game,u:Unit){const p=u.scoutProvisions;if(!p)return true;if(u.hp<=0||u.prisoner||!atSupplyDrop(g,u,u.team))return false;receiveFood(g,u.team,p.food);const stock=g.tribe(u.team).survival;if(stock)stock.waterLiters+=p.water;delete u.scoutProvisions;recordCoastalReview(g,u.team,'scout-pack-returned');return true;}
