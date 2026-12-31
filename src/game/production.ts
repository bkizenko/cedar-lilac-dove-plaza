import {onceAStep} from './practiceBuilderRegistry';
import {matchesWorkplace} from './workplaceTypes';
import {tierSlots} from './buildingTraits';
import {saltHides} from './ladder/saltUses';
import {settleAtWorkface} from './workFace';
import {METHOD_RECORD_RULES} from './methodRecordRules';
import {methodRecordResumeActor,methodRecordWorkIssue,startMethodRecordWork,materializeMethodRecord,methodRecordDeliveryIssue,finishMethodRecordWork,type MethodRecordWork} from './methodRecords';
import {IRON_METALLURGY_RULES as IRON} from './ironMetallurgyRules';
import {ironOreEnabled} from './ironMetallurgy';
import {LATE_AGE_RULES as LATE,lateRecipeIssue,bookPracticeBonus} from './lateAgeRules';
import {COPPER_METALLURGY_RULES,copperOreEnabled} from './copperMetallurgy';
import{commandIssued,commandOwnerBefore}from'./commandExecution';
import {acceptsMealResidues,productionFuelAvailable,productionFuelLabel} from './mealFuel';
import {burnResidueFuel} from './residueFuel';
import {recordPenBeddingCargoReturn} from './penBedding';
import {packedItemStorageUnits,packedItemLiters,packedFoodLiters,itemPackedLiters,seedReserveLiters,INVENTORY_VOLUME_RULES} from './inventoryVolume';
import {townDestination,townFoodGood,automaticTownDestination,validAutomaticTownDelivery,AUTOMATIC_TOWN_FOOD,type AutomaticTownDelivery} from './townExchange';
import {winterDelivery,receiveWinterDelivery,isWarmExport} from './settlements/winterSupply';
import {emitProductionDelivery} from './productionDelivery';
import {bindCharcoalLoad} from './carriedLoad';
import {CHARCOAL_RULES,newCharcoalBatch,advanceCharcoalBatch,charcoalBatchReady,validCharcoalBatch,type CharcoalBatch} from './charcoal';
import {validGarment} from './garmentRepair';
import {millIssue,millWorkRate} from './millPower';
import {gridIssue,gridWorkRate} from './ladder/power';
import {hideReserveIssue} from './clothingGuide';
import {garmentWetWarmthFactor} from './textiles';
import {BREWING_RULES,newBrewBatch,advanceBrewBatch,validBrewBatch,type BrewBatch} from './brewing';
import {dropTradeCargoItems,forgetUnloadedCargoMark,PARCEL_ITEMS} from './stolenCargo';
import {CURD_RULES,newCurdBatch,advanceCurdDrain,spoilCurdFoods,validCurdBatch,type CurdBatch} from './curds';
import {climateAt} from './ecology';
import {DAIRY_RULES,newDairyBatch,advanceDairy,validDairyBatch,validDairyRecovery,type DairyBatch} from './dairy';
import {SHEEP_RULES} from './sheep';
import {ARMOR_RULES} from './armorRules';
import {ARMOR_MAKES,armorSeconds,isArmorRecipe} from './armorRules';
import {armorStoredUnits,armorDeliveryIssue,deliverProducedArmor} from './armor';
import{inheritedCacheCapacity}from'./communityCaches';
import{validHandoverProvenance}from'./communityHandoverValidation';
import{carryingCapacity}from'./haulage';
import{reviewAutomaticFoodProcessing,councilNeedsMeals}from'./cerealProcessing';
import{foodGuardHolds}from'./foodGuard';
import{availableInput,takeBatchInputs,noteRecipe,bufferOutput,tickBuildingStores}from'./buildingStores';
import{GRAIN_BATCH,CEREAL_RULES,CEREAL_STORAGE_RULES,storedCerealKinds,compactGrainWorkplace,mixStoredCerealAge,cerealBatchScale,cerealLedger,cerealSeedCapacityIssue,cerealWeatherIssue,isCerealRecipe,finishCerealBatch,recordCerealDelivery,recordCerealCargoLoss}from'./cerealRules';
import{TEXTILE_RULES,GARMENT_KINDS,textileRecipeIssue,type GarmentKind}from'./textiles';
import{basketOrigin,recordBasketDelivery,recordFibreDelivery}from'./fibre';
import{wonderEffect}from'./wonderEffects';
import{recipeSkillStep,recipeSkill}from'./skillRuntime';
import{productionPracticeRate,productionPracticeUsefulOutput,recordProductionPractice,recordProductionPracticeWork}from'./productionPractice';
import{claimProductionOwnership,releaseProductionOwnership,productionOwnershipReason,productionActorAvailable,cachedProductionUnits,paidInputStorageUnits}from'./productionOwnership';
import{releaseTreeWorker}from'./workAllocation';
import{potteryOrigin,validPotteryOrigin,advanceClayDrying,type PotteryOrigin}from'./pottery';
import {PRESERVATION_RULES,emptyDryingExposure,advanceDrying,dryingConditions,validDryingExposure,type DryingExposure} from './foodPreservation';
import {BUILDINGS} from './constants';
import {WORK_TOOL_RECIPES,isWorkToolRecipe,type WorkToolRecipeId} from './workTools';
import {MASONRY_RULES,isMasonryRecipe,masonryAgeIssue} from './masonry';
import {BRONZE_RULES,isBronzeRecipe,bronzeAgeIssue} from './bronze';
import {isLadderRecipe,ladderAgeIssue} from './ladder/ladderA';
import {age6Issue} from './ladder/age6';
import {ladderBSiteIssue} from './ladder/ladderB';
import {expandedGrainWorkplace,plotArea} from './plots';
import {storeArea as storeFloorArea} from './storeRoom';
import {ageBuildingDef} from './ages/table';
import {isAgeRecipe} from './ages/recipes';
import type {Game} from './sim';
import type {Unit,Building,GameState,BldType,FoodKind} from './types';
import {isDependent,reserveSeconds} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {supplyDrops,supplyApproach,supplyReached,atSupplyDrop,reachedSupplyDrop} from './campAnchor';
import {recordCargoDelivery} from './simulationEvents';
import {craftingEffort} from './crafting';
import {receiveFood,cooksFirst,foodInventory,takeFoodLot,FOOD_KINDS,FOOD_NOURISHMENT,FOOD_NAMES} from './pantry';
import {recordLocalFood} from './settlements/economy';
import {recordSettlementBatch,settlementCraftRate} from './settlementSkills';
import {notifyProductionPractice,recipeIssueOf} from './extensions';
import {defineRecipe,EXTENSION_ITEM_KINDS,EXTENSION_ITEM_NAMES,EXTENSION_RECIPES} from './contentExtensions';
export const ITEM_KINDS=['plantFibre','cordage','basket','clay','greenware','dryWare','pottery','potsherds','flour','rawMeat','rawHide','bone','cleanHide','driedSkin','tannin','leather','skinClothes','leatherClothes','hideCoat','yarn','cloth','lightClothes','grainSheaves','roughGrain','straw','chaff','paddedArmor','rawWool','cleanWool','woolYarn','woolCloth','felt','woolCoat','greenMalt','charcoal','copperOre','copperMetal','ironOre','ironBloom','ironMetal','ironBlade','coins','oliveOil','wine','tinOre','tin','bronze','bronzeBlade','lime','dressedStone','steel','paper','amphora','storageJar','steelBlade','book','gunpowder','stoneAxe','copperAxe','bronzeAxe','ironAxe','antlerPick','stonePick','copperPick','bronzePick','ironPick','fishingSpear','boneHook','copperHook','bronzeHook','fishingNet',...EXTENSION_ITEM_KINDS] as const;
export type ItemKind=typeof ITEM_KINDS[number];
export type ItemStock=Partial<Record<ItemKind,number>>;
export const ITEM_NAMES:Record<ItemKind,string>={plantFibre:'plant fibre',cordage:'cordage',basket:'woven baskets',clay:'clay',greenware:'wet clay pots',dryWare:'dry clay pots',pottery:'fired pots',potsherds:'potsherds',flour:'flour',rawMeat:'raw meat',rawHide:'raw hides',bone:'bones',cleanHide:'cleaned hides',driedSkin:'dried skins',tannin:'bark tannin',leather:'leather',skinClothes:'skin clothing',leatherClothes:'leather clothing',hideCoat:'lined hide coat',yarn:'spun bast yarn',cloth:'woven bast cloth',lightClothes:'light plant-fibre clothing',grainSheaves:'unthreshed cereal sheaves',roughGrain:'grain with chaff',straw:'straw',chaff:'chaff',paddedArmor:'padded torso armor',rawWool:'raw fleece',cleanWool:'cleaned wool',woolYarn:'wool yarn',woolCloth:'woven wool',felt:'wool felt',woolCoat:'wool coat',greenMalt:'fresh sprouted malt',charcoal:'charcoal',copperOre:'copper ore',copperMetal:'usable copper',ironOre:'iron ore',ironBloom:'unconsolidated iron bloom',ironMetal:'usable iron',ironBlade:'iron swords',coins:'minted coins',oliveOil:'jars of olive oil',wine:'jars of wine',tinOre:'tin ore (cassiterite)',tin:'tin ingots',bronze:'bronze ingots',bronzeBlade:'bronze-edged blades',lime:'quicklime',dressedStone:'dressed stone blocks',steel:'steel',paper:'paper',amphora:'amphorae (liquid containers)',storageJar:'grain storage jars',steelBlade:'steel-edged blades',book:'bound books',gunpowder:'gunpowder',stoneAxe:'stone axes',copperAxe:'copper axes',bronzeAxe:'bronze axes',ironAxe:'iron axes',antlerPick:'antler picks',stonePick:'stone pickaxes',copperPick:'copper pickaxes',bronzePick:'bronze pickaxes',ironPick:'iron pickaxes',fishingSpear:'fishing spears',boneHook:'bone fish hooks',copperHook:'copper fish hooks',bronzeHook:'bronze fish hooks',fishingNet:'fishing nets',...EXTENSION_ITEM_NAMES};
export const PRODUCTION_RULES={version:1,baseItemCapacity:100,warehouseCapacity:400,rawMeatSpoilPerSecond:.0008,rawMeatHuntStopUnits:36,rawMeatStockCapUnits:60,strawStockCap:80,chaffStockCap:60,byproductPerWarehouse:120,flourLifetimeSeconds:3600,rawHideLifetimeSeconds:900,cleanHideLifetimeSeconds:1800,skinWarmthCelsius:3,leatherWarmthCelsius:4,garmentLifeSeconds:7200,carryCapacity:12,autoUnloadRadiusMeters:80,maximumProjects:200,retainedFinishedProjects:100} as const;
export type ProductionRecipeSpec={name:string;workplace:BldType;inputs:ItemStock;/** Usable copper paid from the stores at the start of a batch (alloying). */copper:number;/** Usable stone paid from the stores at the start of a batch (masonry). */stone:number;grain:number;wood:number;water:number;workSeconds:number;outputs:ItemStock;food:number;foodKind:FoodKind;foodOutputs:Partial<Record<FoodKind,number>>;foodInputs:Partial<Record<FoodKind,number>>;preservation:null|'air'|'clay'|'smoke'|'dairy'|'curds'|'brewing'|'charcoal';exposureSeconds:number};
const recipe=defineRecipe; // moved to contentExtensions.ts unchanged so extension recipes share the same defaults
export const PRODUCTION_RECIPES={
 ...Object.fromEntries(Object.entries(WORK_TOOL_RECIPES).map(([k,r])=>[k,recipe(r)])) as Record<WorkToolRecipeId,ProductionRecipeSpec>,
 authorCordageRecord:recipe({name:'Fire an incised method record',workplace:'kiln',inputs:{clay:METHOD_RECORD_RULES.clay},wood:METHOD_RECORD_RULES.wood,water:0,workSeconds:METHOD_RECORD_RULES.authorSeconds,outputs:{},food:0}),
 studyCordageRecord:recipe({name:'Study a physical method record',workplace:'hearth',inputs:{},wood:METHOD_RECORD_RULES.studyWood,water:0,workSeconds:METHOD_RECORD_RULES.studySeconds,outputs:{},food:0}),
 smeltIron:recipe({name:'Reduce iron ore to a solid bloom',workplace:'forge',inputs:{ironOre:IRON.orePerBatch,charcoal:IRON.smeltingCharcoalPerBatch},wood:0,water:0,food:0,workSeconds:IRON.smeltWorkSeconds,outputs:{ironBloom:IRON.bloomPerBatch}}),
 consolidateIron:recipe({name:'Heat and consolidate iron bloom',workplace:'forge',inputs:{ironBloom:IRON.bloomPerBatch,charcoal:IRON.forgingCharcoalPerBatch},wood:0,water:0,food:0,workSeconds:IRON.forgeWorkSeconds,outputs:{ironMetal:IRON.metalPerBatch}}),
 forgeIronSwords:recipe({name:'Forge iron swords',workplace:'forge',inputs:{ironMetal:6,charcoal:1},wood:2,water:0,food:0,workSeconds:90,outputs:{ironBlade:2}}),
 carburizeSteel:recipe({name:'Carburize iron bloom into steel',workplace:'forge',inputs:{ironBloom:LATE.steelBloomPerBatch,charcoal:LATE.steelCharcoalPerBatch},wood:0,water:0,food:0,workSeconds:LATE.steelWorkSeconds,outputs:{steel:LATE.steelPerBatch}}),
 forgeSteelBlades:recipe({name:'Forge steel-edged blades',workplace:'forge',inputs:{steel:LATE.steelBladeSteel,charcoal:LATE.steelBladeCharcoal},wood:0,water:0,food:0,workSeconds:LATE.steelBladeSeconds,outputs:{steelBlade:LATE.steelBladeCount}}),
 bindBook:recipe({name:'Copy and bind a book',workplace:'fibreWorkshop',inputs:{paper:LATE.bookPaper},wood:LATE.bookWood,water:0,food:0,workSeconds:LATE.bookSeconds,outputs:{book:1}}),
 grindGunpowder:recipe({name:'Grind and corn gunpowder',workplace:'kiln',inputs:{charcoal:LATE.powderCharcoal,straw:LATE.powderStraw,bone:LATE.powderBone},wood:0,water:0,food:0,workSeconds:LATE.powderSeconds,outputs:{gunpowder:LATE.powderPerBatch}}),
 pressPaper:recipe({name:'Pulp rags and press paper',workplace:'fibreWorkshop',inputs:{cloth:LATE.paperClothPerBatch},wood:0,water:LATE.paperWaterLiters,food:0,workSeconds:LATE.paperWorkSeconds,outputs:{paper:LATE.paperPerBatch}}),
 smeltCopper:recipe({name:'Smelt copper ore',workplace:'kiln',inputs:{copperOre:COPPER_METALLURGY_RULES.orePerBatch,charcoal:COPPER_METALLURGY_RULES.charcoalPerBatch},wood:0,water:0,workSeconds:COPPER_METALLURGY_RULES.workSeconds,outputs:{copperMetal:COPPER_METALLURGY_RULES.metalPerBatch},food:0}),
 smeltTin:recipe({name:'Smelt tin ore into ingots',workplace:'kiln',inputs:{tinOre:BRONZE_RULES.smeltOre,charcoal:BRONZE_RULES.smeltCharcoal},wood:0,water:0,workSeconds:BRONZE_RULES.smeltSeconds,outputs:{tin:BRONZE_RULES.smeltTin},food:0}),
 castBronze:recipe({name:'Alloy copper and tin into bronze',workplace:'forge',inputs:{tin:BRONZE_RULES.alloyTin,charcoal:BRONZE_RULES.alloyCharcoal},copper:BRONZE_RULES.alloyCopper,wood:0,water:0,workSeconds:BRONZE_RULES.alloySeconds,outputs:{bronze:BRONZE_RULES.alloyBronze},food:0}),
 castBronzeBlades:recipe({name:'Cast bronze-edged blades',workplace:'forge',inputs:{bronze:BRONZE_RULES.bladeBronze,charcoal:BRONZE_RULES.bladeCharcoal},wood:0,water:0,workSeconds:BRONZE_RULES.bladeSeconds,outputs:{bronzeBlade:BRONZE_RULES.bladeCount},food:0}),
 burnLime:recipe({name:'Burn limestone into quicklime',workplace:'kiln',inputs:{},stone:MASONRY_RULES.limeStone,wood:MASONRY_RULES.limeWood,water:0,workSeconds:MASONRY_RULES.limeSeconds,outputs:{lime:MASONRY_RULES.limeOut},food:0}),
 dressStone:recipe({name:'Cut and dress building stone',workplace:'quarry',inputs:{},stone:MASONRY_RULES.dressStone,wood:0,water:0,workSeconds:MASONRY_RULES.dressSeconds,outputs:{dressedStone:MASONRY_RULES.dressOut},food:0}),
 makeCharcoal:recipe({name:'Make charcoal in a covered clamp',workplace:'hearth',inputs:{},wood:CHARCOAL_RULES.woodLogs,water:0,workSeconds:CHARCOAL_RULES.preparationSeconds,outputs:{charcoal:CHARCOAL_RULES.outputUnits},food:0,preservation:'charcoal',exposureSeconds:CHARCOAL_RULES.carbonizeSeconds+CHARCOAL_RULES.coolingSeconds}),
 sproutGrain:recipe({name:'Sprout clean grain for malt',workplace:'hearth',inputs:{pottery:1},grain:BREWING_RULES.stages.malt.grain,wood:0,water:BREWING_RULES.stages.malt.water,workSeconds:BREWING_RULES.stages.malt.preparationSeconds,outputs:{greenMalt:BREWING_RULES.stages.malt.outputMalt},food:0,preservation:'brewing',exposureSeconds:BREWING_RULES.stages.malt.exposureSeconds}),
 brewSmallBeer:recipe({name:'Brew small beer',workplace:'hearth',inputs:{pottery:1,greenMalt:BREWING_RULES.stages.smallBeer.greenMalt},wood:BREWING_RULES.stages.smallBeer.wood,water:BREWING_RULES.stages.smallBeer.water,workSeconds:BREWING_RULES.stages.smallBeer.preparationSeconds,outputs:{},food:BREWING_RULES.stages.smallBeer.food,foodKind:'smallBeer',preservation:'brewing',exposureSeconds:BREWING_RULES.stages.smallBeer.exposureSeconds}),
 brewBeer:recipe({name:'Brew malt beer',workplace:'hearth',inputs:{pottery:1,greenMalt:BREWING_RULES.stages.beer.greenMalt},wood:BREWING_RULES.stages.beer.wood,water:BREWING_RULES.stages.beer.water,workSeconds:BREWING_RULES.stages.beer.preparationSeconds,outputs:{},food:BREWING_RULES.stages.beer.food,foodKind:'beer',preservation:'brewing',exposureSeconds:BREWING_RULES.stages.beer.exposureSeconds}),
 strainCulturedCurd:recipe({name:'Set and strain cultured curd',workplace:'hearth',inputs:{pottery:2,cloth:1},foodInputs:{fermentedMilk:3},wood:0,water:CURD_RULES.waterLiters,workSeconds:CURD_RULES.preparationSeconds,outputs:{},food:0,foodOutputs:{freshCurd:1,whey:1},preservation:'curds',exposureSeconds:CURD_RULES.drainSeconds}),
 fermentMilk:recipe({name:'Ferment milk in a vessel',workplace:'hearth',inputs:{pottery:1},foodInputs:{milk:DAIRY_RULES.milkPerBatch},wood:1,water:1,workSeconds:DAIRY_RULES.preparationSeconds,outputs:{},food:DAIRY_RULES.foodPerBatch,foodKind:'fermentedMilk',preservation:'dairy',exposureSeconds:DAIRY_RULES.fermentSeconds}),
 sewPaddedArmor:recipe({name:ARMOR_MAKES.sewPaddedArmor.name,workplace:'tailor',inputs:ARMOR_MAKES.sewPaddedArmor.inputs,wood:0,water:0,workSeconds:armorSeconds('sewPaddedArmor'),outputs:{paddedArmor:1},food:0}),
 sewHideArmor:recipe({name:ARMOR_MAKES.sewHideArmor.name,workplace:'tailor',inputs:ARMOR_MAKES.sewHideArmor.inputs,wood:0,water:0,workSeconds:armorSeconds('sewHideArmor'),outputs:{paddedArmor:1},food:0}),
 lashScales:recipe({name:ARMOR_MAKES.lashScales.name,workplace:'forge',inputs:ARMOR_MAKES.lashScales.inputs,wood:0,water:0,workSeconds:armorSeconds('lashScales'),outputs:{paddedArmor:1},food:0}),
 linkMail:recipe({name:ARMOR_MAKES.linkMail.name,workplace:'forge',inputs:ARMOR_MAKES.linkMail.inputs,wood:0,water:0,workSeconds:armorSeconds('linkMail'),outputs:{paddedArmor:1},food:0}),
 sewVest:recipe({name:ARMOR_MAKES.sewVest.name,workplace:'tailor',inputs:ARMOR_MAKES.sewVest.inputs,wood:0,water:0,workSeconds:armorSeconds('sewVest'),outputs:{paddedArmor:1},food:0}),
 stampHelmet:recipe({name:ARMOR_MAKES.stampHelmet.name,workplace:'forge',inputs:ARMOR_MAKES.stampHelmet.inputs,wood:0,water:0,workSeconds:armorSeconds('stampHelmet'),outputs:{paddedArmor:1},food:0}),
 castShell:recipe({name:ARMOR_MAKES.castShell.name,workplace:'forge',inputs:ARMOR_MAKES.castShell.inputs,wood:0,water:0,workSeconds:armorSeconds('castShell'),outputs:{paddedArmor:1},food:0}),
 forgePlate:recipe({name:ARMOR_MAKES.forgePlate.name,workplace:'forge',inputs:ARMOR_MAKES.forgePlate.inputs,wood:0,water:0,workSeconds:armorSeconds('forgePlate'),outputs:{paddedArmor:1},food:0}),
 threshCerealHand:recipe({name:'Hand-thresh cereal sheaves',workplace:'hearth',inputs:{grainSheaves:CEREAL_RULES.rawBatch},wood:0,water:0,workSeconds:CEREAL_RULES.handThreshSeconds,outputs:{roughGrain:CEREAL_RULES.roughBatch,straw:CEREAL_RULES.strawPerBatch},food:0}),
 winnowCerealHand:recipe({name:'Hand-winnow threshed grain',workplace:'hearth',inputs:{roughGrain:CEREAL_RULES.roughBatch},wood:0,water:0,workSeconds:CEREAL_RULES.handWinnowSeconds,outputs:{chaff:CEREAL_RULES.chaffPerBatch},food:CEREAL_RULES.cleanGrainPerBatch*(1-CEREAL_RULES.seedFraction),foodKind:'grain'}),
 threshCerealFloor:recipe({name:'Thresh cereal on a prepared floor',workplace:'threshingFloor',inputs:{grainSheaves:CEREAL_RULES.rawBatch},wood:0,water:0,workSeconds:CEREAL_RULES.floorThreshSeconds,outputs:{roughGrain:CEREAL_RULES.roughBatch,straw:CEREAL_RULES.strawPerBatch},food:0}),
 winnowCerealFloor:recipe({name:'Winnow grain on a prepared floor',workplace:'threshingFloor',inputs:{roughGrain:CEREAL_RULES.roughBatch},wood:0,water:0,workSeconds:CEREAL_RULES.floorWinnowSeconds,outputs:{chaff:CEREAL_RULES.chaffPerBatch},food:CEREAL_RULES.cleanGrainPerBatch*(1-CEREAL_RULES.seedFraction),foodKind:'grain'}),
 threshCerealFloorDouble:recipe({name:'Thresh a large batch',workplace:'threshingFloor',inputs:{grainSheaves:GRAIN_BATCH.double*CEREAL_RULES.rawBatch},wood:0,water:0,workSeconds:1.5*CEREAL_RULES.floorThreshSeconds,outputs:{roughGrain:GRAIN_BATCH.double*CEREAL_RULES.roughBatch,straw:GRAIN_BATCH.double*CEREAL_RULES.strawPerBatch},food:0}),
 threshCerealFloorBulk:recipe({name:'Thresh a great batch',workplace:'threshingFloor',inputs:{grainSheaves:GRAIN_BATCH.great*CEREAL_RULES.rawBatch},wood:0,water:0,workSeconds:3*CEREAL_RULES.floorThreshSeconds,outputs:{roughGrain:GRAIN_BATCH.great*CEREAL_RULES.roughBatch,straw:GRAIN_BATCH.great*CEREAL_RULES.strawPerBatch},food:0}),
 winnowCerealFloorDouble:recipe({name:'Winnow a large batch',workplace:'threshingFloor',inputs:{roughGrain:GRAIN_BATCH.double*CEREAL_RULES.roughBatch},wood:0,water:0,workSeconds:1.5*CEREAL_RULES.floorWinnowSeconds,outputs:{chaff:GRAIN_BATCH.double*CEREAL_RULES.chaffPerBatch},food:GRAIN_BATCH.double*CEREAL_RULES.cleanGrainPerBatch*(1-CEREAL_RULES.seedFraction),foodKind:'grain'}),
 winnowCerealFloorBulk:recipe({name:'Winnow a great batch',workplace:'threshingFloor',inputs:{roughGrain:GRAIN_BATCH.great*CEREAL_RULES.roughBatch},wood:0,water:0,workSeconds:3*CEREAL_RULES.floorWinnowSeconds,outputs:{chaff:GRAIN_BATCH.great*CEREAL_RULES.chaffPerBatch},food:GRAIN_BATCH.great*CEREAL_RULES.cleanGrainPerBatch*(1-CEREAL_RULES.seedFraction),foodKind:'grain'}),
 washWool:recipe({name:'Wash raw fleece',workplace:'fibreWorkshop',inputs:{rawWool:4},wood:0,water:2,workSeconds:SHEEP_RULES.washSeconds,outputs:{cleanWool:3},food:0}),
 spinWool:recipe({name:'Spin wool yarn',workplace:'fibreWorkshop',inputs:{cleanWool:3},wood:0,water:0,workSeconds:SHEEP_RULES.spinSeconds,outputs:{woolYarn:3},food:0}),
 weaveWool:recipe({name:'Weave wool cloth',workplace:'fibreWorkshop',inputs:{woolYarn:4},wood:0,water:0,workSeconds:SHEEP_RULES.weaveSeconds,outputs:{woolCloth:2},food:0}),
 feltWool:recipe({name:'Work wool into felt',workplace:'fibreWorkshop',inputs:{cleanWool:4},wood:0,water:2,workSeconds:SHEEP_RULES.feltSeconds,outputs:{felt:2},food:0}),
 sewWoolCoat:recipe({name:'Sew a woven wool coat',workplace:'tailor',inputs:{woolCloth:2,cordage:1},wood:0,water:0,workSeconds:SHEEP_RULES.sewSeconds,outputs:{woolCoat:1},food:0}),
 sewFeltCoat:recipe({name:'Sew a felt wool coat',workplace:'tailor',inputs:{felt:2,cordage:1},wood:0,water:0,workSeconds:SHEEP_RULES.sewSeconds,outputs:{woolCoat:1},food:0}),
 spinYarnHand:recipe({name:'Hand-spin bast yarn',workplace:'hearth',inputs:{plantFibre:4},wood:0,water:0,workSeconds:TEXTILE_RULES.handSpinSeconds,outputs:{yarn:4},food:0}),
 spinYarn:recipe({name:'Spin bast yarn at a clothing shelter',workplace:'fibreWorkshop',inputs:{plantFibre:4},wood:0,water:0,workSeconds:TEXTILE_RULES.shelterSpinSeconds,outputs:{yarn:4},food:0}),
 weaveCloth:recipe({name:'Weave bast cloth',workplace:'fibreWorkshop',inputs:{yarn:4},wood:0,water:0,workSeconds:TEXTILE_RULES.weaveSeconds,outputs:{cloth:2},food:0}),
 sewLightClothes:recipe({name:'Sew a woven tunic',workplace:'tailor',inputs:{cloth:1},wood:0,water:0,workSeconds:TEXTILE_RULES.sewSeconds,outputs:{lightClothes:1},food:0}),
 twistCordageHand:recipe({name:'Hand-twist plant cordage',workplace:'hearth',inputs:{plantFibre:4},wood:0,water:0,workSeconds:90,outputs:{cordage:4},food:0}),
 twistCordage:recipe({name:'Twist cordage at a clothing shelter',workplace:'fibreWorkshop',inputs:{plantFibre:4},wood:0,water:0,workSeconds:30,outputs:{cordage:4},food:0}),
 weaveBasketHand:recipe({name:'Hand-weave a carrying basket',workplace:'hearth',inputs:{plantFibre:4,cordage:2},wood:0,water:0,workSeconds:120,outputs:{basket:1},food:0}),
 weaveBasket:recipe({name:'Weave a basket at a clothing shelter',workplace:'fibreWorkshop',inputs:{plantFibre:4,cordage:2},wood:0,water:0,workSeconds:45,outputs:{basket:1},food:0}),
 formClayHand:recipe({name:'Shape clay pots by hand',workplace:'hearth',inputs:{clay:4},wood:0,water:2,workSeconds:90,outputs:{greenware:4},food:0}),
 formClay:recipe({name:'Form vessels at a pottery shelter',workplace:'potter',inputs:{clay:4},wood:0,water:2,workSeconds:30,outputs:{greenware:4},food:0}),
 dryClay:recipe({name:'Dry clay pots',workplace:'dryrack',inputs:{greenware:4},wood:0,water:0,workSeconds:10,outputs:{dryWare:4},food:0,preservation:'clay',exposureSeconds:90}),
 dryClayCovered:recipe({name:'Dry clay pots under cover',workplace:'potter',inputs:{greenware:4},wood:0,water:0,workSeconds:10,outputs:{dryWare:4},food:0,preservation:'clay',exposureSeconds:90}),
 fireClayHand:recipe({name:'Fire pots at the hearth',workplace:'hearth',inputs:{dryWare:4},wood:4,water:0,workSeconds:90,outputs:{pottery:4},food:0}),
 fireClay:recipe({name:'Fire pots in a kiln',workplace:'kiln',inputs:{dryWare:4},wood:2,water:0,workSeconds:45,outputs:{pottery:4},food:0}),
 cookFish:recipe({name:'Cook fish',workplace:'hearth',inputs:{},foodInputs:{fish:4},wood:1,water:0,workSeconds:16,outputs:{},food:4,foodKind:'cookedFish'}),
 cookFishBulk:recipe({name:'Cook a large fish batch',workplace:'hearth',inputs:{},foodInputs:{fish:24},wood:3,water:0,workSeconds:36,outputs:{},food:24,foodKind:'cookedFish'}),
 cookMeatBulk:recipe({name:'Cook a large meat batch',workplace:'hearth',inputs:{rawMeat:24},wood:3,water:0,workSeconds:42,outputs:{},food:24}),
 cookMeat:recipe({name:'Cook meat',workplace:'hearth',inputs:{rawMeat:4},wood:1,water:0,workSeconds:20,outputs:{},food:4}),
 fleshHide:recipe({name:'Flesh and clean a hide',workplace:'butcher',inputs:{rawHide:1},wood:0,water:0,workSeconds:20,outputs:{cleanHide:1},food:0}),
 extractTannin:recipe({name:'Extract bark tannin',workplace:'butcher',inputs:{},wood:1,water:2,workSeconds:20,outputs:{tannin:2},food:0}),
 drySkin:recipe({name:'Dry a cleaned skin',workplace:'dryrack',inputs:{cleanHide:1},wood:0,water:0,workSeconds:60,outputs:{driedSkin:1},food:0}),
 tanHide:recipe({name:'Tan a hide',workplace:'tanner',inputs:{cleanHide:1,tannin:1},wood:0,water:2,workSeconds:90,outputs:{leather:1},food:0}),
 sewHideClothes:recipe({name:'Sew a hide tunic',workplace:'tailor',inputs:{rawHide:2},wood:0,water:0,workSeconds:70,outputs:{skinClothes:1},food:0}),
 sewFibreClothes:recipe({name:'Sew a light tunic',workplace:'tailor',inputs:{plantFibre:4},wood:0,water:0,workSeconds:80,outputs:{lightClothes:1},food:0}),
 sewSkinClothes:recipe({name:'Sew a hide tunic from dry skins',workplace:'tailor',inputs:{driedSkin:2},wood:0,water:0,workSeconds:45,outputs:{skinClothes:1},food:0}),
 sewLeatherClothes:recipe({name:'Sew leather clothing',workplace:'tailor',inputs:{leather:2},wood:0,water:0,workSeconds:60,outputs:{leatherClothes:1},food:0}),
 sewHideCoat:recipe({name:'Sew a lined hide coat',workplace:'tailor',inputs:{driedSkin:2,leather:1},wood:0,water:0,workSeconds:TEXTILE_RULES.hideCoatSewSeconds,outputs:{hideCoat:1},food:0}),
 grindGrain:recipe({name:'Hand-grind grain',workplace:'hearth',inputs:{},grain:4,wood:0,water:0,workSeconds:60,outputs:{flour:4},food:0}),
 grindGrainStation:recipe({name:'Grind grain at a stone',workplace:'grindingStone',inputs:{},grain:4,wood:0,water:0,workSeconds:24,outputs:{flour:4},food:0}),
 grindGrainDouble:recipe({name:'Grind a large batch',workplace:'grindingStone',inputs:{},grain:24,wood:0,water:0,workSeconds:48,outputs:{flour:24},food:0}),
 grindGrainBulk:recipe({name:'Grind a great batch',workplace:'grindingStone',inputs:{},grain:64,wood:0,water:0,workSeconds:72,outputs:{flour:64},food:0}),
 // Grok T4: powered mills; the miller's work runs at millWorkRate (real kW / reference), see millPower.ts
 grindGrainWatermill:recipe({name:'Mill grain at the watermill',workplace:'watermill',inputs:{},grain:32,wood:0,water:0,workSeconds:24,outputs:{flour:32},food:0}),
 grindGrainWindmill:recipe({name:'Mill grain at the windmill',workplace:'windmill',inputs:{},grain:32,wood:0,water:0,workSeconds:16,outputs:{flour:32},food:0}),
 cookPorridge:recipe({name:'Cook grain porridge',workplace:'hearth',inputs:{},grain:4,wood:1,water:2,workSeconds:18,outputs:{},food:4,foodKind:'porridge'}),
 bakeBread:recipe({name:'Bake hearth bread',workplace:'hearth',inputs:{flour:4},wood:1,water:0.5,workSeconds:45,outputs:{},food:4,foodKind:'bread'}),
 bakeBreadOven:recipe({name:'Bake oven bread',workplace:'oven',inputs:{flour:4},wood:1,water:0.5,workSeconds:24,outputs:{},food:4,foodKind:'bread'}),
 bakeBreadDouble:recipe({name:'Bake a full oven',workplace:'oven',inputs:{flour:24},wood:2,water:3,workSeconds:48,outputs:{},food:24,foodKind:'bread'}),
 bakeBreadBulk:recipe({name:'Bake a great oven full',workplace:'oven',inputs:{flour:64},wood:4,water:8,workSeconds:72,outputs:{},food:64,foodKind:'bread'}),
 airDryMeat:recipe({name:'Air-dry meat',workplace:'dryrack',inputs:{rawMeat:4},wood:0,water:0,workSeconds:10,outputs:{},food:4,foodKind:'driedMeat',preservation:'air',exposureSeconds:60}),
 airDryFish:recipe({name:'Air-dry fish',workplace:'dryrack',inputs:{},foodInputs:{fish:4},wood:0,water:0,workSeconds:10,outputs:{},food:4,foodKind:'driedFish',preservation:'air',exposureSeconds:60}),
 manualSmokeMeat:recipe({name:'Smoke meat at the hearth',workplace:'hearth',inputs:{rawMeat:4},wood:2,water:0,workSeconds:60,outputs:{},food:4,foodKind:'smokedMeat',preservation:'smoke'}),
 manualSmokeFish:recipe({name:'Smoke fish at the hearth',workplace:'hearth',inputs:{},foodInputs:{fish:4},wood:2,water:0,workSeconds:60,outputs:{},food:4,foodKind:'smokedFish',preservation:'smoke'}),
 smokeMeat:recipe({name:'Smoke meat',workplace:'smokehouse',inputs:{rawMeat:4},wood:1,water:0,workSeconds:30,outputs:{},food:4,foodKind:'smokedMeat',preservation:'smoke'}),
 smokeFish:recipe({name:'Smoke fish',workplace:'smokehouse',inputs:{},foodInputs:{fish:4},wood:1,water:0,workSeconds:30,outputs:{},food:4,foodKind:'smokedFish',preservation:'smoke'}),
 ...EXTENSION_RECIPES,
} as const;
export function productionWorkSeconds(recipe:ProductionRecipe,_workplace?:Pick<Building,'type'>){return PRODUCTION_RECIPES[recipe].workSeconds;}
export type ProductionRecipe=keyof typeof PRODUCTION_RECIPES;
const dryingRecipe=(r:ProductionRecipeSpec)=>r.preservation==='air'||r.preservation==='clay';
export type ProductionProject=import("./communityHandoverTypes").HandoverProvenance&{requiresSupplyDelivery?:true;autoTownDelivery?:AutomaticTownDelivery|null;singleCloth?:true;methodRecordWork?:MethodRecordWork;methodRecordAssetId?:number;charcoal?:CharcoalBatch;brewing?:BrewBatch;curds?:CurdBatch;dairy?:DairyBatch;basketOrigin?:PotteryOrigin;practiceRecorded?:true;practiceWorkers?:{id:number;work:number}[];pauseCause?:'manual'|'interrupted';cacheExposure?:number;cacheAnchor?:{x:number;z:number;kind:"camp"|"building";id?:number};pottery?:{version:1;origin:PotteryOrigin;broken:number};id:number;team:number;recipe:ProductionRecipe;workplace:number;actorId:number|null;phase:'collecting'|'unloading'|'stored'|'carrying'|'working'|'curing'|'ready'|'returning'|'paused'|'complete'|'lost';resumePhase:'collecting'|'unloading'|'carrying'|'working'|'curing'|'ready'|'returning';drying?:DryingExposure;outputReadyAt?:number;pickupReviewAt?:number;progress:number;started:number;finished?:number;blockedReason:string};
export type ProductionState={version:1;projects:ProductionProject[];metrics:{consumed:ItemStock;produced:ItemStock;spoiled:ItemStock;lost:ItemStock;logsUsed:number;waterUsedLiters:number;grainUsed?:number;grainLost?:number;edibleFoodProduced?:number;edibleFoodLost?:number;foodInputsUsed?:Partial<Record<FoodKind,number>>;foodInputsLost?:Partial<Record<FoodKind,number>>;foodOutputsProduced?:Partial<Record<FoodKind,number>>;foodOutputsLost?:Partial<Record<FoodKind,number>>;dryingExposureSeconds?:number;wetExposureSeconds?:number;completed:number;interrupted:number}};
const sum=(items:ItemStock)=>Object.values(items).reduce((n,v)=>n+(v||0),0);
const add=(items:ItemStock,key:ItemKind,n:number)=>{items[key]=(items[key]||0)+n;};
function state(g:Game){return g.state.production??={version:1,projects:[],metrics:{consumed:{},produced:{},spoiled:{},lost:{},logsUsed:0,waterUsedLiters:0,grainUsed:0,grainLost:0,edibleFoodProduced:0,edibleFoodLost:0,foodInputsUsed:{},foodInputsLost:{},dryingExposureSeconds:0,wetExposureSeconds:0,completed:0,interrupted:0}} as ProductionState;}
export function productionEnabled(g:Game,team:number){return g.state.buildings.some(b=>b.team===team&&['hearth','dryrack','smokehouse'].includes(b.type)&&g.finished(b));}
/** Fresh games persist their rule; missing legacy rules need a real own station, not a terrain version. */
export function animalProcessingEnabled(g:Game,team:number){return g.tribe(team)?.animalProcessingVersion===1||productionEnabled(g,team);}
export function activateAnimalProcessing(g:Game,team:number){const t=g.tribe(team);if(!t||t.animalProcessingVersion===1||!productionEnabled(g,team))return false;t.animalProcessingVersion=1;return true;}
/** Unprocessed meat keeps only a bounded pile: hunters stop above the stop level and delivery culls any overflow as spoilage, so it cannot crowd out grain or other goods. */
export function rawMeatSaturated(g:Game,team:number){return (g.tribe(team).items?.rawMeat||0)>=PRODUCTION_RULES.rawMeatHuntStopUnits;}
function capRawMeatStock(g:Game,team:number){const items=g.tribe(team).items;if(!items)return;const over=(items.rawMeat||0)-PRODUCTION_RULES.rawMeatStockCapUnits;if(over>0){items.rawMeat=PRODUCTION_RULES.rawMeatStockCapUnits;add(state(g).metrics.spoiled,'rawMeat',over);}}
/** Finished storehouse plots: a store enlarged to three plots holds three stores' worth of goods. */
const storeArea=(g:Game,team:number)=>g.state.buildings.reduce((n,b)=>n+(b.team===team&&b.hp>0&&b.type==='warehouse'&&g.finished(b)?storeFloorArea(b):0),0);
/** By-product cap: straw and chaff above it are culled (spoiled); the oldest stock goes first because only the surplus is dropped. */
export function byproductCap(g:Game,team:number,kind:'straw'|'chaff'){return (kind==='straw'?PRODUCTION_RULES.strawStockCap:PRODUCTION_RULES.chaffStockCap)+storeArea(g,team)*PRODUCTION_RULES.byproductPerWarehouse;}
export function capByproductStock(g:Game,team:number){const items=g.tribe(team)?.items;if(!items)return;for(const k of ['straw','chaff'] as const){const over=(items[k]||0)-byproductCap(g,team,k);if(over>1e-9){items[k]=byproductCap(g,team,k);add(state(g).metrics.spoiled,k,over);}}}
export function itemCapacity(g:Game,team:number){return PRODUCTION_RULES.baseItemCapacity+inheritedCacheCapacity(g,team)+storeArea(g,team)*PRODUCTION_RULES.warehouseCapacity;}
export function storedItemUnits(g:Game,team:number){return (g.state.methodRecords?.records.filter(r=>r.team===team&&r.holder.kind==='cache').length||0)*METHOD_RECORD_RULES.loadUnits+packedItemStorageUnits(g.tribe(team).items||{})+armorStoredUnits(g,team)+seedReserveLiters(g.tribe(team).seeds||0)/INVENTORY_VOLUME_RULES.litersPerStorageUnit;}
function items(g:Game,team:number){return g.tribe(team).items??={};}
function atCache(g:Game,u:Unit){return atSupplyDrop(g,u,u.team);}
function free(g:Game,u:Unit,project?:number){return !g.state.playerSeaVoyages?.some(p=>p.members.includes(u.id))&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!['occupy','capture'].includes(u.conflictIntent||'')&&!isDependent(g,u)&&!u.emergency&&!u.expedition&&!u.visit&&!u.trade&&!u.escortId&&!u.envoy&&!u.recalled&&!u.foundingJourney&&!u.tributeJourney&&!u.buildOrder&&u.drill==null&&u.carry===0&&!sum(u.itemCargo||{})&&(!hasTaskCommitment(u.methodRecordCargoId!==undefined&&project!==undefined&&g.state.production?.projects.some(p=>p.id===project&&p.methodRecordAssetId===u.methodRecordCargoId)?{...u,methodRecordCargoId:undefined}:u,'productionProjectId'))&&(!u.productionProjectId||u.productionProjectId===project)&&!['attack','attackmove'].includes(u.order)&&(u.productionProjectId===project||!['move','explore','return'].includes(u.order))&&productionActorAvailable(g,u,project);}
function recipeIsFood(recipe:ProductionRecipe){const r=PRODUCTION_RECIPES[recipe];return !!r&&(r.food>0||r.grain>0||!!r.outputs.flour||Object.keys(r.foodOutputs||{}).length>0||isCerealRecipe(recipe));}
function makerPreference(u:Unit,recipe:ProductionRecipe){const skill=recipeSkill(recipe);return (skill&&u.profession===skill?70:0)+Math.min(100,(u.productionSkills?.[recipe]?.successfulBatches??0)*5)+(u.order==='idle'?10:0);}
function actor(g:Game,b:Building,project?:ProductionProject,unitId?:number,deliveredHere=false,reachable?:(u:Unit)=>boolean,recipe?:ProductionRecipe){if(unitId!==undefined){const u=g.state.units.find(u=>u.id===unitId);return u&&fits(g,b,u,project,deliveredHere,reachable)?u:undefined;}const pool=recipe&&unitId===undefined?g.state.units.slice().sort((a,b)=>makerPreference(b,recipe)-makerPreference(a,recipe)):g.state.units;return pool.find(u=>fits(g,b,u,project,deliveredHere,reachable));}
function fits(g:Game,b:Building,u:Unit,project?:ProductionProject,deliveredHere=false,reachable?:(u:Unit)=>boolean):boolean{return u.team===b.team&&free(g,u,project?.id)&&!(project&&u.team===0&&!recipeIsFood(project.recipe)&&foodGuardHolds(g,u))&&(['working','ready','collecting'].includes(project?.resumePhase||'')||project?.phase==='stored'||(deliveredHere?g.buildingWorkReached(u,b):atCache(g,u)))&&(!reachable||reachable(u))&&!!g.interactionSpot(u,b);}
/** Could this person start a batch here now? The other half of productionIssue, for asking about many people once the place itself is known to be ready. */
export const canMakeHere=(g:Game,b:Building,u:Unit)=>fits(g,b,u)||!!remoteCollector(g,b,u.id);
/** The player's workshops, and every people's later-age works (asked person by person, so a big people stays cheap). If nobody stands at the cache, the nearest free adult with a route walks there first (phase 'collecting') and then carries the same paid inputs. */
function remoteCollector(g:Game,b:Building,unitId?:number,recipe?:ProductionRecipe){if(b.team!==0&&(unitId===undefined||!ageBuildingDef(b.type)))return null;let best:{u:Unit;spot:NonNullable<ProductionProject['cacheAnchor']>;d:number}|null=null;for(const u of g.state.units){if(u.team!==b.team||(unitId!==undefined&&u.id!==unitId)||!free(g,u,undefined)||!g.interactionSpot(u,b))continue;for(const drop of supplyDrops(g,u.team)){const spot=supplyApproach(g,u,drop);if(!spot||!g.workBoard.connected(g,u.x,u.z,spot.x,spot.z))continue;const d=Math.hypot(u.x-spot.x,u.z-spot.z)+(recipe&&unitId===undefined?-makerPreference(u,recipe):0);if(!best||d<best.d)best={u,spot:{x:spot.x,z:spot.z,...(drop.kind==='camp'?{kind:'camp' as const}:{kind:'building' as const,id:drop.id})},d};}}return best;}
const live=(p:ProductionProject)=>!['complete','lost'].includes(p.phase);
/** Loaded with ordinary goods but otherwise exactly the adult that free() would accept. */
function loadedOnly(u:Unit){return u.carry>0||sum(u.itemCargo||{})>0;}
function freeIfUnloaded(g:Game,u:Unit,project?:number){return loadedOnly(u)&&free(g,{...u,carry:0,carryType:null,carryFood:undefined,itemCargo:undefined,rawHuntMeat:undefined} as Unit,project);}
/** Real storage space for this carrier's load (same test deliverProductionCargo applies at the frontage). */
function storeHasSpaceFor(g:Game,u:Unit){const incoming=sum(u.itemCargo||{})+(u.rawHuntMeat?u.carry:0);if(incoming<=0)return true;return storedItemUnits(g,u.team)+packedItemStorageUnits(u.itemCargo||{})+(u.rawHuntMeat?itemPackedLiters('rawMeat',u.carry)/INVENTORY_VOLUME_RULES.litersPerStorageUnit:0)+cachedProductionUnits(g,u.team)+cerealReservedMaterials(g,u.team)<=itemCapacity(g,u.team)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits;}
function nearStore(g:Game,u:Unit){return supplyDrops(g,u.team).some(d=>Math.hypot(d.x-u.x,d.z-u.z)<=PRODUCTION_RULES.autoUnloadRadiusMeters&&!!supplyApproach(g,u,d));}
/** Idle adults who are only blocked from craft work by what they carry. */
export function idleLoadedCarrier(g:Game,u:Unit){return u.hp>0&&u.type==='worker'&&u.order==='idle'&&!u.productionProjectId&&!u.packJourneySupplies&&freeIfUnloaded(g,u)&&nearStore(g,u);}
/** Sends idle loaded adults near a store with space to unload there through the
 * ordinary return/delivery path (real custody: goods only enter stock at the frontage). */
