import type{Game}from'./sim';import type{BldType,Building,Unit,GameState,Tribe}from'./types';
/** Material units are conserved processing portions, not kilograms. Existing
 * crop potential is clean-grain-equivalent; its stalk/husk mass travels too. */
/** Loads in one go once the work is known (large) and once the workplace is enlarged (great). At 2 and 4 loads one person in the bread chain fed two; a miller and a baker fed a village. */
export const GRAIN_BATCH={double:6,great:16} as const;
export const CEREAL_RULES={version:1,sheavesPerPotentialGrain:2,rawBatch:8,roughBatch:6,strawPerBatch:2,chaffPerBatch:2,cleanGrainPerBatch:4,seedFraction:.08,handThreshSeconds:24,handWinnowSeconds:16,floorThreshSeconds:12,floorWinnowSeconds:8,reviewSeconds:5,foodTargetSeconds:600,maximumAutomaticWorkers:2,backloggedHarvestPriority:100,adultsPerAutomaticMealJob:3,maximumAutomaticMealJobs:200,flourBufferSeconds:60,flourBatchesPerOvenSlot:2}as const;
export type CerealLedger={version:1;harvestedSheaves:number;deliveredSheaves:number;lostCarriedSheaves:number;cleanedGrain:number;seedsAllocated:number;seedsLost:number};
export const CEREAL_STORAGE_RULES={
 grainSheaves:{coveredGraceSeconds:900,coveredLossPerSecond:.000035},
 roughGrain:{coveredGraceSeconds:1800,coveredLossPerSecond:.000015},
 exposedDryLossPerSecond:.00008,
 exposedWetLossPerSecond:.00035,
 urgentReserveSeconds:240,
 spoilageWarningLeadSeconds:120,
} as const;
export const storedCerealKinds=['grainSheaves','roughGrain'] as const;
export type StoredCerealKind=typeof storedCerealKinds[number];
/** The timestamp represents the mean age of the bulk stock. New material
 * changes that age in proportion to its actual share of the combined stock. */
