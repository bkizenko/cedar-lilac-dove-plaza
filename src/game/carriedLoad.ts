import type {WildProject} from './wildCraft';
import {planVesselCapacity} from './ships/profile';
import {METHOD_RECORD_RULES} from './methodRecordRules';
import {IRON_METALLURGY_RULES as IRON} from './ironMetallurgyRules';
import type {ProductionProject} from './production';
import {CHARCOAL_RULES} from './charcoal';
import {COPPER_METALLURGY_RULES} from './copperMetallurgy';
import {copperStudyHeld} from './materialStudy';
import {EQUIPMENT_LOAD_RULES} from './equipmentLoadRules';
export {EQUIPMENT_LOAD_RULES} from './equipmentLoadRules';
import{TEXTILE_RULES}from'./textiles';
import type{Unit}from'./types';
import{GATHER}from'./constants';
const charcoalLoads=new WeakMap<Unit,ProductionProject>();
const copperSmeltLoads=new WeakMap<Unit,ProductionProject>();
const wildLoads=new WeakMap<Unit,WildProject>();
export function bindWildCraftLoad(u:Unit,p:WildProject){wildLoads.set(u,p);}
function wildCraftLoad(u:Unit){const p=wildLoads.get(u);if(!p||u.wildWorkId!==p.id||p.actorId!==u.id||p.team!==u.team||p.packet)return 0;return(Object.values(p.held.items).reduce((n,v)=>n+(v||0),0)+Object.values(p.held.goods).reduce((n,v)=>n+(v||0),0)+Object.values(p.held.food).reduce((n,v)=>n+(v||0),0)+Object.values(p.carried.items).reduce((n,v)=>n+(v||0),0)+Object.values(p.carried.goods).reduce((n,v)=>n+(v||0),0)+Object.values(p.carried.food).reduce((n,v)=>n+(v||0),0))/CARRIED_LOAD_RULES.itemBatchUnits+p.held.wood/GATHER.wood.carry+p.held.water/CARRIED_LOAD_RULES.waterLiters;}
/** A view of the original project, never copied itemCargo or another packet. */
export function bindCopperSmeltLoad(u:Unit,p:ProductionProject){if(p.recipe==='smeltCopper')copperSmeltLoads.set(u,p);}
function copperSmeltLoad(u:Unit){const p=copperSmeltLoads.get(u);if(!p||p.recipe!=='smeltCopper'||p.actorId!==u.id||p.team!==u.team)return 0;const phase=p.phase==='paused'?p.resumePhase:p.phase;return phase==='carrying'||phase==='unloading'?(COPPER_METALLURGY_RULES.orePerBatch+COPPER_METALLURGY_RULES.charcoalPerBatch)/CARRIED_LOAD_RULES.itemBatchUnits:phase==='returning'?COPPER_METALLURGY_RULES.metalPerBatch/CARRIED_LOAD_RULES.itemBatchUnits:0;}
const ironSmeltLoads=new WeakMap<Unit,ProductionProject>();
/** Reference the existing paid batch, including manual pause/load restoration. */
export function bindIronSmeltLoad(u:Unit,p:ProductionProject){if(p.recipe==='smeltIron'||p.recipe==='consolidateIron')ironSmeltLoads.set(u,p);}
function ironSmeltLoad(u:Unit){const p=ironSmeltLoads.get(u);if(!p||p.actorId!==u.id||p.team!==u.team||!['smeltIron','consolidateIron'].includes(p.recipe))return 0;const phase=p.phase==='paused'?p.resumePhase:p.phase;const inputs=p.recipe==='smeltIron'?IRON.orePerBatch+IRON.smeltingCharcoalPerBatch:IRON.bloomPerBatch+IRON.forgingCharcoalPerBatch,output=p.recipe==='smeltIron'?IRON.bloomPerBatch:IRON.metalPerBatch;return phase==='carrying'||phase==='unloading'?inputs/CARRIED_LOAD_RULES.itemBatchUnits:phase==='returning'?output/CARRIED_LOAD_RULES.itemBatchUnits:0;}
/** Derived from the authoritative paid project; never a second inventory. */
export function bindCharcoalLoad(u:Unit,p:ProductionProject){if(p.charcoal)charcoalLoads.set(u,p);}
function charcoalLoad(u:Unit){const p=charcoalLoads.get(u);if(!p?.charcoal||p.actorId!==u.id||p.team!==u.team)return 0;const phase=p.phase==='paused'?p.resumePhase:p.phase;return phase==='carrying'||phase==='unloading'?p.charcoal.woodLogs/GATHER.wood.carry:phase==='returning'?CHARCOAL_RULES.outputUnits/CARRIED_LOAD_RULES.itemBatchUnits:0;}
/** Abstract personal-load units, not kilograms. All sources are real cargo;
 * gear capacity changes the burden fraction rather than creating inventory. */