export function unloadIdleCarriers(g:Game){let sent=0;for(const u of g.state.units){if(u.team===3||!idleLoadedCarrier(g,u)||!storeHasSpaceFor(g,u))continue;u.order='return';u.node=null;u.workReason='Unloading carried goods at the store so craft work can use this adult';sent++;}return sent;}

/** Paid production batches a finished workplace can hold at once. The crafting shelter keeps its three shared benches (work-tool recipes run here). */
export function productionSlots(b:Pick<Building,'type'|'w'|'d'>&{tier?:string}){
 const base=b.type==='workshop'?3:['threshingFloor','fibreWorkshop','tailor','potter','kiln','dryrack','oven','smokehouse','inkhouse','ironworks','brickworks','colliery','machineShop'].includes(b.type)?2:['hearth','butcher','tanner','grindingStone','watermill','windmill','forge','quarry','pen'].includes(b.type)?1:ageBuildingDef(b.type)?.slots??0; // a pen holds one nitre-bed batch (ladder B)
 return compactGrainWorkplace(b.type)?base+plotArea(b)-1:base>0?base+tierSlots(b):base;
}
export function cerealReservedMaterials(g:Game,team:number,exceptProject?:number){if(!g.state.cerealProcessing)return 0;let total=0;for(const p of g.state.production?.projects||[]){if(p.team!==team||p.id===exceptProject||!live(p)||!isCerealRecipe(p.recipe))continue;const r=PRODUCTION_RECIPES[p.recipe],phase=p.phase==='paused'?p.resumePhase:p.phase,parked=['stored','collecting'].includes(phase)?paidInputStorageUnits(p):0;total+=Math.max(0,packedItemStorageUnits(r.outputs)-parked);}return total;}
/** Covered capacity is still reserved for paid work. Delivered harvest can
 * exceed it at a village that has a real storehouse, where it is exposed. */
