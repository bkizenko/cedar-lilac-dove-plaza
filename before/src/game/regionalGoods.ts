import type {Game} from './sim';
import {resolveGate} from './extensions';
import {climateAt} from './ecology';
import {receiveFood,foodInventory} from './pantry';
import {yearSecondsOf} from './calendarPacing';
import {isDependent} from './settlement';
import {pressHouseFor,PRESS_BONUS_JARS} from './vineyards';
import {CONTAINER_RULES,liquidStock,liquidStoreCapacity,takeLiquidVessel,containerIssue} from './containers';
import {planFoodWithdrawal,commitFoodWithdrawal} from './tradeFood';
const reviewed=new WeakMap<object,number>();
/** The current world generation stores wild and cultivated fruit together in the berries lot.
 * Preserve older maps' mixed-food recipe and camp climate. No changes to saved inventories. */
export const regionalHarvests=(g:Game)=>(g.state.worldgenVersion??0)>=21;
type Place={x:number;z:number};
export type RegionalGood='oliveOil'|'wine';
export const REGIONAL_RULES={version:1,minimumAge:1,batchFoodIn:6,batchJars:2,caskWood:3,reviewSeconds:300,
 oliveOil:{label:'olive oil',tempMin:11,tempMax:30,humidityMax:.68,foodEachJar:3},
 wine:{label:'wine',tempMin:9,tempMax:26,humidityMin:.38,humidityMax:.78,foodEachJar:1.5}} as const;
/** Compare sites at the same clear late-summer date. A winter inspection or a passing
 * storm must not permanently set the crop kind. Weather still governs ripening. */
export function regionalSuitability(g:Game,team:number,kind:RegionalGood,site?:Place,harvest=false):{ok:boolean;reason:string}{
 const regional=regionalHarvests(g),home=regional&&site?site:g.campOf(team);
 const c=regional&&!harvest?climateAt(g,home.x,home.z,yearSecondsOf(g.state)*.46,'clear'):climateAt(g,home.x,home.z),r=REGIONAL_RULES[kind];
 if(c.temperature<r.tempMin)return{ok:false,reason:`Too cold here for ${r.label} (${c.temperature.toFixed(0)}°C)`};
 if(c.temperature>r.tempMax)return{ok:false,reason:`Too hot and dry for ${r.label} (${c.temperature.toFixed(0)}°C)`};
 if(c.humidity>r.humidityMax)return{ok:false,reason:`Too damp here for ${r.label}`};
 if(kind==='wine'&&c.humidity<REGIONAL_RULES.wine.humidityMin)return{ok:false,reason:'Too dry here for vines'};
 return{ok:true,reason:''};
}
/** A productive daughter plot can supply its society even when the capital is unsuitable.
 * As in the gathering code, wild and cultivated fruit share one physical food lot. */
