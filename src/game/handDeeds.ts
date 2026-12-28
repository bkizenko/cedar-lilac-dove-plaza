import type {Game} from './sim';
import type {Building,Critter,Unit} from './types';
import {orderWaterChain,chainWater} from './forces/fireStrategy';
import {isBurning} from './forces/fire';
import {beginProduction,productionIssue,PRODUCTION_RECIPES,type ProductionRecipe} from './production';
import {matchesWorkplace} from './workplaceTypes';
import {beginWeaponWork,WEAPONS,type WeaponKind} from './warfare';
import {assignHusbandry,beginHerdTaming} from './husbandry';
import {canPenWild} from './animalSpecies';
import {beginWaterCollection} from './survivalNeeds';
import {buildingRepairIssue,queueBuildingRepair} from './buildingMaintenance';
import {nearestFreshWater} from './waterWorks';
import {campIssue,makeCamp} from './ownCamp';

/** The rest of a villager's day, done by the player's own person: put out a fire, make what the place makes, mend a wall, see to the herd, bring in a wild one, draw water.
 *  Each is the ordinary order given to this one person: the same goods, time and skill. */
export type HandWork='fire'|'douse'|'make'|'mend'|'tend'|'tame'|'water'|'camp';
export type HandOffer={deed:HandWork;word:string;begin:()=>boolean;/** still at it */busy:()=>boolean};
const MADE:readonly WeaponKind[]=['spear','arrows','bow','shield','blade'];
const emptyHands=(u:Unit)=>!u.carry&&!Object.values(u.itemCargo??{}).some(n=>(n??0)>0);
const recipeName=(k:ProductionRecipe)=>PRODUCTION_RECIPES[k].name;
const at=<K extends keyof Unit>(u:Unit,k:K)=>()=>{const w=u[k] as {paused?:boolean}|undefined;return !!w&&!w.paused;};

/** What this person could make here now: what the village has asked for first. */
export function makes(g:Game,u:Unit,b:Building):{word:string;begin:()=>boolean;busy:()=>boolean}|null{
 const t=g.tribe(0),arm=(k:WeaponKind)=>{const w=WEAPONS[k];return (k==='blade'?b.type==='forge':['townhall','barracks','workshop','hearth'].includes(b.type))&&t.age>=w.age&&t.wood>=w.wood&&t.stone>=w.stone&&t.copper>=w.copper;};
 const weapon=(k:WeaponKind)=>({word:'Make '+WEAPONS[k].name.toLowerCase(),begin:()=>beginWeaponWork(g,k,0,b.id,o=>o===u),busy:at(u,'weaponWork')});
 const recipe=(k:ProductionRecipe)=>{const n=recipeName(k);return{word:n[0].toUpperCase()+n.slice(1),begin:()=>beginProduction(g,k,b.id,u.id),busy:()=>u.productionProjectId!==undefined&&g.state.production?.projects.find(p=>p.id===u.productionProjectId)?.phase!=='paused'};};
 for(const o of g.state.equipmentOrders??[])if(o.site===b.id&&(MADE as readonly string[]).includes(o.kind)&&arm(o.kind as WeaponKind))return weapon(o.kind as WeaponKind);
 for(const o of g.state.batchOrders??[])if(o.site===b.id&&!productionIssue(g,o.recipe,b.id,u.id))return recipe(o.recipe);
 for(const k of Object.keys(PRODUCTION_RECIPES) as ProductionRecipe[])if(matchesWorkplace(b.type,PRODUCTION_RECIPES[k].workplace)&&!productionIssue(g,k,b.id,u.id))return recipe(k);
 for(const k of MADE)if(arm(k))return weapon(k);
 return null;
}
const kept=new WeakMap<Building,{at:number;u:number;v:ReturnType<typeof makes>}>();
/** Looking at one of our own houses, close by. */
export function houseWork(g:Game,u:Unit,b:Building):HandOffer|null{
 if(b.team!==0||b.hp<=0)return null;
 if(isBurning(g,b.id)){if(!emptyHands(u)||!chainWater(g,b))return null;return{deed:'douse',word:'Put out the fire',begin:()=>orderWaterChain(g,0,b.id,[u.id]).ok&&!!g.state.fires?.chains?.some(c=>c.crew.includes(u.id)),busy:()=>!!g.state.fires?.chains?.some(c=>c.crew.includes(u.id))};}
 if(!g.finished(b)||!emptyHands(u))return null;
 if(b.type==='pen')return g.state.livestock?.some(a=>a.pen===b.id&&a.hp>0)?{deed:'tend',word:'See to the herd',begin:()=>assignHusbandry(g,b.id,'care',undefined,o=>o===u),busy:at(u,'husbandryWork')}:null;
 if(b.hp<b.maxHp*.97&&!buildingRepairIssue(g,b.id))return{deed:'mend',word:'Mend it',begin:()=>queueBuildingRepair(g,b.id,u.id).accepted,busy:()=>b.repair?.actorId===u.id&&b.repair.phase!=='paused'};
 if((b.type==='well'||b.type==='cistern')&&g.tribe(0).survival)return waterWork(g,u);
 let k=kept.get(b);if(!k||k.u!==u.id||g.state.time-k.at>1||g.state.time<k.at)kept.set(b,k={at:g.state.time,u:u.id,v:makes(g,u,b)});
 return k.v&&{deed:'make',...k.v};
}
export function waterWork(g:Game,u:Unit):HandOffer{return{deed:'water',word:'Fetch water',begin:()=>{const was=u.selected;u.selected=true;try{return beginWaterCollection(g,0,false,o=>o===u).accepted;}finally{u.selected=was;}},busy:at(u,'waterWork')};}
/** Fresh water at one's feet. */
export function bankWork(g:Game,u:Unit,x:number,z:number):HandOffer|null{return g.tribe(0).survival&&emptyHands(u)&&!!nearestFreshWater(g,x,z,2.5)?waterWork(g,u):null;}
/** A living wild beast that can be led home, if there is a pen with room. */
export function beastWork(g:Game,u:Unit,a:Critter):HandOffer|null{
 if(a.hp<=0||!canPenWild(g,a.species)||!emptyHands(u))return null;
 const pen=g.state.buildings.filter(b=>b.team===0&&b.type==='pen'&&b.hp>0&&g.finished(b)).sort((p,q)=>Math.hypot(p.x-u.x,p.z-u.z)-Math.hypot(q.x-u.x,q.z-u.z))[0];if(!pen)return null;
 return{deed:'tame',word:'Lead the '+a.species+' home',begin:()=>beginHerdTaming(g,pen.id,u.id,a.species as Parameters<typeof beginHerdTaming>[3],false,a.id)&&!!u.tamingWork,busy:at(u,'tamingWork')};
}
const far=new WeakMap<Unit,{at:number;ok:boolean}>();
/** Bare ground well away from home, looked down at: a place to live. */
export function campWork(g:Game,u:Unit):HandOffer|null{
 if(!emptyHands(u))return null;let k=far.get(u);if(!k||g.state.time-k.at>1||g.state.time<k.at)far.set(u,k={at:g.state.time,ok:campIssue(g,[u.id])===null});
 return k.ok?{deed:'camp',word:'Make camp here',begin:()=>makeCamp(g,[u.id]).accepted,busy:()=>u.order==='build'||u.buildOrder!==undefined||u.sitePreparationId!==undefined}:null;
}