/** Real delivered overflow: loose residues yield covered space to food first.
 * Future output reservations do not expose goods that physically fit today.
 * This derives location without deleting, duplicating or converting stock. */
export function exposedMaterialByKind(g:Game,team:number){
 const stock=g.tribe(team).items||{},outside:ItemStock={};
 let liters=Math.max(0,storedItemUnits(g,team)+cachedProductionUnits(g,team)-itemCapacity(g,team))*INVENTORY_VOLUME_RULES.litersPerStorageUnit;
 for(const kind of ['grainSheaves','roughGrain','flour','rawMeat'] as const){const n=Math.min(stock[kind]||0,liters/itemPackedLiters(kind));if(n>0)outside[kind]=n;liters=Math.max(0,liters-itemPackedLiters(kind,n));}return outside;
}
/** Ground stockpile: every kind of stored goods beyond covered capacity, in packed-volume order (food and harvest first, then the rest). Read only. */
export function stockpileByKind(g:Game,team:number){
 const stock=g.tribe(team).items||{},pile:ItemStock={};
 let liters=Math.max(0,storedItemUnits(g,team)+cachedProductionUnits(g,team)-itemCapacity(g,team))*INVENTORY_VOLUME_RULES.litersPerStorageUnit;
 if(liters<=0)return pile;
 const order:ItemKind[]=["grainSheaves","roughGrain","flour","rawMeat",...(Object.keys(stock) as ItemKind[]).filter(k=>k!=="straw"&&k!=="chaff").sort()];
 for(const kind of order){if(pile[kind as ItemKind]!==undefined)continue;const per=itemPackedLiters(kind);if(!(per>0))continue;const n=Math.min(stock[kind]||0,liters/per);if(n>0){pile[kind]=n;liters=Math.max(0,liters-per*n);}}
 return pile;
}
export function exposedHarvestByKind(g:Game,team:number){
 const outside=exposedMaterialByKind(g,team);
 delete outside.chaff;delete outside.straw;return outside;
}
/** Quantity facade for urgency scoring. Exposure itself is allocated by packed volume. */
export function exposedHarvestUnits(g:Game,team:number){return sum(exposedHarvestByKind(g,team));}
/** Ground sacks at a real store keep the food chain moving when a harvest exceeds covered space. */
/** Finished food (flour, bread, cooked meat or fish, dairy) never waits for shelf space: when the stores are full the carrier leaves it outside, beside the warehouse or the hall. */
function producesFood(recipe:ProductionRecipe){const r=PRODUCTION_RECIPES[recipe] as {outputs:Record<string,number>;food?:number;foodOutputs?:Record<string,number>};return !!r.outputs.flour||(r.food||0)>0||Object.values(r.foodOutputs||{}).some(n=>n>0);}
/** Any finished batch (not only food) is left on the ground beside the store when the covered space is full, instead of the carrier stalling with it.
 * The goods are real stock beyond covered capacity (see stockpileByKind) and move under cover again as space frees. Armor and green malt (which ages on a separate clock) keep their own rules. */
function leavesGoodsOutside(recipe:ProductionRecipe){const r=PRODUCTION_RECIPES[recipe] as {outputs:Record<string,number>};return producesFood(recipe)||(sum(r.outputs)>0&&!r.outputs.paddedArmor&&!r.outputs.greenMalt);}
function canLeaveFlourOutside(g:Game,team:number,recipe:ProductionRecipe,u?:Unit){return leavesGoodsOutside(recipe)&&supplyDrops(g,team).some(drop=>(drop.kind==='camp'||g.state.buildings.some(b=>b.id===drop.id&&b.team===team&&(b.type==='warehouse'||b.type==='townhall')&&g.finished(b)))&&(!u||(()=>{const spot=supplyApproach(g,u,drop);return !!spot&&supplyReached(g,u,drop,spot);})()));}
/** Paid food parcels may sit at a real warehouse frontage, separate from its
 * covered slots. The global project bound still limits parcels; exposure ages
 * the same committed input batch until collection. Other crafts get no bypass. */
export function outsideFoodCache(g:Game,p:ProductionProject){
 const r=PRODUCTION_RECIPES[p.recipe],a=p.cacheAnchor;
 if(!a||a.kind!=='building'||a.id===undefined||!(isCerealRecipe(p.recipe)||r.grain||r.inputs.flour||r.inputs.rawMeat||r.inputs.greenMalt||Object.values(r.foodInputs).some(n=>n)))return;
 return g.state.buildings.find(b=>b.id===a.id&&b.team===p.team&&b.type==='warehouse'&&g.finished(b)&&
  Math.abs(a.x-b.x)<=b.w*.4+3.5&&Math.abs(a.z-b.z)<=b.d*.4+3.5);
}
function canLeaveHarvestOutside(g:Game,u:Unit){
 const cargo=u.itemCargo||{};
 const rawMeat=u.rawHuntMeat&&u.carryType==='food'&&u.carryFood==='meat';
 const harvest=(cargo.grainSheaves||0)>0||rawMeat;
 return u.team!==3&&harvest&&Object.entries(cargo).every(([kind,n])=>
   !n||kind==='grainSheaves'||rawMeat&&['rawHide','bone','ivory'].includes(kind))&&
   // A warehouse or townhall frontage, or the bare camp itself: a village without a store must still be able to put a harvest down, or every picker stalls holding sheaves and the village starves beside its ripe fields.
   supplyDrops(g,u.team).some(drop=>drop.kind==='camp'||g.state.buildings.some(b=>b.id===drop.id&&b.team===u.team&&(b.type==='warehouse'||b.type==='townhall')&&g.finished(b)));
}
/** Finite gathered raw materials can be laid beside the actual reached cache.
 * This does not create covered capacity or admit manufactured cargo. */
