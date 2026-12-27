import {CROP_LITERS} from './eras/society/crops';
import {FUTURE_LITERS} from './eras/goods';
import {ARMS_LITERS} from './arms/goods';
import {IRON_METALLURGY_RULES as IRON} from './ironMetallurgyRules';
import {COPPER_METALLURGY_RULES} from './copperMetallurgy';
import type {ItemKind,ItemStock} from './production';
import type {FoodKind} from './types';
/** Tunable packed-volume estimates per GAME inventory unit, not archaeological measurements.
 * Counts, recipes and nutrition never change when these packing coefficients change. */
export const INVENTORY_VOLUME_RULES={version:1,litersPerStorageUnit:10,comparisonEpsilonUnits:1e-9,seedReserveLitersPerUnit:.001,parkedLogLiters:12}as const;
export const ITEM_PACKED_LITERS:Record<ItemKind,number>={...FUTURE_LITERS,...ARMS_LITERS,...CROP_LITERS,nails:.2,mercury:.5,cotton:12,guano:3,tablet:2,heavyPlough:40,plantFibre:10,cordage:1,basket:20,clay:5,greenware:20,dryWare:20,pottery:20,potsherds:2,flour:2,rawMeat:2,rawHide:12,bone:3,ivory:4,cleanHide:10,driedSkin:8,tannin:2,leather:6,skinClothes:15,leatherClothes:20,hideCoat:25,yarn:2,cloth:4,lightClothes:12,grainSheaves:20,roughGrain:3,straw:20,chaff:10,paddedArmor:20,rawWool:30,cleanWool:25,woolYarn:3,woolCloth:6,felt:8,woolCoat:25,greenMalt:3,charcoal:5,copperOre:COPPER_METALLURGY_RULES.orePackedLiters,copperMetal:COPPER_METALLURGY_RULES.metalPackedLiters,ironOre:IRON.orePackedLiters,ironBloom:IRON.bloomPackedLiters,ironMetal:IRON.metalPackedLiters,ironBlade:2,coins:.2,oliveOil:4,wine:4,tinOre:4,tin:1,bronze:1,bronzeBlade:2,lime:2,dressedStone:6,steel:1,paper:1,amphora:25,storageJar:20,steelBlade:2,book:2,gunpowder:1,stoneAxe:4,copperAxe:4,bronzeAxe:4,ironAxe:4,antlerPick:4,stonePick:5,copperPick:5,bronzePick:5,ironPick:5,fishingSpear:4,boneHook:1,copperHook:1,bronzeHook:1,fishingNet:8,brine:8,saltLoaf:2,silverLeadOre:4,lead:3,silver:1,gold:1,pineKnots:4,pitch:3,hemp:6,heavyRope:3,sailcloth:4,sulphur:2,saltpetre:1,woad:8,murex:5,marble:30,blueCloth:4,purpleCloth:4,marbleSlab:18,alum:12,glassSand:16,oakGall:6,broadcloth:6,glassPane:10,ink:2,coal:6,coke:6,pigIron:2,steamEngine:120,rifle:4,brick:2,fieldGun:14,copperWire:1,dynamo:60,arcLamp:8,telegraphSet:10,flint:3,flintAxe:3,flintPick:4};
export const FOOD_PACKED_LITERS:Record<FoodKind,number>={provisions:2,berries:3,fish:3,meat:2,grain:2,pulses:2,tubers:3,milk:2,bread:4,driedMeat:1,driedFish:1,smokedMeat:2,smokedFish:2,cookedFish:3,porridge:4,fermentedMilk:2,freshCurd:2,whey:2,smallBeer:2,beer:2,driedBerries:1,jam:2,tallow:1,eggs:2,cheese:1};
const quantity=(n:number|undefined)=>Number.isFinite(n)&&Number(n)>0?Number(n):0;
export const itemPackedLiters=(kind:ItemKind,count=1)=>ITEM_PACKED_LITERS[kind]*quantity(count);
export const packedItemLiters=(stock:ItemStock)=>Object.entries(stock).reduce((total,[kind,count])=>total+itemPackedLiters(kind as ItemKind,count),0);
/** Straw and chaff are low-value bulk stacked in open by-product storage (bounded by BYPRODUCT_RULES), so they never count against the food/grain/material cap. */
export const BYPRODUCT_KINDS=['straw','chaff'] as const;
export const packedItemStorageUnits=(stock:ItemStock)=>(packedItemLiters(stock)-BYPRODUCT_KINDS.reduce((t,k)=>t+itemPackedLiters(k,stock[k]||0),0))/INVENTORY_VOLUME_RULES.litersPerStorageUnit;
export const packedFoodLiters=(stock:Partial<Record<FoodKind,number>>)=>Object.entries(stock).reduce((total,[kind,count])=>total+FOOD_PACKED_LITERS[kind as FoodKind]*quantity(count),0);
export const seedReserveLiters=(count:number)=>quantity(count)*INVENTORY_VOLUME_RULES.seedReserveLitersPerUnit;