function sourceFor(g:Game,team:number,kind:RegionalGood){
 const home=regionalSuitability(g,team,kind);
 if(!regionalHarvests(g))return home;
 const plot=g.state.buildings.find(b=>b.team===team&&b.type==='vineyard'&&b.hp>0&&g.finished(b)&&
  b.vine?.crop===(kind==='wine'?'wine':'oil')&&b.vine.ripenedYear>=0);
 if(plot)return {ok:true,reason:'Harvested here'};
 if(!home.ok)return {ok:false,reason:home.reason+'. Plant on better ground or import jars.'};
 return {ok:true,reason:'Local fruit'};
}
function jarYield(g:Game,team:number){return REGIONAL_RULES.batchJars+(pressHouseFor(g,team)?PRESS_BONUS_JARS:0);}
export function pressingOutlook(g:Game,team:number,kind:RegionalGood){
 const t=g.tribe(team);
 const source=sourceFor(g,team,kind);
 return {kind,yield:jarYield(g,team),issue:source.ok?pressingIssue(g,team,kind):source.reason,importOnly:!source.ok,
  fruit:regionalHarvests(g)?Math.floor(foodInventory(t).berries):null,
  vessel:(t.items?.amphora??0)>=1?'1 amphora':(t.items?.pottery??0)>=1?'1 pottery vessel':'3 timber'};
}
export function pressingIssue(g:Game,team:number,kind:RegionalGood):string|null{
 const t=g.tribe(team);if(!t)return 'No such society';
 {const m=resolveGate(g,team,`press:${kind}`);if(m!==undefined){if(m)return m;}else if(t.age<REGIONAL_RULES.minimumAge)return 'Pressing needs Bronze Age craft';}
 if(!g.state.buildings.some(b=>b.team===team&&(b.type==='warehouse'||b.type==='townhall'||b.type==='press')&&b.hp>0&&g.finished(b)))return 'Finish a storehouse or press house to press and store jars';
 const s=sourceFor(g,team,kind);if(!s.ok)return s.reason;
 if(regionalHarvests(g)&&foodInventory(t).berries<REGIONAL_RULES.batchFoodIn)return 'Gather 6 fresh fruit from bushes or ripe plots and bring them home.';
 if((t.food||0)<REGIONAL_RULES.batchFoodIn)return `Need ${REGIONAL_RULES.batchFoodIn} food of fruit in stores`;
 if(containerIssue(g,team))return `Need an amphora, a pottery vessel or ${REGIONAL_RULES.caskWood} timber for a cask`;
 // The amphora used to bottle a batch can no longer provide extra storage.
 const room=liquidStoreCapacity(g,team)-((t.items?.amphora??0)>=1?CONTAINER_RULES.jarsPerAmphora:0);
 return liquidStock(g,team)+jarYield(g,team)>room?'Not enough jar space after bottling. Trade jars or make another amphora.':null;
}
export function pressRegional(g:Game,team:number,kind:RegionalGood,batches=1):{accepted:boolean;reason:string}{
 if(!['oliveOil','wine'].includes(kind)||!Number.isSafeInteger(batches)||batches<1||batches>6)return{accepted:false,reason:'Choose oil or wine and 1-6 batches'};
 const t=g.tribe(team);let done=0;const jarsPerBatch=jarYield(g,team);
 for(;done<batches;done++){const issue=pressingIssue(g,team,kind);if(issue){if(!done)return{accepted:false,reason:issue};break;}
  const lots=regionalHarvests(g)?{berries:REGIONAL_RULES.batchFoodIn}:planFoodWithdrawal(g,team,REGIONAL_RULES.batchFoodIn);if(!lots||!commitFoodWithdrawal(g,team,lots))break;
  if(!takeLiquidVessel(g,team))break;const items=t.items??={};
  items[kind]=(items[kind]||0)+jarsPerBatch;}
 return done?{accepted:true,reason:`${done*jarsPerBatch} jars of ${REGIONAL_RULES[kind].label} pressed from ${done*REGIONAL_RULES.batchFoodIn} food`}:{accepted:false,reason:'Could not pay for a batch'};
}
export function consumeRegional(g:Game,team:number,kind:RegionalGood,jars:number):{accepted:boolean;reason:string}{
 const t=g.tribe(team),held=t?.items?.[kind]||0;
 if(!t||!['oliveOil','wine'].includes(kind)||!Number.isSafeInteger(jars)||jars<1||jars>12)return{accepted:false,reason:'Choose 1-12 jars'};
 if(held<jars)return{accepted:false,reason:`Only ${held} jars in stores`};
 t.items![kind]=held-jars;const food=jars*Math.min(REGIONAL_RULES[kind].foodEachJar,regionalHarvests(g)?REGIONAL_RULES.batchFoodIn/(REGIONAL_RULES.batchJars+PRESS_BONUS_JARS):Infinity);receiveFood(g,team,food,'provisions');
 const healed=shareHealing(g,team,jars);
 return{accepted:true,reason:`${jars} jars of ${REGIONAL_RULES[kind].label} shared at table, worth ${food.toFixed(1)} food${healed>0?`; ${healed.toFixed(0)} health restored to the wounded`:''}`};
}
/** A small, bounded mending effect on top of the food energy: each jar restores up to fractionPerJar of max health to wounded
 * living residents, at most maxFractionPerCall per person per call. Returns total health restored; never over-heals. */
export const REGIONAL_HEALING={fractionPerJar:.03,maxFractionPerCall:.12,maxPeoplePerJar:3} as const;
export function shareHealing(g:Game,team:number,jars:number):number{
 const wounded=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.hp<u.maxHp&&!(u as {prisoner?:unknown}).prisoner).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.id-b.id).slice(0,jars*REGIONAL_HEALING.maxPeoplePerJar);
 let total=0;for(const u of wounded){const add=Math.min(u.maxHp-u.hp,u.maxHp*Math.min(REGIONAL_HEALING.maxFractionPerCall,REGIONAL_HEALING.fractionPerJar*jars));u.hp+=add;total+=add;}return total;
}
/** Rivals press what their region grows from surplus food; the player decides by command. */
export function tickRegionalPressing(g:Game){
 const at=Math.floor(g.state.time/REGIONAL_RULES.reviewSeconds);
 if(reviewed.get(g)===at)return;reviewed.set(g,at);
 for(const t of g.state.tribes){if(t.id===0||t.id===3)continue;
  const pop=g.state.units.filter(u=>u.team===t.id&&u.hp>0&&!isDependent(g,u)).length,want=regionalHarvests(g)?regionalReserve(g,t.id)+4:Math.max(2,Math.ceil(pop/5));
  for(const kind of ['oliveOil','wine'] as const)if((t.items?.[kind]||0)<want&&(t.food||0)>REGIONAL_RULES.batchFoodIn*8)pressRegional(g,t.id,kind,1);}
}

/** Same pantry floor as in tradeNeeds. Two spare lots let the caravan leave after the table is supplied. */
export function regionalReserve(g:Game,team:number){
 return Math.ceil(g.state.units.filter(u=>u.team===team&&u.hp>0).length/6)+1;
}