export const LOOSE_GATHERED_MATERIALS:readonly ItemKind[]=['plantFibre','clay','rawHide','bone','ivory','tannin','rawWool','copperOre','ironOre','tinOre','brine','silverLeadOre','gold','pineKnots','hemp','sulphur','woad','murex','marble','alum','glassSand','oakGall','coal','crudeOil','uraniumOre'];
function canLeaveLooseMaterialsOutside(g:Game,u:Unit){const entries=Object.entries(u.itemCargo||{}).filter(([,n])=>(n||0)>0);return entries.length>0&&entries.every(([kind])=>LOOSE_GATHERED_MATERIALS.includes(kind as ItemKind))&&atCache(g,u);}
/** Converting existing item units into no more units needs no extra storage;
 * the real paid work and physical return trip still have to finish. */
function recipeOutputStorageUnits(r:ProductionRecipeSpec){return packedItemStorageUnits(r.outputs)+(r.preservation==='curds'?itemPackedLiters('pottery',CURD_RULES.vessels)+itemPackedLiters('cloth',CURD_RULES.cloth):r.preservation==='dairy'||r.preservation==='brewing'?itemPackedLiters('pottery',1):0)/INVENTORY_VOLUME_RULES.litersPerStorageUnit;}
function nonExpandingItemBatch(recipe:ProductionRecipe){const r=PRODUCTION_RECIPES[recipe];return packedItemStorageUnits(r.inputs)>0&&recipeOutputStorageUnits(r)<=packedItemStorageUnits(r.inputs);}
export function productionParkingStorageIssue(g:Game,p:ProductionProject,u?:Unit){
 const r=PRODUCTION_RECIPES[p.recipe],foodParcel=!!(isCerealRecipe(p.recipe)||r.grain||r.inputs.flour||r.inputs.rawMeat||r.inputs.greenMalt||Object.values(r.foodInputs).some(n=>n));
 const outside=foodParcel&&g.state.buildings.some(b=>b.team===p.team&&b.type==='warehouse'&&g.finished(b)&&(!u||!!supplyApproach(g,u,b)));
 const occupied=storedItemUnits(g,p.team)+cachedProductionUnits(g,p.team)+cerealReservedMaterials(g,p.team,p.id);
 return occupied+paidInputStorageUnits(p)>itemCapacity(g,p.team)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits&&!outside?'No room to park this paid batch at the cache':null;
}
export function productionOutputStorageIssue(g:Game,p:ProductionProject,u?:Unit){
 const outputs=productionOutputs(p);if(outputs.paddedArmor&&armorDeliveryIssue(g))return armorDeliveryIssue(g);if(!sum(outputs)||isCerealRecipe(p.recipe)||nonExpandingItemBatch(p.recipe)||canLeaveFlourOutside(g,p.team,p.recipe,u))return null;
 return storedItemUnits(g,p.team)+packedItemStorageUnits(outputs)+cachedProductionUnits(g,p.team)+cerealReservedMaterials(g,p.team,p.id)>itemCapacity(g,p.team)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits?'Material storage is full; carrier is keeping the finished batch':null;
}
function visitOccupiedSlots(g:Game,visit:(workplace:number)=>void){
 for(const u of g.state.units){
  if(u.hp<=0)continue;
  if(u.armorRepair&&u.armorRepair.phase!=='paused')visit(u.armorRepair.workplaceId);
  if(u.garmentRepair&&u.garmentRepair.phase!=='paused')visit(u.garmentRepair.workplaceId);
 }
 for(const p of g.state.production?.projects??[]){
  if(!live(p)||p.phase==='stored')continue;
  const phase=p.phase==='paused'?p.resumePhase:p.phase;
  if(phase!=='returning'&&phase!=='unloading')visit(p.workplace);
 }
}
export function occupiedProductionSlots(g:Game,b:Building){
 let count=0;
 visitOccupiedSlots(g,id=>{if(id===b.id)count++;});
 return count;
}
/** One read-only selection pass only. Starting or resuming work must check live occupancy again. */
export function productionSlotSnapshot(g:Game):ReadonlyMap<number,number>{
 const counts=new Map<number,number>();
 visitOccupiedSlots(g,id=>counts.set(id,(counts.get(id)??0)+1));
 return counts;
}
export const DOUBLE_GRAIN_BATCH_RULES={minimumDemonstrations:3} as const;
const bulkGrainPrerequisites: Partial<Record<ProductionRecipe,ProductionRecipe>> = {
 grindGrainBulk:'grindGrainDouble', bakeBreadBulk:'bakeBreadDouble',
 threshCerealFloorBulk:'threshCerealFloorDouble', winnowCerealFloorBulk:'winnowCerealFloorDouble',
};
const doubleGrainPrerequisites: Partial<Record<ProductionRecipe,ProductionRecipe>> = {
 grindGrainDouble:'grindGrainStation', bakeBreadDouble:'bakeBreadOven',
 threshCerealFloorDouble:'threshCerealFloor', winnowCerealFloorDouble:'winnowCerealFloor',
};
export function grainBatchIssue(g:Game,team:number,recipe:ProductionRecipe,workplace?:Building){
 const bulk=bulkGrainPrerequisites[recipe];
 const prerequisite=bulk||doubleGrainPrerequisites[recipe];
 if(!prerequisite)return null;
 if(bulk&&workplace&&!expandedGrainWorkplace(workplace))return 'Enlarge the workplace for great batches';
 const completed=g.tribe(team).productionPractice?.[prerequisite]?.batches??0;
 const required=DOUBLE_GRAIN_BATCH_RULES.minimumDemonstrations;
 return completed<required?`Deliver ${required} successful batches of ${PRODUCTION_RECIPES[prerequisite].name.toLowerCase()} first (${completed}/${required})`:null;
}
// Availability depends on the workplace buffer and real stores, never on
// which worker is being considered. Starting a batch always checks again.
export function productionInputIssue(g:Game,b:Building,r:ProductionRecipeSpec){
 const t=g.tribe(b.team),stock=t.items||{};
 for(const[k,n]of Object.entries(r.inputs))if(availableInput(g,b,k as ItemKind)<n)return `Need ${n} ${ITEM_NAMES[k as ItemKind]} delivered to the camp cache`;
 for(const[k,n]of Object.entries(r.foodInputs))if(foodInventory(t)[k as FoodKind]+1e-9<n!)return `Need ${n} actual ${k} delivered to the food cache`;
 if(r.inputs.greenMalt&&(t.itemFreshness?.greenMalt!==undefined&&g.state.time-t.itemFreshness.greenMalt>=BREWING_RULES.maltLifetimeSeconds))return 'The sprouted malt has spoiled; prepare a fresh grain batch';
 if(r.grain&&foodInventory(t).grain+1e-9<r.grain)return (stock.grainSheaves||0)>0||(stock.roughGrain||0)>0?`Need ${r.grain} clean grain: thresh the sheaves, then winnow out the chaff before grinding`:`Need ${r.grain} actual grain delivered to the food cache`;
 return null;
}

export function productionIssue(g:Game,recipe:ProductionRecipe,workplace:number,unitId?:number,deliveredHere=false,methodRecordWork?:MethodRecordWork,/** only what holds whoever does the work */placeOnly=false){
 const r=PRODUCTION_RECIPES[recipe];if(!Object.hasOwn(PRODUCTION_RECIPES,recipe))return 'Unknown physical recipe';const b=g.state.buildings.find(b=>b.id===workplace&&g.finished(b));if(!b||!matchesWorkplace(b.type,r.workplace))return `Finish a ${BUILDINGS[r.workplace].name.toLowerCase()} for this recipe`;
 if(!productionEnabled(g,b.team)&&!r.grain&&r.foodKind!=='bread'&&!r.preservation&&!r.inputs.clay&&!r.inputs.dryWare&&!r.inputs.plantFibre&&recipe!=='sewHideClothes'&&!isWorkToolRecipe(recipe)&&!r.inputs.yarn&&!r.inputs.cloth&&!r.inputs.rawWool&&!r.inputs.cleanWool&&!r.inputs.woolYarn&&!r.inputs.woolCloth&&!r.inputs.felt&&!r.inputs.copperOre&&!r.inputs.ironOre&&!r.inputs.ironBloom&&!r.inputs.ironMetal&&!isBronzeRecipe(recipe)&&!isMasonryRecipe(recipe)&&!isCerealRecipe(recipe)&&!isLadderRecipe(recipe)&&!isAgeRecipe(recipe))return 'Finish a hearth before starting the food and hide processing chain';
 if(recipe==='forgeIronSwords'&&g.tribe(b.team).age<2)return 'Requires Iron Age';
 if(isArmorRecipe(recipe)&&g.tribe(b.team).age<ARMOR_MAKES[recipe].age)return 'Not in this age yet';
 if((recipe==='smeltIron'||recipe==='consolidateIron'||recipe==='smeltBlooms'||recipe==='forgeBlooms'||recipe==='blastIron')&&!ironOreEnabled(g,b.team))return 'Adopt iron ore processing in Knowledge first; existing iron stays usable';
 {const lateIssue=lateRecipeIssue(g,b.team,recipe);if(lateIssue)return lateIssue;}
 if(recipe==='smeltCopper'&&!copperOreEnabled(g,b.team))return 'Adopt ore smelting in Knowledge first; existing copper stays usable';
 if(isBronzeRecipe(recipe)){const age=bronzeAgeIssue(g,b.team,recipe);if(age)return age;}
 {const flint=age6Issue(g,recipe);if(flint)return flint;}
 if(isLadderRecipe(recipe)){const age=ladderAgeIssue(g,b.team,recipe);if(age)return age;}
 {const site=ladderBSiteIssue(g,recipe,b);if(site)return site;}
 if(isAgeRecipe(recipe)){const why=recipeIssueOf(g,b.team,recipe,b);if(why)return why;}
 if(isMasonryRecipe(recipe)){const age=masonryAgeIssue(g,b.team,recipe);if(age)return age;}
 if(r.stone&&Math.floor(g.tribe(b.team).stone||0)<r.stone)return `Need ${r.stone} stone in stores`;
 if(r.copper&&Math.floor(g.tribe(b.team).copper||0)<r.copper)return `Need ${r.copper} copper in stores to alloy`;
 const doubleBatchIssue=grainBatchIssue(g,b.team,recipe,b);if(doubleBatchIssue)return doubleBatchIssue;
 const powerIssue=millIssue(g,b)||gridIssue(g,b);if(powerIssue)return powerIssue;
 const cerealIssue=cerealWeatherIssue(g,recipe);if(cerealIssue)return cerealIssue;
 const textileIssue=textileRecipeIssue(g,b.team,recipe);if(textileIssue)return textileIssue;
 const hideIssue=hideReserveIssue(g,b.team,recipe);if(hideIssue)return hideIssue;
 if(g.state.campMove&&!['complete','cancelled'].includes(g.state.campMove.phase)&&b.team===0)return 'Finish the camp move before loading production materials';
 if(r.outputs.basket&&(g.tribe(b.team).basketOrigins?.length||0)>=256&&!g.tribe(b.team).basketOrigins?.some(o=>o.origin.site===b.id))return 'Basket provenance records are full; use an existing weaving site';
 if(r.outputs.pottery&&(g.tribe(b.team).potteryOrigins?.length||0)>=256&&!g.tribe(b.team).potteryOrigins?.some(o=>o.origin.site===b.id))return 'Pottery provenance records are full; use an existing firing site';
 if(b.expansion?.progress===1&&compactGrainWorkplace(b.type)&&g.solidBuilding(b))return 'Workshop extension needs clear ground before taking new work';
 if(occupiedProductionSlots(g,b)>=productionSlots(b))return 'All workplace slots contain paid work; resume or finish those batches first';
 const missing=productionInputIssue(g,b,r);
 if(missing)return missing;
 const t=g.tribe(b.team);
 if(!productionFuelAvailable(g,b.team,recipe,r.wood))return `Need ${productionFuelLabel(recipe,r.wood,true)} delivered for this batch`;
 if((t.survival?.waterLiters||0)<r.water)return `Need ${r.water} litres of collected water`;
 const used=storedItemUnits(g,b.team)+cachedProductionUnits(g,b.team)+cerealReservedMaterials(g,b.team);
 if(!isCerealRecipe(recipe)&&!canLeaveFlourOutside(g,b.team,recipe)&&used-packedItemStorageUnits(r.inputs)+recipeOutputStorageUnits(r)>Math.max(itemCapacity(g,b.team),isCerealRecipe(recipe)||!sum(r.outputs)||nonExpandingItemBatch(recipe)?used:0)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits)return 'Material storage is full; use or make room for the finished goods';
 if((g.state.production?.projects.filter(live).length||0)>=PRODUCTION_RULES.maximumProjects)return 'Too many unfinished paid batches';
 if(dryingRecipe(r)){const c=dryingConditions(g,b);if(c.wet&&!(r.preservation==='clay'&&b.type==='potter'))return r.preservation==='clay'?'Wet weather prevents exposed greenware drying; use a pottery shelter or wait':'Wet weather prevents starting air drying; use fuelled smoking or wait';if(c.frozen)return r.preservation==='clay'?'Below freezing: clay drying cannot start; wait for warmer conditions':'Below freezing: air drying cannot start; use fuelled smoking';}
 if(placeOnly)return null;
 const recordIssue=methodRecordWorkIssue(g,recipe,actor(g,b,undefined,unitId,deliveredHere&&(isCerealRecipe(recipe)&&b.type==='threshingFloor')),methodRecordWork);if(recordIssue)return recordIssue;
 if(!actor(g,b,undefined,unitId,deliveredHere&&(isCerealRecipe(recipe)&&b.type==='threshingFloor'))&&!remoteCollector(g,b,unitId)){const loaded=g.state.units.filter(u=>(unitId===undefined||u.id===unitId)&&u.team===b.team&&u.hp>0&&u.type==='worker'&&freeIfUnloaded(g,u));if(loaded.length)return loaded.some(u=>storeHasSpaceFor(g,u))?'Carriers are loaded: they unload at the store first, then an adult can carry the batch inputs':'Carriers are loaded and the material store is full; make room so they can unload';return 'Need an available empty-handed adult at a reachable camp or store to carry the batch inputs';}
 return null;
}
export function beginProduction(g:Game,recipe:ProductionRecipe,workplace:number,unitId?:number,deliveredHere=false,methodRecordWork?:MethodRecordWork){
 const issue=productionIssue(g,recipe,workplace,unitId,deliveredHere,methodRecordWork);if(issue){g.banner(issue,4);return false;}
 const b=g.state.buildings.find(b=>b.id===workplace)!,near=actor(g,b,undefined,unitId,deliveredHere&&(isCerealRecipe(recipe)&&b.type==='threshingFloor'),undefined,recipe),remote=near?null:remoteCollector(g,b,unitId,recipe),u=(near||remote!.u),r=PRODUCTION_RECIPES[recipe],s=state(g),stock=items(g,b.team),t=g.tribe(b.team);
 const p:ProductionProject={id:g.state.nextId,team:b.team,recipe,workplace,actorId:u.id,phase:remote?'collecting':'carrying',resumePhase:'carrying',progress:0,started:g.state.time,blockedReason:''};if(recipe==='sewLightClothes')p.singleCloth=true;if(remote)p.cacheAnchor=remote.spot;
 const priorOwner=commandOwnerBefore(g,u);
 releaseTreeWorker(g,u);
 if(!claimProductionOwnership(g,p)){p.blockedReason=productionOwnershipReason(g,p);releaseProductionOwnership(g,{...p,phase:'lost'});g.banner(p.blockedReason,4);return false;}
 const foodRole=u.foodRole===true&&(isCerealRecipe(recipe)||r.food>0||r.grain>0||!!r.outputs.flour);
 g.state.nextId++;g.interruptMission(u);if(foodRole)u.foodRole=true;
 for(const[k,n]of Object.entries(r.foodInputs)){if(!takeFoodLot(g,b.team,k as FoodKind,n!)){releaseProductionOwnership(g,{...p,phase:'lost'});return false;}s.metrics.foodInputsUsed??={};s.metrics.foodInputsUsed[k as FoodKind]=(s.metrics.foodInputsUsed[k as FoodKind]||0)+n!;}
 if(r.grain&&!takeFoodLot(g,b.team,'grain',r.grain)){releaseProductionOwnership(g,{...p,phase:'lost'});return false;}
 if(isCerealRecipe(recipe))cerealLedger(g);
 s.metrics.grainUsed=(s.metrics.grainUsed||0)+r.grain;noteRecipe(g,b,recipe);for(const[k,n]of Object.entries(r.inputs)){if(k==="ironMetal")t.iron-=n;else if(k==="copperMetal")t.copper-=n;else stock[k as ItemKind]=(stock[k as ItemKind]||0)-takeBatchInputs(g,b,k as ItemKind,n);add(s.metrics.consumed,k as ItemKind,n);}const chaffBefore=stock.chaff||0,strawBefore=stock.straw||0,residueHeat=acceptsMealResidues(recipe)?burnResidueFuel(g,b.team,r.wood):0,logs=Math.max(0,r.wood-residueHeat);if(logs>0)g.spend(b.team,{wood:Math.min(logs,Math.max(0,t.wood))});if(r.copper)t.copper-=r.copper;if(r.stone)t.stone-=r.stone;if(chaffBefore>(stock.chaff||0))add(s.metrics.consumed,'chaff',chaffBefore-(stock.chaff||0));if(strawBefore>(stock.straw||0))add(s.metrics.consumed,'straw',strawBefore-(stock.straw||0));if(t.survival)t.survival.waterLiters-=r.water;s.metrics.logsUsed+=logs;s.metrics.waterUsedLiters+=r.water;
 if(r.preservation==='charcoal'){p.charcoal=newCharcoalBatch();bindCharcoalLoad(u,p);}
 if(r.preservation==='brewing'){const stage=recipe==='sproutGrain'?'malt':recipe==='brewSmallBeer'?'smallBeer':'beer',origin=t.potteryOrigins?.find(o=>o.count>0);p.brewing=newBrewBatch(stage,origin?{...origin.origin}:undefined);if(origin)origin.count--;if(r.inputs.greenMalt)p.brewing.inputAgeSeconds=Math.max(0,g.state.time-(t.itemFreshness?.greenMalt??g.state.time));}
 if(r.preservation==='curds'){const origins=[];for(let i=0;i<CURD_RULES.vessels;i++){const origin=t.potteryOrigins?.find(o=>o.count>0);origins.push(origin?{...origin.origin}:null);if(origin)origin.count--;}p.curds=newCurdBatch(origins);}if(r.preservation==='dairy'){p.dairy=newDairyBatch();const origin=t.potteryOrigins?.find(o=>o.count>0);if(origin){origin.count--;p.dairy.vesselOrigin={...origin.origin};}}if(r.outputs.basket)p.basketOrigin=basketOrigin(g,b.team,b.id);if(dryingRecipe(r))p.drying=emptyDryingExposure();if(r.outputs.pottery)p.pottery={version:1,origin:potteryOrigin(g,b.team,b.id,(u.productionSkills?.[p.recipe]?.successfulBatches??0)),broken:(u.productionSkills?.[p.recipe]?.successfulBatches??0)>=8?0:(p.id+g.state.seed)%16===0?4:r.workplace==='hearth'?1:(p.id+g.state.seed)%4===0?1:0};
 if(methodRecordWork)startMethodRecordWork(g,p,u,methodRecordWork);s.projects.push(p);if(!u.profession){const skill=recipeSkill(recipe);if(skill)u.profession=skill;}u.productionProjectId=p.id;u.order='hold';u.target=null;u.node=null;u.jobLock=true;g.invalidateRoute(u);commandIssued(g,u,'production',p,priorOwner);return true;
}
export function pauseProduction(g:Game,u:Unit,cause:ProductionProject['pauseCause']='interrupted'){const p=g.state.production?.projects.find(p=>p.id===u.productionProjectId&&live(p));if(!p)return false;if(p.phase==='paused'){if(cause==='manual')p.pauseCause='manual';return true;}if(cause==='manual'||p.pauseCause!=='manual')p.pauseCause=cause;
 if(p.phase==='collecting'){p.phase='stored';p.resumePhase='carrying';p.actorId=null;u.productionProjectId=undefined;u.jobLock=false;p.blockedReason='Pickup paused; paid inputs remain at their physical cache';}
 else{p.resumePhase=p.phase as ProductionProject['resumePhase'];p.phase='paused';p.blockedReason=cause==='manual'?'Paused by you; Resume keeps the same paid progress and inputs':'Direct order paused paid work; use Unload batch at cache to free a loaded carrier';if(['working','ready'].includes(p.resumePhase)){p.actorId=null;u.productionProjectId=undefined;u.jobLock=false;}}
 state(g).metrics.interrupted++;claimProductionOwnership(g,p);return true;
}
export function pauseProductionProject(g:Game,id:number){const p=g.state.production?.projects.find(p=>p.id===id&&live(p));if(!p)return false;p.pauseCause='manual';if(p.phase==='paused'||p.phase==='stored')return true;if(p.actorId===null&&['curing','ready'].includes(p.phase)){p.resumePhase=p.phase as ProductionProject['resumePhase'];p.phase='paused';p.blockedReason=p.charcoal?'Pickup paused; the covered clamp keeps carbonising and cooling':p.dairy?'Pickup paused; fermentation and milk aging continue':'Pickup paused; weather and food aging continue';state(g).metrics.interrupted++;claimProductionOwnership(g,p);return true;}const u=g.state.units.find(u=>u.id===p.actorId);return !!u&&pauseProduction(g,u,'manual');}
/** Legacy saves used a blocker string instead of an explicit pause owner.
 * A failed retry can replace that string with a generic actor/route reason;
 * retain the proven interruption before attempting another transition. */