export function mixStoredCerealAge(tribe:Tribe,kind:StoredCerealKind,prior:number,incoming:number,time:number,incomingSince=time){
 if(incoming<=0)return;
 const age=tribe.itemFreshness??={};
 const previousSince=prior>0?age[kind]??time:incomingSince;
 age[kind]=Math.min(time,previousSince+(incomingSince-previousSince)*(incoming/(prior+incoming)));
}
export const cerealRecipes=['threshCerealHand','winnowCerealHand','threshCerealFloor','winnowCerealFloor','threshCerealFloorDouble','winnowCerealFloorDouble','threshCerealFloorBulk','winnowCerealFloorBulk']as const;
export const isCerealRecipe=(key:string)=>cerealRecipes.includes(key as typeof cerealRecipes[number]);
export function cerealLedger(g:Game){return g.state.cerealProcessing??={version:1,harvestedSheaves:0,deliveredSheaves:0,lostCarriedSheaves:0,cleanedGrain:0,seedsAllocated:0,seedsLost:0};}
export function rawCerealField(b:Building){return b.type==='farm'&&b.cerealProcessingVersion===1&&(b.crop?.kind||b.cropType||'grain')==='grain';}
export function collectCerealSheaves(g:Game,u:Unit,potential:number,capacity:number){
 if(u.carry>0){u.order='return';return 0;}const held=Object.values(u.itemCargo||{}).reduce((n,v)=>n+(v||0),0),n=Math.max(0,Math.min(potential,(capacity-held)/CEREAL_RULES.sheavesPerPotentialGrain));
 if(n>0){u.itemCargo??={};const raw=n*CEREAL_RULES.sheavesPerPotentialGrain;u.itemCargo.grainSheaves=(u.itemCargo.grainSheaves||0)+raw;cerealLedger(g).harvestedSheaves+=raw;}
 return n;
}
export function recordCerealDelivery(g:Game,u:Unit){const n=u.itemCargo?.grainSheaves||0;if(n>0)cerealLedger(g).deliveredSheaves+=n;}
export function recordCerealCargoLoss(g:Game,u:Unit){const n=u.itemCargo?.grainSheaves||0;if(n>0)cerealLedger(g).lostCarriedSheaves+=n;}
export const cerealBatchScale=(recipe:string)=>recipe.endsWith('FloorBulk')?GRAIN_BATCH.great:recipe.endsWith('FloorDouble')?GRAIN_BATCH.double:1;
export function cerealSeedCapacityIssue(g:Game,team:number,recipe:string){return recipe.startsWith('winnowCereal')&&(g.tribe(team).seeds||0)+CEREAL_RULES.cleanGrainPerBatch*cerealBatchScale(recipe)*CEREAL_RULES.seedFraction>1e12?'Seed storage is full; keeping the same finished grain batch until space is available':null;}
export function finishCerealBatch(g:Game,team:number,recipe:string){if(!recipe.startsWith('winnowCereal'))return true;if(cerealSeedCapacityIssue(g,team,recipe))return false;const t=g.tribe(team),m=cerealLedger(g),seed=CEREAL_RULES.cleanGrainPerBatch*cerealBatchScale(recipe)*CEREAL_RULES.seedFraction;t.seeds=(t.seeds||0)+seed;m.cleanedGrain+=CEREAL_RULES.cleanGrainPerBatch*cerealBatchScale(recipe);m.seedsAllocated+=seed;return true;}
export function compactGrainWorkplace(type: BldType) {
 return type === 'threshingFloor' || type === 'grindingStone' || type === 'oven';
}
export function cerealWeatherIssue(g:Game,recipe:string){return recipe.startsWith('winnowCereal')&&['rain','storm','flood'].includes(g.state.weather)?'Wet weather: keep the same paid grain and wait for dry winnowing conditions':null;}
export function validCerealState(s:GameState){const v=s.cerealProcessing;if(v===undefined&&Array.isArray(s.production?.projects)&&s.production!.projects.some(p=>p&&isCerealRecipe(p.recipe)))return false;if(v!==undefined&&(!v||v.version!==1||!['harvestedSheaves','deliveredSheaves','lostCarriedSheaves','cleanedGrain','seedsAllocated','seedsLost'].every(k=>typeof(v as any)[k]==='number'&&Number.isFinite((v as any)[k])&&(v as any)[k]>=0&&(v as any)[k]<=1e12)))return false;return s.buildings.every(b=>b.cerealProcessingVersion===undefined||b.type==='farm'&&b.cerealProcessingVersion===1);}

/** COOK1: hearths a shared-routes Auto village may keep. One per ten people (min 2) as before, plus one per `rawPerExtraHearth` raw fish/grain in store: seed 178642132 held 2000+ raw
 * food at pop 74 on the 8-hearth cap and went hungry. MAN5's early cap (pop under 10) is untouched: the extra needs a real backlog. */
export const COOK_RULES={rawPerExtraHearth:400,maxExtraHearths:6,/** raw units waiting that let any food hand be drawn to cook once the ready reserve is under 240 s */starvingRaw:40,/** ready reserve (s) under which that happens (COOK2: was 240; the reserve fell from 196 s to 0 before it opened) */starvingReserve:400,/** raw units from which a new Auto hearth is placed beside a storehouse */nearStoreRaw:300} as const;
/** FAM6 `wide` (shared-routes Auto, FAM6_RULES.cookSlots): a hearth has one cooking slot and about 0.1 food/s of throughput (most of a batch is carrying), so at pop 51 seven hearths cooked about 0.5 food/s against 1.8 eaten while ten hands stood idle and 400+ raw fish and grain waited: one extra hearth per 100 raw waiting, at most 10 in all. */
export const autoHearthCap=(pop:number,raw:number,wide=false)=>{const base=Math.max(2,1+Math.floor(pop/10)),cap=base+Math.min(COOK_RULES.maxExtraHearths,Math.floor(raw/(wide?100:COOK_RULES.rawPerExtraHearth)));return wide?Math.min(Math.max(base,10),cap):cap;};