export const CARRIED_LOAD_RULES={itemBatchUnits:40,waterLiters:24,provisionFood:24,personMaximumPenalty:.32,maximumBurdenFraction:1.5,minimumPersonPace:.52,boatPassengerUnits:1.5,boatCargoUnitsPerSeat:5,boatMaximumPenalty:.38,minimumBoatPace:.5}as const;
/** Tunable abstract item-volume units; carried equipment is not worn protection. */
export function equipmentLoadUnits(u:Unit){return (u.fullWeaponKit?EQUIPMENT_LOAD_RULES.weapons.bows+EQUIPMENT_LOAD_RULES.weapons.blades+EQUIPMENT_LOAD_RULES.weapons.spears:u.caravanArmed?(u.type==='spearman'?EQUIPMENT_LOAD_RULES.weapons.spears:u.type==='archer'?EQUIPMENT_LOAD_RULES.weapons.bows:u.type==='swordsman'?EQUIPMENT_LOAD_RULES.weapons.blades:0):0)+(u.armorCargoId===undefined?0:EQUIPMENT_LOAD_RULES.armor)+(u.farmToolCargoId===undefined?0:EQUIPMENT_LOAD_RULES.farmTool)+Object.entries(u.weaponCargo||{}).reduce((n,[kind,amount])=>n+(amount||0)*(EQUIPMENT_LOAD_RULES.weapons[kind as keyof typeof EQUIPMENT_LOAD_RULES.weapons]||0),0);}
export function carriedLoadUnits(u:Unit){
 const copper=copperStudyHeld(u),prototype=copper.copper/GATHER.copper.carry+copper.wood/GATHER.wood.carry+copper.charcoal/CARRIED_LOAD_RULES.itemBatchUnits;
 const house=u.housingCargo?.materials;const housing=house?house.wood/GATHER.wood.carry+house.stone/GATHER.stone.carry+house.plantFibre/CARRIED_LOAD_RULES.itemBatchUnits:0;
 const packCare=u.packJourneySupplies,packCareLoad=packCare?Object.values(packCare.feed).reduce((n,v)=>n+(v||0),0)/CARRIED_LOAD_RULES.provisionFood+packCare.waterLiters/CARRIED_LOAD_RULES.waterLiters:0;
 const items=Object.values(u.itemCargo||{}).reduce((sum,n)=>sum+(n||0),0),water=(u.waterWork?.liters||0)+(u.husbandryWork?.waterLiters||0);
 return packCareLoad+wildCraftLoad(u)+(u.methodRecordCargoId===undefined?0:METHOD_RECORD_RULES.loadUnits/CARRIED_LOAD_RULES.itemBatchUnits)+(u.armorRepair?(u.armorRepair.paid.cloth+u.armorRepair.paid.cordage)/CARRIED_LOAD_RULES.itemBatchUnits:0)+charcoalLoad(u)+copperSmeltLoad(u)+ironSmeltLoad(u)+prototype+equipmentLoadUnits(u)/CARRIED_LOAD_RULES.itemBatchUnits+housing+Math.max(0,u.carry)/(GATHER[u.carryType||'wood']?.carry||GATHER.wood.carry)+items/CARRIED_LOAD_RULES.itemBatchUnits+water/CARRIED_LOAD_RULES.waterLiters+(u.expedition?.food||0)/CARRIED_LOAD_RULES.provisionFood+(u.spareGarment?TEXTILE_RULES.spareLoadUnits[u.spareGarment.item]:0)+(u.garmentRepair?TEXTILE_RULES.spareLoadUnits[u.garmentRepair.garment.item]+Object.values(u.garmentRepair.paid).reduce((n,v)=>n+(v||0),0)/CARRIED_LOAD_RULES.itemBatchUnits:0);
}
export function carriedLoadFraction(u:Unit,capacityMultiplier=1){return Math.min(CARRIED_LOAD_RULES.maximumBurdenFraction,carriedLoadUnits(u)/Math.max(1,capacityMultiplier));}
export function burdenPace(fraction:number){return Math.max(CARRIED_LOAD_RULES.minimumPersonPace,1-CARRIED_LOAD_RULES.personMaximumPenalty*Math.max(0,fraction));}
/** A sectional hull (SHP2 planId) carries its passengers plus its sections' cargo; every other boat 5 units per seat as before. */
export function vesselLoad(boat:{capacity:number;planId?:string},crew:Unit[],/** loads lying in the hold (shipHold.freightLoads) */freight=0){
 const r=CARRIED_LOAD_RULES,load=freight+crew.length*r.boatPassengerUnits+crew.reduce((sum,u)=>sum+carriedLoadUnits(u),0),capacity=planVesselCapacity(boat.planId,boat.capacity,r.boatPassengerUnits)??boat.capacity*(r.boatPassengerUnits+r.boatCargoUnitsPerSeat),fraction=load/capacity;
 return{load,capacity,fraction,pace:Math.max(r.minimumBoatPace,1-r.boatMaximumPenalty*fraction)};
}