export function interruptedProduction(p:ProductionProject){return p.pauseCause==='interrupted'||p.pauseCause===undefined&&/^(Direct order paused paid work|Maker lost;|Pickup paused; paid inputs|Pickup adult lost;|Pickup route blocked;|No route to the workshop;|Need an available adult to collect the paid batch|Need an available adult with a route to the parked batch and workplace|The loaded batch remains with its original carrier;)/.test(p.blockedReason);}
/** Open on the walk grid, yet so close to a wall that a grown person is pushed off it: nobody ever gets there. */
const tightSpot=(g:Game,at:{x:number;z:number})=>g.state.buildings.some(b=>Math.abs(b.x-at.x)<b.w*.4+PINCH&&Math.abs(b.z-at.z)<b.d*.4+PINCH&&g.solidBuilding(b));
const PINCH=.65;
/** A load parked where something was built since, or where nobody can stand, is dragged to the nearest open ground: goods are never lost for good behind a wall. */
function dragAside(g:Game,p:ProductionProject,b:Building|undefined){
 const from=p.cacheAnchor??b??g.state.buildings.find(h=>h.team===p.team&&h.type==='townhall'&&h.hp>0);if(!from)return;const who=g.state.units.find(u=>u.team===p.team&&u.hp>0&&u.type==='worker'&&!u.boat&&g.walkable(u.x,u.z));
 for(let r=1;r<=24;r+=1.5)for(let i=0;i<12;i++){const a=i*Math.PI/6,x=from.x+Math.cos(a)*r,z=from.z+Math.sin(a)*r;if(g.walkable(x,z)&&!tightSpot(g,{x,z})&&(!who||g.workBoard.connected(g,who.x,who.z,x,z))){p.cacheAnchor={x,z,kind:'camp'};return;}}
}
export function resumeProduction(g:Game,id:number,unitId?:number):boolean{const p=g.state.production?.projects.find(p=>p.id===id&&(p.phase==='paused'||p.phase==='stored'));if(!p)return false;
 if(interruptedProduction(p))p.pauseCause='interrupted';
 const methodActor=methodRecordResumeActor(g,p,unitId);if(methodActor.issue)return false;unitId=methodActor.unitId;
 const r=PRODUCTION_RECIPES[p.recipe];
 let b=g.state.buildings.find(b=>b.id===p.workplace&&g.finished(b)&&b.team===p.team);
 // Only an unworked meal still carried or parked at a cache can change hearths.
 // Work already at a site, curing batches and personal method work stay there.
 const needsHearth=!b&&p.resumePhase==='carrying'&&p.progress===0&&!p.methodRecordWork&&
  r.workplace==='hearth'&&preparedFoodNeedsExpiry(r);
 if(!b&&!needsHearth&&!['returning','unloading'].includes(p.resumePhase)){p.blockedReason='The original workplace was destroyed or changed ownership';return false;}
 if(productionRecovery(p)&&!productionRecovery(p)!.waterPaid)return queueDairyVesselCleaning(g,id,unitId);
 if(p.resumePhase==='curing'){const next={...p,phase:'curing' as const};if(!claimProductionOwnership(g,next)){p.blockedReason=productionOwnershipReason(g,p);return false;}p.phase='curing';delete p.pauseCause;p.blockedReason='';return true;}
 if(p.phase==='stored'&&(!p.cacheAnchor||!g.walkable(p.cacheAnchor.x,p.cacheAnchor.z)||tightSpot(g,p.cacheAnchor)))dragAside(g,p,b);
 const stored=p.phase==='stored',anchor=p.cacheAnchor;
 if(stored&&(!anchor||!g.walkable(anchor.x,anchor.z))){
  p.blockedReason='The parked paid batch is blocked; clear access to its saved cache location';return false;
 }
 const canCollect=productionRecovery(p)?(u:Unit)=>cleanupAdult(g,u):stored&&anchor?(u:Unit)=>g.workBoard.connected(g,u.x,u.z,anchor.x,anchor.z):undefined;
 const retained=p.actorId===null?undefined:g.state.units.find(u=>u.id===p.actorId&&(unitId===undefined||u.id===unitId)&&u.team===p.team&&free(g,u,p.id));
 let u=retained;
 if(needsHearth){
  const from=anchor??retained;
  if(from){
   const hearths=g.state.buildings.filter(site=>site.type==='hearth'&&site.team===p.team&&g.finished(site))
    .sort((a,b)=>Math.hypot(a.x-from.x,a.z-from.z)-Math.hypot(b.x-from.x,b.z-from.z)||a.id-b.id);
   const canReassign=(maker:Unit)=>!maker.stationOnArrival&&!maker.playerTactical&&!maker.constructionQueue&&
    (!maker.jobLock||maker.productionProjectId===p.id)&&!maker.huntOnly&&
    ['idle','hold','gather'].includes(maker.order)&&(!canCollect||canCollect(maker));
   for(const site of hearths){
    if(occupiedProductionSlots(g,site)>=productionSlots(site))continue;
    let maker=retained;
    if(stored)maker=actor(g,site,p,unitId,false,canReassign);
    else if(!maker||!canReassign(maker)||!g.interactionSpot(maker,site))continue;
    if(!maker)continue;
    b=site;
    u=maker;
    break;
   }
  }
  if(!b){p.blockedReason='The paid meal needs a reachable hearth with a free slot';return false;}
 }else if(p.actorId===null&&b)u=actor(g,b,p,unitId,false,canCollect);
 if(!u){
  p.blockedReason=stored?'Need an available adult with a route to the parked batch and workplace':p.actorId===null?'Need an available adult to collect the paid batch':'The loaded batch remains with its original carrier; use Unload batch at cache or free that resident first';
  return false;
 }
 const priorOwner=commandOwnerBefore(g,u);
 const next={...p,workplace:b?.id??p.workplace,actorId:u.id,phase:productionRecovery(p)&&!productionRecovery(p)!.waterDelivered?'carrying' as const:stored?'collecting' as const:p.resumePhase};releaseTreeWorker(g,u);if(!claimProductionOwnership(g,next)){p.blockedReason=productionOwnershipReason(g,next);return false;}
 const foodRole=u.foodRole===true&&(isCerealRecipe(p.recipe)||productionFoodOutput(p)>0||r.grain>0||!!r.outputs.flour);
 g.interruptMission(u);if(foodRole)u.foodRole=true;p.actorId=u.id;p.phase=next.phase;p.workplace=next.workplace;if(needsHearth)p.requiresSupplyDelivery=true;if(productionRecovery(p))p.resumePhase=next.phase;delete p.pauseCause;p.blockedReason='';u.productionProjectId=p.id;u.order='hold';u.target=null;u.node=null;g.invalidateRoute(u);commandIssued(g,u,'production',p,priorOwner);return true;
}
/** Park committed inputs physically, never refund them into available stock. */
export function unloadProductionProject(g:Game,id:number){const p=g.state.production?.projects.find(p=>p.id===id&&live(p));if(!p)return false;if(productionRecovery(p)&&p.resumePhase!=='returning'&&p.phase!=='returning'){p.blockedReason='Cleanup water is carried to the original held vessel; pause keeps that parcel with its carrier';return false;}
 const phase=p.phase==='paused'?p.resumePhase:p.phase;if(phase==='returning'){if(p.phase==='paused')return resumeProduction(g,id);return true;}
 if(phase==='stored')return true;
 if(!['carrying','unloading'].includes(phase)||p.actorId===null){p.blockedReason='Only inputs carried by a living resident can be unloaded; work already at a site stays there';return false;}
 const u=g.state.units.find(u=>u.id===p.actorId&&u.hp>0&&u.team===p.team);if(!u){p.blockedReason='The original paid-load carrier is unavailable';return false;}
 if(!supplyDrops(g,p.team).some(drop=>supplyApproach(g,u,drop))){
  p.blockedReason='No reachable cache for the carried paid inputs';g.banner(p.blockedReason,4);return false;
 }
 const storageIssue=productionParkingStorageIssue(g,p,u);if(storageIssue){p.blockedReason=storageIssue;g.banner(p.blockedReason,4);return false;}
 const next={...p,phase:'unloading' as const,resumePhase:'unloading' as const};if(!claimProductionOwnership(g,next)){p.blockedReason=productionOwnershipReason(g,p);return false;}
 p.phase='unloading';p.resumePhase='unloading';p.pauseCause='manual';p.blockedReason='';u.order='hold';u.node=null;u.target=null;g.invalidateRoute(u);return true;
}
const noFoodOutputs:Partial<Record<FoodKind,number>>=Object.freeze({});
export function recipeFoodOutputs(r:ProductionRecipeSpec){return r.foodOutputs;}
/** Prepared meals keep aging while carried or paused, before pantry delivery.
 * Raw grain and nonfood crafts do not inherit a cooked-food lifetime. */
function preparedFoodNeedsExpiry(r:ProductionRecipeSpec){return r.preservation===null&&Object.entries(r.foodOutputs).some(([kind,n])=>kind!=='grain'&&(n||0)>0);}
/** Older paid tunics already took two cloth and a cord. Preserve that load
 * on resume, storage, delivery or loss without billing a second time. */
