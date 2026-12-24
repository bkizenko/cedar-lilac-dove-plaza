/** Batches worked in the buildings of ages/table.ts. Same spec as every other recipe. */
import {defineRecipe} from '../recipeDefine';
export const AGE_ITEMS=['nails'] as const;
export const AGE_ITEM_NAMES={nails:'iron nails'} as const;
export const AGE_RECIPE_SPECS={
 smeltBlooms:defineRecipe({name:'Smelt a large bloom',workplace:'bloomery',inputs:{ironOre:24,charcoal:9},wood:0,water:0,workSeconds:200,outputs:{ironBloom:13},food:0}),
 forgeBlooms:defineRecipe({name:'Hammer blooms into iron',workplace:'bloomery',inputs:{ironBloom:12,charcoal:2},wood:0,water:0,workSeconds:110,outputs:{ironMetal:12},food:0}),
 forgeNails:defineRecipe({name:'Forge iron nails',workplace:'smithy',inputs:{ironMetal:2,charcoal:1},wood:0,water:0,workSeconds:45,outputs:{nails:24},food:0}),
 forgeAxes:defineRecipe({name:'Forge iron axes',workplace:'smithy',inputs:{ironMetal:3,charcoal:1},wood:4,water:0,workSeconds:110,outputs:{ironAxe:3},food:0}),
 forgePicks:defineRecipe({name:'Forge iron pickaxes',workplace:'smithy',inputs:{ironMetal:3,charcoal:1},wood:4,water:0,workSeconds:120,outputs:{ironPick:3},food:0}),
 boilSaltPans:defineRecipe({name:'Wash and boil salty earth',workplace:'saltworks',inputs:{},wood:8,water:12,workSeconds:70,outputs:{saltLoaf:3},food:0}),
 boilBrinePans:defineRecipe({name:'Boil spring brine',workplace:'saltworks',inputs:{brine:24,charcoal:2},wood:0,water:0,workSeconds:90,outputs:{saltLoaf:12},food:0}),
 saltFish:defineRecipe({name:'Salt a barrel of fish',workplace:'saltworks',inputs:{saltLoaf:1},foodInputs:{fish:12},wood:0,water:0,workSeconds:40,outputs:{},food:12,foodKind:'driedFish'}),
 saltMeat:defineRecipe({name:'Salt a barrel of meat',workplace:'saltworks',inputs:{rawMeat:12,saltLoaf:1},wood:0,water:0,workSeconds:40,outputs:{},food:12,foodKind:'driedMeat'}),
 shoeCarts:defineRecipe({name:'Fit iron tyres',workplace:'wheelwright',inputs:{ironMetal:1},wood:6,water:0,workSeconds:50,outputs:{},food:0}),
 turnGrain:defineRecipe({name:'Turn and clean the grain',workplace:'raisedGranary',inputs:{},wood:0,water:0,workSeconds:25,outputs:{},food:0}),
 holdMoot:defineRecipe({name:'Hold a moot',workplace:'mootHall',inputs:{},foodInputs:{},wood:2,water:8,workSeconds:30,outputs:{},food:0}),
 loomCloth:defineRecipe({name:'Weave cloth on standing looms',workplace:'weavingHall',inputs:{yarn:16},wood:0,water:0,workSeconds:110,outputs:{cloth:8},food:0}),
 loomWool:defineRecipe({name:'Weave wool on standing looms',workplace:'weavingHall',inputs:{woolYarn:16},wood:0,water:0,workSeconds:120,outputs:{woolCloth:8},food:0}),
 dyeBerryCloth:defineRecipe({name:'Dye cloth with berries',workplace:'dyeHouse',inputs:{cloth:3},foodInputs:{berries:6},wood:1,water:6,workSeconds:60,outputs:{blueCloth:3},food:0}),
 dyeWoadCloth:defineRecipe({name:'Dye cloth in a woad vat',workplace:'dyeHouse',inputs:{cloth:6,woad:8},wood:1,water:8,workSeconds:80,outputs:{blueCloth:6},food:0}),
} as const;
export type AgeRecipe=keyof typeof AGE_RECIPE_SPECS;
export const isAgeRecipe=(r:string):r is AgeRecipe=>Object.hasOwn(AGE_RECIPE_SPECS,r);
