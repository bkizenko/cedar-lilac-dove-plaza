/** Batches worked in the buildings of ages/table.ts. Same spec as every other recipe. */
import {defineRecipe} from '../recipeDefine';
import {CROP_ITEMS,CROP_ITEM_NAMES,CROP_RECIPE_SPECS} from '../eras/society/crops';
import {FUTURE_RECIPES} from '../eras/ages';
import {ELECTRIC_ERA_ITEMS,ELECTRIC_ERA_ITEM_NAMES} from '../eras/electric/table';
import {ATOMIC_ITEMS,ATOMIC_ITEM_NAMES} from '../eras/atomic/table';
import {INFORMATION_ITEMS,INFORMATION_ITEM_NAMES} from '../eras/information/table';
import {SOLAR_ITEMS,SOLAR_ITEM_NAMES} from '../eras/solar/table';
export const AGE_ITEMS=['nails','tablet','heavyPlough',...RENAISSANCE_ITEMS,...INDUSTRIAL_ITEMS,...ELECTRIC_ERA_ITEMS,...ATOMIC_ITEMS,...INFORMATION_ITEMS,...SOLAR_ITEMS,...CROP_ITEMS] as const;
export const AGE_ITEM_NAMES={nails:'iron nails',tablet:'written tablets',heavyPlough:'heavy ploughs',...RENAISSANCE_ITEM_NAMES,...INDUSTRIAL_ITEM_NAMES,...ELECTRIC_ERA_ITEM_NAMES,...ATOMIC_ITEM_NAMES,...INFORMATION_ITEM_NAMES,...SOLAR_ITEM_NAMES,...CROP_ITEM_NAMES} as const;
import {RENAISSANCE_ITEMS,RENAISSANCE_ITEM_NAMES,RENAISSANCE_RECIPE_SPECS} from '../eras/renaissance/table';
import {INDUSTRIAL_ITEMS,INDUSTRIAL_ITEM_NAMES,INDUSTRIAL_RECIPE_SPECS} from '../eras/industrial/table';
export const AGE_RECIPE_SPECS={
 ...CROP_RECIPE_SPECS,
 keepAccounts:defineRecipe({name:'Count and list the stores',workplace:'tabletHouse',inputs:{clay:1},wood:0,water:0,workSeconds:60,outputs:{},food:0}),
 writeLetters:defineRecipe({name:'Write letters to the towns',workplace:'tabletHouse',inputs:{clay:1},wood:0,water:0,workSeconds:60,outputs:{},food:0}),
 copyTablet:defineRecipe({name:'Set a craft down on tablets',workplace:'tabletHouse',inputs:{clay:3},wood:2,water:0,workSeconds:120,outputs:{tablet:1},food:0}),
 pumpMine:defineRecipe({name:'Stoke the pump',workplace:'pumpHouse',inputs:{},wood:0,water:4,workSeconds:40,outputs:{},food:0}),
 forgeSpearheads:defineRecipe({name:'Forge six iron spears',workplace:'smithy',inputs:{ironMetal:3,charcoal:1},wood:12,water:0,workSeconds:80,outputs:{},food:0}),
 hireFighters:defineRecipe({name:'Hire fighters for coin',workplace:'mootHall',inputs:{coins:20},wood:0,water:0,workSeconds:40,outputs:{},food:0}),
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
 fillBaths:defineRecipe({name:'Heat and fill the baths',workplace:'bathhouse',inputs:{},wood:6,water:60,workSeconds:45,outputs:{},food:0}),
 stagePlays:defineRecipe({name:'Stage a play',workplace:'theatre',inputs:{cloth:1},wood:2,water:0,workSeconds:50,outputs:{},food:0}),
 mendPipes:defineRecipe({name:'Lay and clean the pipes',workplace:'fountainHouse',inputs:{pottery:2},stone:2,wood:0,water:0,workSeconds:45,outputs:{},food:0}),
 strikeCopper:defineRecipe({name:'Strike copper coins',workplace:'mint',inputs:{charcoal:1},copper:6,wood:0,water:0,workSeconds:50,outputs:{coins:36},food:0}),
 strikeSilver:defineRecipe({name:'Strike silver coins',workplace:'mint',inputs:{silver:2,charcoal:1},wood:0,water:0,workSeconds:50,outputs:{coins:56},food:0}),
 strikeThin:defineRecipe({name:'Strike thin coins, half copper',workplace:'mint',inputs:{silver:1,charcoal:1},copper:2,wood:0,water:0,workSeconds:50,outputs:{coins:56},food:0}),
 mendCoin:defineRecipe({name:'Melt good silver into the old coin',workplace:'mint',inputs:{silver:1,charcoal:1},wood:0,water:0,workSeconds:60,outputs:{},food:0}),
 buildPlough:defineRecipe({name:'Build a heavy plough',workplace:'wheelwright',inputs:{ironMetal:4},wood:10,water:0,workSeconds:120,outputs:{heavyPlough:1},food:0}),
 holdLessons:defineRecipe({name:'Hold lessons',workplace:'schoolhouse',inputs:{clay:2},wood:1,water:0,workSeconds:45,outputs:{},food:0}),
 nurseSick:defineRecipe({name:'Nurse the sick and hurt',workplace:'hospital',inputs:{cloth:1},wood:1,water:12,workSeconds:45,outputs:{},food:0}),
 burnLight:defineRecipe({name:'Keep the harbour fire',workplace:'lighthouse',inputs:{},wood:8,water:0,workSeconds:40,outputs:{},food:0}),
 dressStoneYard:defineRecipe({name:'Cut a load of dressed stone',workplace:'masonYard',inputs:{},stone:24,wood:0,water:0,workSeconds:170,outputs:{dressedStone:19},food:0}),
 burnLimeYard:defineRecipe({name:'Burn a kiln of lime',workplace:'masonYard',inputs:{},stone:18,wood:8,water:0,workSeconds:130,outputs:{lime:10},food:0}),
 sawMarble:defineRecipe({name:'Saw marble slabs',workplace:'masonYard',inputs:{marble:12},wood:0,water:4,workSeconds:140,outputs:{marbleSlab:9},food:0}),
 holdGuild:defineRecipe({name:'Hold a guild meeting',workplace:'guildHall',inputs:{cloth:1},wood:2,water:0,workSeconds:45,outputs:{},food:0}),
 fullFelt:defineRecipe({name:'Full wool into felt',workplace:'fullingMill',inputs:{cleanWool:16},wood:0,water:10,workSeconds:70,outputs:{felt:8},food:0}),
 fullBroadcloth:defineRecipe({name:'Full and fix broadcloth',workplace:'fullingMill',inputs:{woolCloth:9,alum:10},wood:0,water:10,workSeconds:120,outputs:{broadcloth:9},food:0}),
 feedPoor:defineRecipe({name:'Feed the hungry at the gate',workplace:'monastery',inputs:{},foodInputs:{bread:8},wood:0,water:6,workSeconds:35,outputs:{},food:0}),
 copyBook:defineRecipe({name:'Copy a book on parchment',workplace:'monastery',inputs:{leather:2},wood:1,water:0,workSeconds:140,outputs:{book:1},food:0}),
 hostTraders:defineRecipe({name:'Keep beds and board for traders',workplace:'inn',inputs:{},foodInputs:{bread:4},wood:3,water:8,workSeconds:40,outputs:{},food:0}),
 keepWatch:defineRecipe({name:'Stand fire watch',workplace:'bellTower',inputs:{},wood:1,water:0,workSeconds:30,outputs:{},food:0}),
 stackBarn:defineRecipe({name:'Stack and air the barn',workplace:'titheBarn',inputs:{},wood:0,water:0,workSeconds:35,outputs:{},food:0}),
 blastIron:defineRecipe({name:'Blast a great load of iron',workplace:'blastForge',inputs:{ironOre:40,charcoal:14},wood:0,water:0,workSeconds:210,outputs:{ironMetal:26},food:0}),
 makeSteelBar:defineRecipe({name:'Bake iron into steel',workplace:'blastForge',inputs:{ironMetal:8,charcoal:8},wood:0,water:0,workSeconds:180,outputs:{steel:6},food:0}),
 forgeSwordSet:defineRecipe({name:'Forge six iron swords',workplace:'armoury',inputs:{ironMetal:16,charcoal:3},wood:5,water:0,workSeconds:180,outputs:{ironBlade:6},food:0}),
 forgeSteelSet:defineRecipe({name:'Forge six steel swords',workplace:'armoury',inputs:{steel:16,charcoal:3},wood:5,water:0,workSeconds:220,outputs:{steelBlade:6},food:0}),
 ...FUTURE_RECIPES,
 ...RENAISSANCE_RECIPE_SPECS,
 ...INDUSTRIAL_RECIPE_SPECS,
} as const;
export type AgeRecipe=keyof typeof AGE_RECIPE_SPECS;
export const isAgeRecipe=(r:string):r is AgeRecipe=>Object.hasOwn(AGE_RECIPE_SPECS,r);