export function paidItemInputs(p:ProductionProject):ItemStock{
 return p.recipe==='sewLightClothes'&&!p.singleCloth?{cloth:2,cordage:1}:PRODUCTION_RECIPES[p.recipe].inputs;
}
export function productionRecovery(p:ProductionProject){return p.brewing?.recovery??p.curds?.recovery??p.dairy?.recovery;}
export function productionFoodOutputs(p:ProductionProject){return productionRecovery(p)?noFoodOutputs:p.curds?(p.curds.foodLots??noFoodOutputs):recipeFoodOutputs(PRODUCTION_RECIPES[p.recipe]);}
export function productionFoodOutput(p:ProductionProject){return Object.values(productionFoodOutputs(p)).reduce((n,v)=>n+(v||0),0);}
export function productionRemainingWork(p:ProductionProject){return Math.max(0,productionRecovery(p)?DAIRY_RULES.cleaningSeconds-productionRecovery(p)!.cleanedSeconds:p.curds?.foodReadyAt!==undefined?CURD_RULES.washSeconds-p.curds.washSeconds:PRODUCTION_RECIPES[p.recipe].workSeconds-p.progress);}
export function productionOutputs(p:ProductionProject):ItemStock{const r=PRODUCTION_RECIPES[p.recipe];return p.charcoal?(charcoalBatchReady(p.charcoal)?r.outputs:{}):p.brewing?{...(productionRecovery(p)?{}:r.outputs),pottery:1}:p.curds?{pottery:CURD_RULES.vessels,cloth:CURD_RULES.cloth}:p.dairy?{...r.outputs,pottery:1}:p.pottery?{pottery:Math.max(0,(r.outputs.pottery||0)-p.pottery.broken),potsherds:p.pottery.broken}:r.outputs;}
function tRestoreVesselOrigin(g:Game,team:number,origin:PotteryOrigin){const t=g.tribe(team);t.potteryOrigins??=[];const prior=t.potteryOrigins.find(o=>o.origin.team===origin.team&&o.origin.site===origin.site&&o.origin.style===origin.style);if(prior)prior.count++;else t.potteryOrigins.push({origin,count:1});}
function releaseMaker(g:Game,u:Unit,reason:string){u.productionProjectId=undefined;u.jobLock=u.foodRole===true;u.job=u.foodRole?'food':null;u.node=null;u.huntOnly=false;u.workCheckAt=0;u.order=u.team===0&&g.state.autoWorkEnabled===false&&!u.foodRole?'hold':'idle';u.workReason=reason;}
/** Does this ticket still belong to a job in hand, done by this very person? */
const holdsJob=(u:{id:number;productionProjectId?:number},projects:readonly ProductionProject[])=>projects.some(p=>p.id===u.productionProjectId&&p.actorId===u.id&&live(p));
/** Somebody left with a ticket for a job that is over stands waiting for ever, and no save with such a ticket can be read. They are let go. */
export function freeStrayMakers(g:Game){let n=0;const l=g.state.production?.projects??[];for(const u of g.state.units)if(u.productionProjectId!==undefined&&!holdsJob(u,l)){releaseMaker(g,u,'The job is done');g.invalidateRoute(u);n++;}return n;}
/** Runtime only: when a carrier first found no reachable cache. After the grace the goods are set down in place instead of standing forever. */
const noCacheSince=new Map<number,number>();const NO_CACHE_GRACE_SECONDS=12;
function finish(g:Game,p:ProductionProject,u:Unit,atFloor?:Building,delivered=false,foodDestination?:Building){const recordIssue=methodRecordDeliveryIssue(g,p,u);if(recordIssue){p.blockedReason=recordIssue;return false;}const seedIssue=cerealSeedCapacityIssue(g,p.team,p.recipe);if(seedIssue){p.blockedReason=seedIssue;return false;}const r=PRODUCTION_RECIPES[p.recipe],stock=items(g,p.team),s=state(g),outputs=productionOutputs(p);const storageIssue=productionOutputStorageIssue(g,p,u);if(storageIssue){p.blockedReason=storageIssue;return false;}if(outputs.paddedArmor&&!deliverProducedArmor(g,u,p.id)){p.blockedReason='Armor delivery needs its real reached cache';return false;}
 // Returning goods follow their batch owner even after a site-only handover.
 const workplace=g.state.buildings.find(b=>b.id===p.workplace&&b.team===p.team);
 for(const[k,n]of Object.entries(outputs)){if(k==='copperMetal'||k==='ironMetal'){g.tribe(p.team)[k==='copperMetal'?'copper':'iron']+=n;add(s.metrics.produced,k,n);continue;}if(k==='paddedArmor'){add(s.metrics.produced,k,n);continue;}if(k==='greenMalt'&&n>0){const t=g.tribe(p.team);t.itemFreshness??={};const readyAt=p.outputReadyAt??g.state.time;t.itemFreshness.greenMalt=(stock.greenMalt||0)>0?Math.min(t.itemFreshness.greenMalt??readyAt,readyAt):readyAt;}if(k==='roughGrain')mixStoredCerealAge(g.tribe(p.team),k,stock[k]||0,n,g.state.time);add(stock,k as ItemKind,delivered?n:n-bufferOutput(g,workplace,k,n));add(s.metrics.produced,k as ItemKind,n);}if(p.basketOrigin&&(outputs.basket||0)>0){const t=g.tribe(p.team);t.basketOrigins??=[];const existing=t.basketOrigins.find(o=>o.origin.team===p.basketOrigin!.team&&o.origin.site===p.basketOrigin!.site);if(existing)existing.count+=outputs.basket!;else t.basketOrigins.push({origin:p.basketOrigin,count:outputs.basket!});}if(p.pottery&&(outputs.pottery||0)>0){const t=g.tribe(p.team);t.potteryOrigins??=[];const existing=t.potteryOrigins.find(o=>o.origin.team===p.pottery!.origin.team&&o.origin.site===p.pottery!.origin.site&&o.origin.style===p.pottery!.origin.style);if(existing)existing.count+=outputs.pottery!;else t.potteryOrigins.push({origin:p.pottery.origin,count:outputs.pottery!});}if(p.curds)for(const origin of p.curds.vesselOrigins)if(origin)tRestoreVesselOrigin(g,p.team,origin);if(p.brewing?.vesselOrigin)tRestoreVesselOrigin(g,p.team,p.brewing.vesselOrigin);if(p.dairy?.vesselOrigin){const origin=p.dairy.vesselOrigin;tRestoreVesselOrigin(g,p.team,origin);}const edible=productionFoodOutput(p);const allFoodOutputs=productionFoodOutputs(p);const nutrition=(kind:string,n:number)=>(cooksFirst(g,p.team)&&['grain','fish'].includes(kind)?0:n*(FOOD_NOURISHMENT[kind as FoodKind]??1));const outputNutrition=Object.entries(allFoodOutputs).reduce((n,[kind,v])=>n+nutrition(kind,v??0),0),inputNutrition=Object.entries(r.foodInputs).reduce((n,[kind,v])=>n+nutrition(kind,v??0),nutrition('grain',r.grain));if((foodDestination||workplace)&&outputNutrition>inputNutrition)recordLocalFood(g,p.team,(foodDestination||workplace)!,outputNutrition-inputNutrition,'provisions',1);for(const [kind,amount] of Object.entries(allFoodOutputs))if(amount){receiveFood(g,p.team,amount,kind as FoodKind,'production');s.metrics.foodOutputsProduced??={};s.metrics.foodOutputsProduced[kind as FoodKind]=(s.metrics.foodOutputsProduced[kind as FoodKind]||0)+amount;}finishCerealBatch(g,p.team,p.recipe);s.metrics.edibleFoodProduced=(s.metrics.edibleFoodProduced||0)+edible;const practiceOutputs=p.dairy||p.curds||p.brewing?r.outputs:outputs;finishMethodRecordWork(g,p,u,productionPracticeUsefulOutput(p,practiceOutputs)>0);if(!productionRecovery(p)&&(!p.methodRecordWork||p.methodRecordWork.kind==='replicate')){const first=!(p as {practiceRecorded?:boolean}).practiceRecorded;recordProductionPractice(g,p,u,practiceOutputs);if(first&&(p as {practiceRecorded?:boolean}).practiceRecorded){const useful=productionPracticeUsefulOutput(p,practiceOutputs);
 if(useful>0)recordSettlementBatch(g,p.team,p.workplace,p.recipe,r.workSeconds);
 notifyProductionPractice(g,{team:p.team,recipe:p.recipe,makerId:u.id,outputs:practiceOutputs,useful,success:useful>0,project:p});}}p.phase='complete';delete p.requiresSupplyDelivery;releaseProductionOwnership(g,p);p.actorId=null;p.finished=g.state.time;p.blockedReason='';s.metrics.completed++;releaseMaker(g,u,'Processed batch delivered; ready for village work');if(!productionRecovery(p))emitProductionDelivery(g,p,u.id,outputs,productionFoodOutputs(p));if(atFloor&&startFloorCereal(g,atFloor,u,true,true))return true;
// A council cook who just reached the store can pick up another paid
// meal here before the work board sends them out gathering again.
if(isCerealRecipe(p.recipe)||r.outputs.flour||r.food>0&&councilNeedsMeals(g,p.team))reviewAutomaticFoodProcessing(g,p.team,u.id);return true;}
export function productionAI(g:Game,u:Unit,dt:number){if(u.productionProjectId===undefined)return false;const p=g.state.production?.projects.find(p=>p.id===u.productionProjectId&&p.actorId===u.id&&live(p));if(!p||p.phase==='paused')return false;if(!claimProductionOwnership(g,p)){p.blockedReason=productionOwnershipReason(g,p);u.workReason=p.blockedReason;return true;}const b=g.state.buildings.find(b=>b.id===p.workplace&&g.finished(b)&&b.team===p.team);if(!b&&!['returning','unloading','collecting'].includes(p.phase)){p.blockedReason='Workplace unavailable; paid work is paused';pauseProduction(g,u);return true;}const r=PRODUCTION_RECIPES[p.recipe];u.order='hold';
 if(p.phase==='collecting'){
  const anchor=p.cacheAnchor;
  const cacheReachable=anchor&&g.walkable(anchor.x,anchor.z)&&g.workBoard.connected(g,u.x,u.z,anchor.x,anchor.z);
  const atParcel=anchor&&Math.hypot(u.x-anchor.x,u.z-anchor.z)<=1;
  const workplaceBlocked=!b||(atParcel&&!g.interactionSpot(u,b));
  if(!cacheReachable||workplaceBlocked){
   const reason=workplaceBlocked?'No route to the workshop; the paid batch remains at its cache':
    'Pickup route blocked; the paid batch remains at its cache';
   const stored:ProductionProject={...p,actorId:null,phase:'stored',resumePhase:'carrying',blockedReason:reason};
   if(claimProductionOwnership(g,stored)){
    Object.assign(p,stored);
    releaseMaker(g,u,reason);
    g.invalidateRoute(u);
   }else{p.blockedReason=productionOwnershipReason(g,stored);u.workReason=p.blockedReason;}
   return true;
  }
  if(!atParcel&&Math.hypot(u.x-anchor.x,u.z-anchor.z)<6&&tightSpot(g,anchor)){dragAside(g,p,b);g.invalidateRoute(u);return true;}
  u.tx=anchor.x;u.tz=anchor.z;u.workReason='Walking to collect the same paid inputs at their saved cache';
  if(!atParcel){g.steer(u,dt);return true;}
  p.phase='carrying';p.resumePhase='carrying';p.cacheAnchor=undefined;delete p.cacheExposure;p.blockedReason='';
  claimProductionOwnership(g,p);g.invalidateRoute(u);return true;
 }
 if(p.phase==='unloading'){const overflow=storedItemUnits(g,p.team)+cachedProductionUnits(g,p.team)+cerealReservedMaterials(g,p.team,p.id)+paidInputStorageUnits(p)>itemCapacity(g,p.team)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits;const dest=supplyDrops(g,p.team).filter(drop=>!overflow||drop.kind!=='camp'&&drop.type==='warehouse').map(drop=>({drop,spot:supplyApproach(g,u,drop)})).filter(v=>v.spot).sort((a,b)=>Math.hypot(u.x-a.drop.x,u.z-a.drop.z)-Math.hypot(u.x-b.drop.x,u.z-b.drop.z))[0];if(!dest?.spot){p.blockedReason='No reachable real cache for the carried paid inputs';u.workReason=p.blockedReason;return true;}u.tx=dest.spot.x;u.tz=dest.spot.z;u.workReason='Unloading paid inputs at a real cache; they remain committed';if(!supplyReached(g,u,dest.drop,dest.spot)){g.steer(u,dt);return true;}const next:ProductionProject={...p,pauseCause:p.pauseCause??'interrupted',phase:'stored',resumePhase:'carrying',actorId:null,cacheAnchor:{x:u.x,z:u.z,kind:dest.drop.kind==='camp'?'camp':'building',...(dest.drop.kind==='camp'?{}:{id:dest.drop.id})}};if(!claimProductionOwnership(g,next)){p.blockedReason=productionOwnershipReason(g,p);u.workReason=p.blockedReason;return true;}Object.assign(p,next);if(overflow&&outsideFoodCache(g,p))p.cacheExposure??=0;p.blockedReason='Paid inputs parked at this cache; resume with a reachable adult without buying them again';releaseMaker(g,u,'Paid batch unloaded; ready for another task');g.invalidateRoute(u);return true;}
 if(p.phase==='returning'){const needsFlourSpace=!!r.outputs.flour&&storedItemUnits(g,p.team)+packedItemStorageUnits(productionOutputs(p))+cachedProductionUnits(g,p.team)+cerealReservedMaterials(g,p.team,p.id)>itemCapacity(g,p.team)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits;
 // Route a paid parcel straight to the export hall. Querying every other
 // cache first would discard the carrier’s cached approach on each step.
 // A new export instruction governs future batches. A winter parcel
 // already assigned to a carrier keeps its saved destination.
 const assignedWinter=isWarmExport(p.autoTownDelivery?.good);
 const shipment=b&&!needsFlourSpace?(
  (!assignedWinter&&p.team===0?townDestination(g,b,productionOutputs(p),paidItemInputs(p),productionFoodOutputs(p),r.foodInputs):undefined)??
  (r.outputs.skinClothes||r.outputs.woolCoat||r.outputs.leatherClothes||r.outputs.hideCoat?
   winterDelivery(g,b,u,p,r.outputs,AUTOMATIC_TOWN_FOOD.maxRange,AUTOMATIC_TOWN_FOOD.minReserve):
   automaticTownDestination(g,b,u,p,productionFoodOutputs(p),r.foodInputs))):undefined;
 const target=shipment&&supplyApproach(g,u,shipment.dest);
 const d=shipment&&target?{drop:shipment.dest,spot:target}:supplyDrops(g,p.team)
  .filter(drop=>!needsFlourSpace||drop.kind!=='camp'&&drop.type==='warehouse')
  .map(drop=>({drop,spot:supplyApproach(g,u,drop)})).filter(p=>p.spot)
  .sort((a,b)=>Math.hypot(u.x-a.drop.x,u.z-a.drop.z)-Math.hypot(u.x-b.drop.x,u.z-b.drop.z))[0];
 if(!d?.spot){p.blockedReason='No reachable cache for the finished goods';u.workReason=p.blockedReason;if(p.requiresSupplyDelivery)return true;const since=noCacheSince.get(p.id)??g.state.time;noCacheSince.set(p.id,since);if(g.state.time-since>=NO_CACHE_GRACE_SECONDS){noCacheSince.delete(p.id);if(finish(g,p,u)){if(p.team===0)g.banner('No reachable cache for the finished goods: they were set down where the carrier stood and added to the stores',5);return true;}}return true;}noCacheSince.delete(p.id);p.blockedReason='';u.tx=d.spot.x;u.tz=d.spot.z;u.workReason=shipment&&target?
  'Delivering '+shipment.quantity+' '+(townFoodGood(shipment.route.good)?FOOD_NAMES[shipment.route.good]:ITEM_NAMES[shipment.route.good])+' to '+(g.state.communities?.find(c=>c.hall===shipment.dest.id)?.name??'Hall '+shipment.dest.id):
  'Carrying '+r.name.toLowerCase()+' home';
 if(!supplyReached(g,u,d.drop,d.spot))g.steer(u,dt);
 else if(finish(g,p,u,undefined,true,shipment?.food&&target?shipment.dest:undefined)&&target&&shipment){
  shipment.route.delivered+=shipment.quantity;
  if(shipment.route===p.autoTownDelivery&&isWarmExport(shipment.route.good))receiveWinterDelivery(g,shipment.dest,u,p.autoTownDelivery,equipClothing);
 }
 return true;}
 if(productionRecovery(p)&&p.phase==='carrying'&&!productionRecovery(p)!.waterCollected){const cache=productionRecovery(p)!.waterCache;if(!cache||!g.walkable(cache.x,cache.z)||!g.workBoard.connected(g,u.x,u.z,cache.x,cache.z)){p.blockedReason='Paid cleaning water waits at its original cache; clear a real pickup route';return true;}u.tx=cache.x;u.tz=cache.z;u.workReason='Fetching the committed cleaning water from its real cache';if(Math.hypot(u.x-cache.x,u.z-cache.z)>1){g.steer(u,dt);return true;}productionRecovery(p)!.waterCollected=true;g.invalidateRoute(u);return true;}
 const reached=g.buildingWorkReached(u,b!);const spot=reached?null:g.interactionSpot(u,b!);if(!reached&&!spot){p.blockedReason='No reachable workplace entrance';u.workReason=p.blockedReason;return true;}p.blockedReason='';if(!reached){u.tx=spot!.x;u.tz=spot!.z;u.workReason=p.phase==='carrying'?'Carrying batch inputs to '+BUILDINGS[r.workplace].name.toLowerCase():'Returning to the paid batch';g.steer(u,dt);return true;}if(productionRecovery(p)&&p.phase!=='ready'){const recovery=productionRecovery(p)!;if(!recovery.waterPaid){pauseProduction(g,u,'manual');return true;}recovery.waterDelivered=true;p.phase='working';p.resumePhase='working';u.workReason='Cleaning the held vessel · '+Math.floor(recovery.cleanedSeconds/DAIRY_RULES.cleaningSeconds*100)+'%';recovery.cleanedSeconds=Math.min(DAIRY_RULES.cleaningSeconds,recovery.cleanedSeconds+craftingEffort(u,dt,b!));if(recovery.cleanedSeconds>=DAIRY_RULES.cleaningSeconds){p.phase='returning';p.resumePhase='returning';p.outputReadyAt=g.state.time;p.blockedReason='';claimProductionOwnership(g,p);g.invalidateRoute(u);}return true;}if(p.curds?.foodReadyAt!==undefined&&!productionRecovery(p)&&p.curds.washSeconds<CURD_RULES.washSeconds){p.phase='working';p.resumePhase='working';u.workReason='Sanitizing the actual curd vessels and cloth before return';p.curds.washSeconds=Math.min(CURD_RULES.washSeconds,p.curds.washSeconds+craftingEffort(u,dt,b!));if(p.curds.washSeconds>=CURD_RULES.washSeconds){p.phase='returning';p.resumePhase='returning';claimProductionOwnership(g,p);g.invalidateRoute(u);}return true;}if(p.phase==='ready'){p.phase='returning';p.resumePhase='returning';p.blockedReason='';claimProductionOwnership(g,p);g.invalidateRoute(u);return true;}p.phase='working';p.resumePhase='working';const cerealWeather=cerealWeatherIssue(g,p.recipe);if(cerealWeather){p.blockedReason=cerealWeather;u.workReason=cerealWeather;return true;}u.workReason=r.name+' · '+Math.floor(p.progress/r.workSeconds*100)+'%';settleAtWorkface(g,u,b!,dt);const before=p.progress;p.progress=Math.min(r.workSeconds,p.progress+craftingEffort(u,dt,b!)*productionPracticeRate(u,p.recipe)*recipeSkillStep(g,u,p.recipe,dt)*settlementCraftRate(g,b!,p.recipe)*millWorkRate(g,b)*gridWorkRate(g,b)*(1+wonderEffect(g.state,u.team,'knowledge')+bookPracticeBonus(g,u.team)));recordProductionPracticeWork(p,u,p.progress-before);if(p.progress>=r.workSeconds){materializeMethodRecord(g,p,u);if(p.team===0&&p.recipe.startsWith('threshCerealFloor')){finish(g,p,u,b);return true;}if(dryingRecipe(r)||r.preservation==='dairy'||r.preservation==='curds'||r.preservation==='brewing'||r.preservation==='charcoal'){p.phase='curing';p.resumePhase='curing';p.actorId=null;releaseMaker(g,u,r.preservation==='charcoal'?'Covered clamp loaded; carbonising and cooling hold its place, not this adult':r.preservation==='brewing'?'Grain vessel loaded; passive processing holds the vessel and slot, not this adult':r.preservation==='curds'?'Cloth strainer loaded; two vessels remain held during actual drainage':r.preservation==='dairy'?'Milk vessel prepared — passive fermentation continues without this adult':'Rack loaded — weather exposure continues without occupying this adult');}else{p.phase='returning';p.resumePhase='returning';if(r.preservation||preparedFoodNeedsExpiry(r))p.outputReadyAt=g.state.time;}p.blockedReason='';claimProductionOwnership(g,p);g.invalidateRoute(u);}return true;}
/** A live kill grants finite material potential once. Legacy dead carcasses are never backfilled. */
export function harvestAnimalMaterials(g:Game,u:Unit,c:{hides?:number;bones?:number;ivory?:number},room:number){if(!animalProcessingEnabled(g,u.team)||room<=0)return;u.itemCargo??={};for(const[k,field]of [['rawHide','hides'],['bone','bones'],['ivory','ivory']] as const){const n=Math.min(room,Math.max(0,c[field]||0));if(n){add(u.itemCargo,k,n);c[field]=(c[field]||0)-n;room-=n;}}}
export const floorCerealRecipes = {
 thresh:['threshCerealFloorBulk','threshCerealFloorDouble','threshCerealFloor'],
 winnow:['winnowCerealFloorBulk','winnowCerealFloorDouble','winnowCerealFloor'],
} as const;
export function startFloorCereal(g:Game,floor:Building,u:Unit,winnow:boolean,deliveredHere=false){
 const candidates=winnow?floorCerealRecipes.winnow:floorCerealRecipes.thresh;
 for(const recipe of candidates){
  if(!productionIssue(g,recipe,floor.id,u.id,deliveredHere))return beginProduction(g,recipe,floor.id,u.id,deliveredHere);
 }
 return false;
}
/** For a first look round only, counted once a step: whoever begins there is checked again at the bench. */
const slotsTaken=(g:Game)=>onceAStep(g,'slots',-1,()=>{const m=new Map<number,number>();visitOccupiedSlots(g,id=>{m.set(id,(m.get(id)??0)+1);});return m;});
export function availableThreshingFloor(g:Game,u:Unit){
 if(u.team!==0||(u.itemCargo?.grainSheaves||0)<CEREAL_RULES.rawBatch||u.carry>0||
    Object.entries(u.itemCargo||{}).some(([kind,n])=>kind!=='grainSheaves'&&n))return;
 if(storedItemUnits(g,u.team)+packedItemStorageUnits(u.itemCargo||{})+cachedProductionUnits(g,u.team)+cerealReservedMaterials(g,u.team)>itemCapacity(g,u.team)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits&&!canLeaveHarvestOutside(g,u))return;
 for(const floor of onceAStep(g,'floors',-1,()=>g.state.buildings.filter(b=>b.type==='threshingFloor')).filter(b=>b.team===u.team&&g.finished(b)&&(slotsTaken(g).get(b.id)??0)<productionSlots(b))
   .sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))){
  const spot=g.interactionSpot(u,floor);
  if(spot)return {floor,spot};
 }
}
export function deliverProductionCargo(g:Game,u:Unit,floor?:Building){
 if(floor&&(u.husbandryWork?.beddingUnits||0)>0)return false;
 const destination=floor??reachedSupplyDrop(g,u);
 if(!destination||floor&&(floor.team!==u.team||floor.type!=='threshingFloor'||!g.finished(floor)||!g.buildingWorkReached(u,floor)))return false;
 const stock=items(g,u.team),incoming=sum(u.itemCargo||{})+(u.rawHuntMeat?u.carry:0);if(incoming>0&&storedItemUnits(g,u.team)+(packedItemStorageUnits(u.itemCargo||{})+(u.rawHuntMeat?itemPackedLiters('rawMeat',u.carry)/INVENTORY_VOLUME_RULES.litersPerStorageUnit:0))+cachedProductionUnits(g,u.team)+cerealReservedMaterials(g,u.team)>itemCapacity(g,u.team)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits&&!canLeaveHarvestOutside(g,u)&&!canLeaveLooseMaterialsOutside(g,u)){u.workReason='Material cache full; keeping the carried materials';return false;}recordPenBeddingCargoReturn(g,u,u.itemCargo?.straw||0);recordCerealDelivery(g,u);if((u.itemCargo?.grainSheaves||0)>0)recordBasketDelivery(g,u,'food',u.itemCargo!.grainSheaves!);const fibre=u.itemCargo?.plantFibre||0;for(const[k,n]of Object.entries(u.itemCargo||{})){
 if(k==='grainSheaves'||k==='roughGrain')mixStoredCerealAge(g.tribe(u.team),k,stock[k]||0,n!,g.state.time);
 if(k==='copperMetal'||k==='ironMetal')g.tribe(u.team)[k==='copperMetal'?'copper':'iron']+=n!;else add(stock,k as ItemKind,n!);
}if(fibre){recordBasketDelivery(g,u,'fibre',fibre);recordFibreDelivery(g,u,fibre);}
 u.itemCargo=undefined;
 if(u.rawHuntMeat&&u.carryType==='food'&&u.carryFood==='meat'){
  add(stock,'rawMeat',u.carry);
  // This is a physical delivery. The pantry gets a food receipt after cooking.
  recordCargoDelivery(g,u,destination);
  u.carry=0;u.carryType=null;u.carryFood=undefined;u.rawHuntMeat=undefined;
  capRawMeatStock(g,u.team);capByproductStock(g,u.team);
 }
 forgetUnloadedCargoMark(g,u);
 return true;
}
export function equipClothing(g:Game,unitId:number,item:GarmentKind,team=0){const u=g.state.units.find(u=>u.id===unitId&&u.hp>0&&u.team===team&&!u.prisoner);if(u?.garmentRepair){g.banner('Finish or cancel the original garment repair first',3);return false;}if(!u||!atCache(g,u)){g.banner('Bring this resident to the cache to put on clothing',4);return false;}const stock=items(g,u.team);if(!GARMENT_KINDS.includes(item)||(stock[item]||0)<1){g.banner('Finish and deliver this garment first',4);return false;}if(u.garment&&u.garment.condition>0&&u.spareGarment&&u.spareGarment.condition>0){g.banner('One spare garment is already carried; swap the existing pair at the cache',4);return false;}if(u.garment&&u.garment.condition>0){if(u.spareGarment)add(state(g).metrics.lost,u.spareGarment.item,1);u.spareGarment=u.garment;}else if(u.garment)add(state(g).metrics.lost,u.garment.item,1);stock[item]=(stock[item]||0)-1;u.garment={item,condition:1};return true;}
export function swapClothing(g:Game,unitId:number,team=0){const u=g.state.units.find(u=>u.id===unitId&&u.hp>0&&u.team===team&&!u.prisoner);if(u?.garmentRepair){g.banner('Finish or cancel the original garment repair first',3);return false;}if(!u||!atCache(g,u)){g.banner('Return to a real camp or store to change garments',4);return false;}if(!u.garment||!u.spareGarment||u.spareGarment.condition<=0){g.banner('Carry one serviceable spare garment to change into',4);return false;}const worn=u.garment;u.garment=u.spareGarment;u.spareGarment=worn;return true;}
export const GARMENT_WARMTH:Readonly<Record<GarmentKind,number>>={
 lightClothes:TEXTILE_RULES.lightWarmthCelsius,
 skinClothes:PRODUCTION_RULES.skinWarmthCelsius,
 leatherClothes:PRODUCTION_RULES.leatherWarmthCelsius,
 hideCoat:TEXTILE_RULES.hideCoatWarmthCelsius,
 woolCoat:SHEEP_RULES.warmthCelsius,
};
export function clothingWarmth(u:Unit){
 return u.garment?Math.max(0,u.garment.condition)*GARMENT_WARMTH[u.garment.item]*garmentWetWarmthFactor(u.garment):0;
}
function loseProduction(g:Game,p:ProductionProject,reason:string,phase:ProductionProject['phase'],retainDairyVessel=false){
 if(retainDairyVessel&&(p.dairy||p.curds||p.brewing)&&!productionRecovery(p)&&['working','curing','ready'].includes(phase)&&g.state.buildings.some(b=>b.id===p.workplace&&b.team===p.team&&g.finished(b))){const s=state(g),r=PRODUCTION_RECIPES[p.recipe];if(phase==='ready'||p.curds?.foodReadyAt!==undefined){s.metrics.edibleFoodLost=(s.metrics.edibleFoodLost||0)+productionFoodOutput(p);s.metrics.foodOutputsLost??={};for(const[k,n]of Object.entries(productionFoodOutputs(p)))s.metrics.foodOutputsLost[k as FoodKind]=(s.metrics.foodOutputsLost[k as FoodKind]||0)+n!;}else{s.metrics.foodInputsLost??={};for(const[k,n]of Object.entries(r.foodInputs))s.metrics.foodInputsLost[k as FoodKind]=(s.metrics.foodInputsLost[k as FoodKind]||0)+n!;}if(p.brewing){if(phase==='ready'){for(const[k,n]of Object.entries(r.outputs))add(s.metrics.lost,k as ItemKind,n!);}else{s.metrics.grainLost=(s.metrics.grainLost||0)+r.grain;for(const[k,n]of Object.entries(r.inputs))if(k!=='pottery')add(s.metrics.lost,k as ItemKind,n!);}}const former=g.state.units.find(u=>u.id===p.actorId);if(former)releaseMaker(g,former,'Batch spoiled; the real vessel remains at the hearth');const recovery={version:1 as const,failedAt:g.state.time,reason,queued:false,waterPaid:false,waterDelivered:false,waterCollected:false,cleanedSeconds:0};if(p.brewing)p.brewing.recovery=recovery;else if(p.curds)p.curds.recovery=recovery;else p.dairy!.recovery=recovery;p.actorId=null;p.phase='paused';p.resumePhase='working';p.pauseCause='manual';p.blockedReason='Food lost; clean the held vessel with real water and work, then carry it back';claimProductionOwnership(g,p);return;}

 const s=state(g),r=PRODUCTION_RECIPES[p.recipe],output=['ready','returning'].includes(phase)||p.curds?.foodReadyAt!==undefined;if(output&&p.recipe.startsWith('winnowCereal'))cerealLedger(g).seedsLost+=CEREAL_RULES.cleanGrainPerBatch*cerealBatchScale(p.recipe)*CEREAL_RULES.seedFraction;p.phase='lost';p.blockedReason=reason;if(output&&!productionRecovery(p)){s.metrics.edibleFoodLost=(s.metrics.edibleFoodLost||0)+productionFoodOutput(p);s.metrics.foodOutputsLost??={};for(const[k,n]of Object.entries(productionFoodOutputs(p)))s.metrics.foodOutputsLost[k as FoodKind]=(s.metrics.foodOutputsLost[k as FoodKind]||0)+n!;}else if(!productionRecovery(p)){s.metrics.grainLost=(s.metrics.grainLost||0)+r.grain;s.metrics.foodInputsLost??={};for(const[k,n]of Object.entries(r.foodInputs))s.metrics.foodInputsLost[k as FoodKind]=(s.metrics.foodInputsLost[k as FoodKind]||0)+n!;}
 for(const[k,n]of Object.entries(output||productionRecovery(p)?productionOutputs(p):paidItemInputs(p)))add(s.metrics.lost,k as ItemKind,n!);releaseProductionOwnership(g,p);const former=g.state.units.find(a=>a.id===p.actorId);if(former?.productionProjectId===p.id){if(former.hp>0&&former.team===p.team){releaseMaker(g,former,'The paid batch was lost; ready for village work');g.invalidateRoute(former);}else former.productionProjectId=undefined;}p.actorId=null;
}
/** Intact hearths retain a dirty vessel; a second deliberate discard is terminal. */
export function discardDairyProject(g:Game,id:number){const p=g.state.production?.projects.find(p=>p.id===id&&p.team===0&&(p.dairy||p.curds||p.brewing)&&live(p));if(!p)return false;loseProduction(g,p,productionRecovery(p)?'Held vessel permanently discarded':'Food deliberately discarded; vessel needs cleaning',p.phase==='paused'?p.resumePhase:p.phase,!productionRecovery(p));return true;}
function cleanupAdult(g:Game,u:Unit){return (!u.jobLock||u.foodRole===true)&&(!u.foodRole||reserveSeconds(g,u.team)>=120);}
/** Explicit low-priority cleanup selects an available adult after urgent food work. */
export function queueDairyVesselCleaning(g:Game,id:number,unitId?:number):boolean{
 const p=g.state.production?.projects.find(p=>p.id===id&&p.team===0&&productionRecovery(p)&&live(p));if(!p||p.phase!=='paused')return false;
 const recovery=productionRecovery(p)!;if(recovery.waterPaid)return resumeProduction(g,id,unitId);recovery.queued=true;
 const b=g.state.buildings.find(b=>b.id===p.workplace&&b.team===p.team&&g.finished(b));if(!b){p.blockedReason='The original hearth and held vessel are unavailable';return false;}
 const water=g.tribe(p.team).survival;if(!water||water.waterLiters<DAIRY_RULES.cleaningWaterLiters){p.blockedReason='Vessel cleanup queued: collect two litres of real cleaning water';return true;}
 const urgent=reserveSeconds(g,p.team)<120&&(g.state.production?.projects||[]).some(q=>q.id!==p.id&&q.team===p.team&&live(q)&&productionFoodOutput(q)>0);if(urgent){p.blockedReason='Vessel cleanup queued below urgent edible meal work';return true;}
 const u=actor(g,b,p,unitId,false,u=>cleanupAdult(g,u));if(!u){p.blockedReason='Vessel cleanup queued: waiting for a free adult at a reachable cache';return true;}
 const pickup=supplyDrops(g,p.team).map(drop=>({spot:supplyApproach(g,u,drop)})).filter(p=>p.spot).sort((a,b)=>Math.hypot(u.x-a.spot!.x,u.z-a.spot!.z)-Math.hypot(u.x-b.spot!.x,u.z-b.spot!.z))[0]?.spot;if(!pickup){p.blockedReason='Vessel cleanup queued: no reachable real water cache';return true;}
 recovery.waterCache={x:pickup.x,z:pickup.z};recovery.waterCollected=false;recovery.waterPaid=true;recovery.queued=false;water.waterLiters-=DAIRY_RULES.cleaningWaterLiters;
 if(!resumeProduction(g,id,u.id)){water.waterLiters+=DAIRY_RULES.cleaningWaterLiters;recovery.waterPaid=false;recovery.queued=true;return true;}
 state(g).metrics.waterUsedLiters+=DAIRY_RULES.cleaningWaterLiters;return true;
}
export function tickProduction(g:Game,dt:number){const s=g.state.production||((g.state.cerealProcessing||g.state.tribes.some(t=>t.animalProcessingVersion===1)||g.state.buildings.some(b=>['hearth','dryrack','smokehouse'].includes(b.type)&&g.finished(b)))?state(g):undefined);if(!s)return;for(const t of g.state.tribes)if(t.items){
 const wet=['rain','storm','flood'].includes(g.state.weather);
 const outsideRate=wet?CEREAL_STORAGE_RULES.exposedWetLossPerSecond:CEREAL_STORAGE_RULES.exposedDryLossPerSecond;
 const exposed=(t.items.grainSheaves||t.items.roughGrain||t.items.flour)?exposedHarvestByKind(g,t.id):{};
 for(const kind of storedCerealKinds){
  const amount=t.items[kind]||0;
  if(amount<=0){if(t.itemFreshness)delete t.itemFreshness[kind];continue;}
  t.itemFreshness??={};
  const since=t.itemFreshness[kind]??=g.state.time;
  const rules=CEREAL_STORAGE_RULES[kind];
  const coveredSeconds=Math.max(0,Math.min(dt,g.state.time-since-rules.coveredGraceSeconds));
  const outside=Math.min(exposed[kind]||0,amount);
  const loss=outside*Math.min(1,dt*outsideRate)
   +(amount-outside)*Math.min(1,coveredSeconds*rules.coveredLossPerSecond);
  if(loss>0){t.items[kind]=amount-loss;add(s.metrics.spoiled,kind,loss);}
 }
const exposedFlour=Math.min(exposed.flour||0,t.items.flour||0);if(exposedFlour>0){const loss=exposedFlour*Math.min(1,dt*outsideRate);t.items.flour=Math.max(0,(t.items.flour||0)-loss);add(s.metrics.spoiled,'flour',loss);}
const n=(t.items.rawMeat||0)*Math.min(1,PRODUCTION_RULES.rawMeatSpoilPerSecond*dt);t.items.rawMeat=Math.max(0,(t.items.rawMeat||0)-n);add(s.metrics.spoiled,'rawMeat',n);for(const[k,life]of [['greenMalt',BREWING_RULES.maltLifetimeSeconds],['flour',PRODUCTION_RULES.flourLifetimeSeconds],['rawHide',PRODUCTION_RULES.rawHideLifetimeSeconds],['cleanHide',PRODUCTION_RULES.cleanHideLifetimeSeconds]] as const){if((t.items[k]||0)>0){t.itemFreshness??={};t.itemFreshness[k]??=g.state.time;if(g.state.time-t.itemFreshness[k]!>=life&&(k==='rawHide'||k==='cleanHide')&&saltHides(g,t.id,t.items[k]!))t.itemFreshness[k]=g.state.time;else if(g.state.time-t.itemFreshness[k]!>=life){add(s.metrics.spoiled,k,t.items[k]!);t.items[k]=0;delete t.itemFreshness[k];}}else if(t.itemFreshness)delete t.itemFreshness[k];}}for(const u of g.state.units){if(u.garment)u.garment.condition=Math.max(0,u.garment.condition-dt/PRODUCTION_RULES.garmentLifeSeconds);if(u.hp<=0&&u.garment){add(s.metrics.lost,u.garment.item,1);u.garment=undefined;}if(u.hp<=0&&u.spareGarment){add(s.metrics.lost,u.spareGarment.item,1);u.spareGarment=undefined;}if(u.hp<=0&&u.itemCargo){dropTradeCargoItems(g,u);recordCerealCargoLoss(g,u);for(const[k,n]of Object.entries(u.itemCargo||{}) as [ItemKind,number][]){if(u.tradeCargoPending&&PARCEL_ITEMS.includes(k))continue;add(s.metrics.lost,k,n);delete u.itemCargo![k];}if(!Object.values(u.itemCargo||{}).some(n=>(n||0)>0))u.itemCargo=undefined;}}
 for(const p of s.projects){
  if(!live(p))continue;const u=g.state.units.find(u=>u.id===p.actorId&&u.hp>0&&u.team===p.team),b=g.state.buildings.find(b=>b.id===p.workplace&&g.finished(b)&&b.team===p.team),phase=p.phase==='paused'?p.resumePhase:p.phase,r=PRODUCTION_RECIPES[p.recipe],input=r.inputs,finished=['ready','returning'].includes(phase)||p.curds?.foodReadyAt!==undefined,atWorkplace=['working','curing','ready'].includes(phase);
  if(['stored','collecting'].includes(phase)&&outsideFoodCache(g,p)&&(p.cacheExposure!==undefined||storedItemUnits(g,p.team)+cachedProductionUnits(g,p.team)+cerealReservedMaterials(g,p.team)>itemCapacity(g,p.team)+INVENTORY_VOLUME_RULES.comparisonEpsilonUnits)){const wet=['rain','storm','flood'].includes(g.state.weather);p.cacheExposure=Math.min(1,(p.cacheExposure||0)+Math.max(0,dt)*(wet?CEREAL_STORAGE_RULES.exposedWetLossPerSecond:CEREAL_STORAGE_RULES.exposedDryLossPerSecond));if(p.cacheExposure>=1){loseProduction(g,p,'The paid food parcel spoiled while exposed outside its warehouse',phase);continue;}}
  if(productionRecovery(p)&&!b&&!['returning','unloading'].includes(phase)){loseProduction(g,p,'The original hearth and dirty vessel were destroyed',phase);continue;}
  if(productionRecovery(p)&&phase==='carrying'&&p.actorId!==null&&!u){const former=g.state.units.find(a=>a.id===p.actorId);if(former)former.productionProjectId=undefined;p.actorId=null;p.phase='paused';p.resumePhase='working';p.pauseCause='manual';if(productionRecovery(p)!.waterCollected){productionRecovery(p)!.waterPaid=false;productionRecovery(p)!.waterCache=undefined;}productionRecovery(p)!.waterCollected=false;productionRecovery(p)!.waterDelivered=false;productionRecovery(p)!.queued=false;p.blockedReason='Cleaning adult lost; held vessel and any uncollected water remain at their physical locations';claimProductionOwnership(g,p);continue;}
  // Historic carried meals have no completion timestamp. Give them a full
  // remaining lifetime on their first tick instead of expiring them on load.
  if(finished&&preparedFoodNeedsExpiry(r)&&p.outputReadyAt===undefined)p.outputReadyAt=g.state.time;
  const rawLife=p.brewing?BREWING_RULES.stages[p.brewing.stage].rawLifetimeSeconds:r.preservation==='curds'?CURD_RULES.rawLifetimeSeconds:r.preservation==='dairy'?DAIRY_RULES.rawBatchLifetimeSeconds:r.preservation==='clay'||r.preservation==='charcoal'?Infinity:r.preservation?PRESERVATION_RULES.rawBatchLifetimeSeconds:input.rawMeat?240:input.rawHide?900:input.cleanHide?1800:input.flour?PRODUCTION_RULES.flourLifetimeSeconds:r.grain?7200:Infinity;
  const expired=!productionRecovery(p)&&((p.brewing&&input.greenMalt&&p.progress<r.workSeconds&&g.state.time-p.started+(p.brewing.inputAgeSeconds||0)>=BREWING_RULES.maltLifetimeSeconds)|| (finished?(!!r.preservation||preparedFoodNeedsExpiry(r))&&r.preservation!=='clay'&&r.preservation!=='charcoal'&&p.outputReadyAt!==undefined&&g.state.time-p.outputReadyAt>(p.brewing?BREWING_RULES.stages[p.brewing.stage].finishedLifetimeSeconds:r.preservation==='curds'?CURD_RULES.finishedLifetimeSeconds:r.preservation==='dairy'?DAIRY_RULES.finishedBatchLifetimeSeconds:PRESERVATION_RULES.finishedBatchLifetimeSeconds):g.state.time-p.started>rawLife));
  if(expired||!b&&atWorkplace||!u&&p.actorId!==null&&!atWorkplace&&phase!=='collecting'){loseProduction(g,p,expired?'Perishable paid food or materials spoiled before delivery':!b?'The workplace and paid batch were lost':'The carrier and paid load were lost',phase,expired&&atWorkplace);continue;}
  if(!u&&p.actorId!==null&&phase==='collecting'){const former=g.state.units.find(a=>a.id===p.actorId);if(former)former.productionProjectId=undefined;p.actorId=null;p.phase='stored';p.resumePhase='carrying';if(p.pauseCause!=='manual')p.pauseCause='interrupted';p.blockedReason='Pickup adult lost; the paid inputs remain at their physical cache';claimProductionOwnership(g,p);continue;}
  if(!u&&p.actorId!==null){const former=g.state.units.find(a=>a.id===p.actorId);if(former)former.productionProjectId=undefined;p.actorId=null;p.phase=phase==='ready'?'ready':'paused';p.resumePhase=phase==='ready'?'ready':'working';if(p.phase==='paused'&&p.pauseCause!=='manual')p.pauseCause='interrupted';p.blockedReason=phase==='ready'?'Pickup carrier unavailable; the finished batch remains at the workplace':'Maker lost; the paid materials remain at the workplace';}
  if(productionRecovery(p)?.queued&&p.phase==='paused'&&!productionRecovery(p)!.waterPaid&&g.state.time>=(p.pickupReviewAt||0)){p.pickupReviewAt=g.state.time+DAIRY_RULES.recoveryReviewSeconds;queueDairyVesselCleaning(g,p.id);}
  if(p.curds&&!productionRecovery(p)&&p.curds.foodReadyAt!==undefined){const climate=climateAt(g,b?.x??u?.x??0,b?.z??u?.z??0),loss=spoilCurdFoods(p.curds,dt,Math.max(.12,Math.min(2.8,Math.pow(2,(climate.temperature-12)/12)*(.65+climate.humidity*.7))));s.metrics.foodOutputsLost??={};for(const[k,n]of Object.entries(loss)){s.metrics.foodOutputsLost[k as FoodKind]=(s.metrics.foodOutputsLost[k as FoodKind]||0)+n;s.metrics.edibleFoodLost=(s.metrics.edibleFoodLost||0)+n;}}
  if(phase==='curing'&&b&&p.charcoal){const result=advanceCharcoalBatch(p.charcoal,dt);p.blockedReason=(p.phase==='paused'?'Pickup paused · ':'')+result.reason;if(result.ready){p.outputReadyAt=g.state.time;if(p.phase==='paused')p.resumePhase='ready';else p.phase='ready';p.blockedReason='Cooled charcoal is ready; an adult must collect and carry it to storage';}}
  if(phase==='curing'&&b&&p.curds&&!productionRecovery(p)){const climate=climateAt(g,b.x,b.z),result=advanceCurdDrain(p.curds,dt,g.state.time,climate.temperature,['rain','storm','flood'].includes(g.state.weather));p.blockedReason=(p.phase==='paused'?'Pickup paused · ':'')+result.reason;if(result.lost){loseProduction(g,p,'The cultured curd spoiled before draining finished','curing',true);continue;}if(result.ready){p.outputReadyAt=g.state.time;if(p.phase==='paused')p.resumePhase='ready';else p.phase='ready';p.blockedReason='Curd and captured whey need physical pickup and tool sanitation';}}
  if(phase==='curing'&&b&&p.brewing&&!productionRecovery(p)){const result=advanceBrewBatch(p.brewing,dt,climateAt(g,b.x,b.z).temperature);p.blockedReason=(p.phase==='paused'?'Pickup paused · ':'')+result.reason;if(result.lost){loseProduction(g,p,'The held grain batch spoiled from prolonged heat','curing',true);continue;}if(result.ready){p.outputReadyAt=g.state.time;if(p.phase==='paused')p.resumePhase='ready';else p.phase='ready';p.blockedReason='Processed grain is ready; collect it and the same vessel';}}
  if(phase==='curing'&&b&&p.dairy&&!productionRecovery(p)){const result=advanceDairy(g,b,p.dairy,dt);p.blockedReason=(p.phase==='paused'?'Pickup paused · ':'')+result.reason;if(result.lost){loseProduction(g,p,'The held milk spoiled from prolonged heat','curing',true);continue;}if(result.ready){p.outputReadyAt=g.state.time;if(p.phase==='paused')p.resumePhase='ready';else p.phase='ready';p.blockedReason='Fermented milk is ready; an adult must collect the food and its vessel';}}
  if(phase==='curing'&&b&&p.drying){const wet=p.drying.wetSeconds,result=r.preservation==='clay'?advanceClayDrying(g,b,p.drying,dt,r.exposureSeconds):advanceDrying(g,b,p.drying,dt,r.exposureSeconds);s.metrics.dryingExposureSeconds=(s.metrics.dryingExposureSeconds||0)+Math.max(0,dt);s.metrics.wetExposureSeconds=(s.metrics.wetExposureSeconds||0)+p.drying.wetSeconds-wet;p.blockedReason=(p.phase==='paused'?'Pickup paused · ':'')+result.reason;if(result.lost){loseProduction(g,p,r.preservation==='clay'?'Greenware was damaged by prolonged wet exposure':'Loaded food spoiled after prolonged wet exposure','curing');continue;}if(result.ready){p.outputReadyAt=g.state.time;if(p.phase==='paused')p.resumePhase='ready';else p.phase='ready';p.blockedReason=r.preservation==='clay'?'Dried ware is ready; an adult must collect and carry it to storage':'Dried food is ready; an adult must collect and carry it to storage';}}
  if(p.phase==='ready'&&p.actorId===null&&b&&g.state.time>=(p.pickupReviewAt||0)){p.pickupReviewAt=g.state.time+PRESERVATION_RULES.pickupReviewSeconds;p.resumePhase='ready';const carrier=actor(g,b,p,undefined,false,person=>!person.jobLock||person.foodRole===true&&!person.huntOnly&&productionFoodOutput(p)>0);if(!carrier){p.blockedReason='The processed batch is ready; need an available adult with a route to collect it';continue;}releaseTreeWorker(g,carrier);if(!claimProductionOwnership(g,{...p,actorId:carrier.id})){p.blockedReason=productionOwnershipReason(g,p);continue;}const foodRole=carrier.foodRole===true&&productionFoodOutput(p)>0;g.interruptMission(carrier);if(foodRole)carrier.foodRole=true;p.actorId=carrier.id;carrier.productionProjectId=p.id;carrier.order='hold';carrier.target=null;carrier.node=null;g.invalidateRoute(carrier);p.blockedReason='';}
  if(live(p)&&!claimProductionOwnership(g,p))p.blockedReason=productionOwnershipReason(g,p);
 }
 unloadIdleCarriers(g);tickBuildingStores(g);
 const done=s.projects.filter(p=>!live(p));if(done.length>PRODUCTION_RULES.retainedFinishedProjects){freeStrayMakers(g);const remove=new Set(done.slice(0,done.length-PRODUCTION_RULES.retainedFinishedProjects).map(p=>p.id));s.projects=s.projects.filter(p=>!remove.has(p.id));}
}
export function productionStatus(g:Game,team=0){return {enabled:productionEnabled(g,team),items:g.tribe(team).items||{},capacity:itemCapacity(g,team),reserved:cerealReservedMaterials(g,team),worn:g.state.units.filter(u=>u.team===team&&u.hp>0&&u.garment&&u.garment.condition>0).length,projects:g.state.production?.projects.filter(p=>p.team===team&&live(p))||[],metrics:g.state.production?.metrics};}
function materialCargoValid(u:Unit){const total=sum(u.itemCargo||{}),sheaves=u.itemCargo?.grainSheaves||0;if(total<=40)return true;if(!(sheaves>0)||total-sheaves>40||u.haulage!==undefined&&!['sled','canoe','pack','cart'].includes(u.haulage))return false;return total<=Math.max(40,carryingCapacity(u,'food',true))+1e-8;}
/** Whoever is called to arms puts the basket down and still holds the sheaves that were in it. What is too much for bare arms goes to the stores of his people: one overfull load must not make the work of everybody unreadable. */
export function mendMaterialCargo(s:GameState){if(!Array.isArray(s.units)||!Array.isArray(s.tribes))return;for(const u of s.units){const c=u?.itemCargo as Record<string,number>|undefined;if(!c||typeof c!=='object'||Object.values(c).some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0)||materialCargoValid(u))continue;
 const items=((s.tribes[u.team]??{items:{}}).items??={}) as Record<string,number>,room=c.grainSheaves>0&&(u.haulage===undefined||['sled','canoe','pack','cart'].includes(u.haulage))?Math.max(40,carryingCapacity(u,'food',true)):40;let over=sum(c)-room;
 for(const k of ['grainSheaves',...Object.keys(c)]){const n=Math.min(over,c[k]||0);if(!(n>0))continue;c[k]-=n;over-=n;items[k]=(items[k]||0)+n;if(c[k]<=1e-9)delete c[k];}}}
export function validProductionState(s:GameState){const num=(n:unknown,max=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max,stock=(o:any,max=1e9)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.entries(o).every(([k,n])=>ITEM_KINDS.includes(k as ItemKind)&&num(n,max));for(const t of s.tribes){if(t.animalProcessingVersion!==undefined&&t.animalProcessingVersion!==1)return false;if(t.copperMetallurgyVersion!==undefined&&t.copperMetallurgyVersion!==1)return false;if(t.items!==undefined&&(!stock(t.items,1e12)||(t.items.paddedArmor||0)>0))return false;if(t.itemFreshness!==undefined&&(!t.itemFreshness||typeof t.itemFreshness!=='object'||Object.entries(t.itemFreshness).some(([k,n])=>!['flour','rawHide','cleanHide','greenMalt',...storedCerealKinds].includes(k)||!num(n,s.time))))return false;}for(const u of s.units){if(u.spareGarment!==undefined&&(!(u.garment||u.garmentRepair?.sourceSlot==='worn')||!validGarment(u.spareGarment)))return false;if(u.garment!==undefined&&!validGarment(u.garment))return false;if(u.itemCargo!==undefined&&(!stock(u.itemCargo)||!materialCargoValid(u)||(u.itemCargo.paddedArmor||0)>0)||u.rawHuntMeat!==undefined&&u.rawHuntMeat!==true)return false;}
 const v=s.production;if(!v)return !s.units.some(u=>u.productionProjectId!==undefined);if(v.version!==1||!Array.isArray(v.projects)||v.projects.length>PRODUCTION_RULES.maximumProjects+PRODUCTION_RULES.retainedFinishedProjects||!v.metrics||!['consumed','produced','spoiled','lost'].every(k=>stock((v.metrics as any)[k]))||!['logsUsed','waterUsedLiters','completed','interrupted'].every(k=>num((v.metrics as any)[k])))return false;if(!['grainUsed','grainLost','edibleFoodProduced','edibleFoodLost'].every(k=>(v.metrics as any)[k]===undefined||num((v.metrics as any)[k])))return false;for(const name of ['foodInputsUsed','foodInputsLost','foodOutputsProduced','foodOutputsLost'] as const){const lots=v.metrics[name];if(lots!==undefined&&(!lots||typeof lots!=='object'||Array.isArray(lots)||Object.entries(lots).some(([k,n])=>!FOOD_KINDS.includes(k as FoodKind)||!num(n))))return false;}if(!['dryingExposureSeconds','wetExposureSeconds'].every(k=>(v.metrics as any)[k]===undefined||num((v.metrics as any)[k])))return false;const ids=new Set<number>();for(const p of v.projects){if(!p||!Number.isSafeInteger(p.id)||p.id<1||p.id>=s.nextId||ids.has(p.id)||!Number.isInteger(p.team)||!s.tribes[p.team]||!Object.hasOwn(PRODUCTION_RECIPES,p.recipe)||!['carrying','working','curing','ready','returning','collecting','unloading','stored','paused','complete','lost'].includes(p.phase)||!['carrying','working','curing','ready','returning','collecting','unloading'].includes(p.resumePhase)||!num(p.progress,PRODUCTION_RECIPES[p.recipe].workSeconds)||!num(p.started,s.time)||p.finished!==undefined&&!num(p.finished,s.time)||typeof p.blockedReason!=='string'||p.blockedReason.length>400||p.requiresSupplyDelivery!==undefined&&p.requiresSupplyDelivery!==true||p.pauseCause!==undefined&&!['manual','interrupted'].includes(p.pauseCause)||p.cacheExposure!==undefined&&!num(p.cacheExposure,1)||!Number.isSafeInteger(p.workplace)||p.workplace<1||p.workplace>=s.nextId)return false;if(p.pottery!==undefined&&(p.pottery.version!==1||!validPotteryOrigin(p.pottery.origin)||!Number.isInteger(p.pottery.broken)||p.pottery.broken<0||p.pottery.broken>4||!PRODUCTION_RECIPES[p.recipe].outputs.pottery))return false;if(p.singleCloth!==undefined&&(p.singleCloth!==true||p.recipe!=='sewLightClothes'))return false;if(PRODUCTION_RECIPES[p.recipe].outputs.pottery&&!p.pottery)return false;if(!validHandoverProvenance(s,p,'productionIds'))return false;const r=PRODUCTION_RECIPES[p.recipe],phase=p.phase==='paused'?p.resumePhase:p.phase;if(p.charcoal!==undefined&&(r.preservation!=='charcoal'||!validCharcoalBatch(p.charcoal,s.time-p.started))||r.preservation==='charcoal'&&!p.charcoal)return false;if(p.charcoal&&(p.charcoal.elapsedSeconds>0&&(p.progress<r.workSeconds||p.phase!=='lost'&&!['curing','ready','returning','complete'].includes(phase))||['ready','returning','complete'].includes(phase)&&(!charcoalBatchReady(p.charcoal)||p.outputReadyAt===undefined)||p.outputReadyAt!==undefined&&(!charcoalBatchReady(p.charcoal)||p.outputReadyAt-p.started+1e-6<p.charcoal.elapsedSeconds)))return false;if(p.basketOrigin!==undefined&&(!r.outputs.basket||!validPotteryOrigin(p.basketOrigin)||p.basketOrigin.team!==(p.originTeam??p.team)||p.basketOrigin.site!==p.workplace)||r.outputs.basket&&!p.basketOrigin)return false;if(p.pottery&&(p.pottery.origin.team!==(p.originTeam??p.team)||p.pottery.origin.site!==p.workplace||['returning','complete'].includes(phase)&&p.progress<r.workSeconds))return false;if(p.curds!==undefined&&(r.preservation!=='curds'||!validCurdBatch(p.curds,s.time,p.started,validPotteryOrigin,validDairyRecovery))||r.preservation==='curds'&&!p.curds)return false;if(p.curds){const c=p.curds,recovery=productionRecovery(p);if((c.elapsedSeconds>0||c.foodReadyAt!==undefined)&&p.progress<r.workSeconds)return false;if(!recovery&&c.foodReadyAt!==undefined&&(!['working','ready','returning','complete','lost'].includes(phase)||phase==='ready'&&c.washSeconds!==0||phase==='working'&&c.washSeconds>=CURD_RULES.washSeconds))return false;}if(p.curds&&!productionRecovery(p)&&['ready','returning','complete'].includes(phase)&&p.curds.foodReadyAt===undefined||p.curds&&!productionRecovery(p)&&['returning','complete'].includes(phase)&&p.curds.washSeconds<CURD_RULES.washSeconds||p.curds&&productionRecovery(p)&&['returning','complete'].includes(phase)&&(!productionRecovery(p)!.waterPaid||productionRecovery(p)!.cleanedSeconds<DAIRY_RULES.cleaningSeconds))return false;if(p.brewing!==undefined&&(r.preservation!=='brewing'||!validBrewBatch(p.brewing,s.time-p.started,validPotteryOrigin,validDairyRecovery))||r.preservation==='brewing'&&!p.brewing)return false;if(p.brewing){const b=p.brewing,recovery=productionRecovery(p),stage=p.recipe==='sproutGrain'?'malt':p.recipe==='brewSmallBeer'?'smallBeer':'beer';if(!recovery&&p.phase!=='lost'&&b.hotSeconds>=BREWING_RULES.hotLossSeconds)return false;if(b.stage!==stage||b.elapsedSeconds>0&&p.progress<r.workSeconds||recovery&&(recovery.failedAt<p.started||recovery.failedAt>s.time))return false;if(['ready','returning','complete'].includes(phase)&&((recovery?(!recovery.waterPaid||recovery.cleanedSeconds<DAIRY_RULES.cleaningSeconds):b.exposureSeconds<r.exposureSeconds)||p.outputReadyAt===undefined))return false;}
if(p.dairy!==undefined&&(r.preservation!=='dairy'||!validDairyBatch(p.dairy,s.time-p.started)||productionRecovery(p)!==undefined&&(productionRecovery(p)!.failedAt<p.started||productionRecovery(p)!.failedAt>s.time)||p.dairy.vesselOrigin!==undefined&&!validPotteryOrigin(p.dairy.vesselOrigin))||r.preservation==='dairy'&&!p.dairy||p.dairy&&['ready','returning','complete'].includes(phase)&&((productionRecovery(p)?(!productionRecovery(p)!.waterPaid||productionRecovery(p)!.cleanedSeconds<DAIRY_RULES.cleaningSeconds):p.dairy.fermentSeconds<DAIRY_RULES.fermentSeconds)||p.outputReadyAt===undefined))return false;if(p.drying!==undefined&&(!dryingRecipe(r)||!validDryingExposure(p.drying,r.exposureSeconds))||dryingRecipe(r)&&p.drying===undefined||['curing','ready'].includes(phase)&&(!(dryingRecipe(r)||r.preservation==='dairy'||r.preservation==='curds'||r.preservation==='brewing'||r.preservation==='charcoal')||p.progress<r.workSeconds)||p.phase==='curing'&&p.actorId!==null||p.outputReadyAt!==undefined&&(!num(p.outputReadyAt,s.time)||p.outputReadyAt<p.started)||p.pickupReviewAt!==undefined&&!num(p.pickupReviewAt,s.time+2)||r.preservation&&['ready','returning'].includes(phase)&&p.outputReadyAt===undefined)return false;if(dryingRecipe(r)&&['ready','returning','complete'].includes(phase)&&(p.drying!.drySeconds<r.exposureSeconds||p.outputReadyAt===undefined)||r.preservation&&['returning','complete'].includes(phase)&&(!productionRecovery(p)&&p.progress<r.workSeconds||p.outputReadyAt===undefined))return false;if(p.practiceRecorded!==undefined&&(p.practiceRecorded!==true||p.phase!=='complete'))return false;if(p.practiceWorkers!==undefined&&(!Array.isArray(p.practiceWorkers)||p.practiceWorkers.length>32||new Set(p.practiceWorkers.map(w=>w.id)).size!==p.practiceWorkers.length||p.practiceWorkers.some(w=>!Number.isSafeInteger(w.id)||w.id<1||w.id>=s.nextId||!num(w.work,r.workSeconds))||p.practiceWorkers.reduce((n,w)=>n+w.work,0)>p.progress+1e-6))return false;if(p.cacheAnchor!==undefined&&(!p.cacheAnchor||!['camp','building'].includes(p.cacheAnchor.kind)||![p.cacheAnchor.x,p.cacheAnchor.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=(s.worldOptions?.size||1040)/2+32)||p.cacheAnchor.id!==undefined&&(!Number.isSafeInteger(p.cacheAnchor.id)||p.cacheAnchor.id<1||p.cacheAnchor.id>=s.nextId)))return false;if(['stored','collecting'].includes(phase)&&!p.cacheAnchor||p.phase==='stored'&&p.actorId!==null)return false;ids.add(p.id);if(p.actorId!==null&&(!Number.isSafeInteger(p.actorId)||!s.units.some(u=>u.id===p.actorId&&u.team===p.team&&u.productionProjectId===p.id)))return false;if(live(p)&&p.actorId===null&&!(['curing','ready','stored'].includes(p.phase)||p.phase==='paused'&&['working','curing','ready'].includes(p.resumePhase)))return false;}
 if(v.projects.some(p=>!validAutomaticTownDelivery(p.autoTownDelivery,p,PRODUCTION_RECIPES[p.recipe].outputs)))return false;
 const slotUse=new Map<number,number>();for(const p of v.projects){const phase=p.phase==='paused'?p.resumePhase:p.phase;if(!live(p)||['returning','unloading','stored'].includes(phase))continue;const b=s.buildings.find(b=>b.id===p.workplace&&b.hp>0&&b.team===p.team);if(!b)continue;if(!matchesWorkplace(b.type,PRODUCTION_RECIPES[p.recipe].workplace))return false;const count=(slotUse.get(b.id)||0)+1;slotUse.set(b.id,count);if(count>productionSlots(b))return false;}
 return s.units.every(u=>u.productionProjectId===undefined||v.projects.some(p=>p.id===u.productionProjectId&&p.actorId===u.id&&live(p)));
}
