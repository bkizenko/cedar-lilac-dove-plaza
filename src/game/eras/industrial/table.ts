/** Industrial buildings, goods and batches (docs/eras/industrial.md). Data only: read by ages/table.ts and ages/recipes.ts. Amounts are game units. */
import {defineRecipe} from '../../recipeDefine';
import {define} from '../../ages/define';
export const INDUSTRIAL_BUILDINGS={
 cottonMill:define('Steam mill',{wood:90,stone:140,iron:12},620,6,40,'university','Industry',2,'workshop','One engine spins and weaves for a whole town. Hand weavers lose their work to it.'),
 steelworks:define('Steelworks',{wood:80,stone:160,iron:16},620,6,40,'forge','Industry',2,'workshop','Blows air through pig iron and makes steel in bulk. Needs an engine and steady hands.'),
 workersHall:define("Workers' hall",{wood:90,stone:60},420,6,30,'barracks','Village',1,'civic','Where hours and pay are argued out. Settles strikes, or keeps them from starting.'),
 drainWorks:define('Drain works',{wood:50,stone:110,iron:6},460,6,34,'greatCistern','Village',1,'storage','Lays brick drains under a crowded town. Without them its wells turn foul and people die.'),
 guanoDiggings:define('Bird dung diggings',{wood:40,stone:8},240,6,20,'smokehouse','Industry',2,'workshop','Digs old bird dung on a dry shore, for the fields or for powder. It runs out.'),
};
export const INDUSTRIAL_ITEMS=['guano'] as const;
export const INDUSTRIAL_ITEM_NAMES={guano:'bird dung (guano)'} as const;
export const INDUSTRIAL_RECIPE_SPECS={
 millCotton:defineRecipe({name:'Spin and weave cotton by steam',workplace:'cottonMill',inputs:{cotton:12,coal:3},wood:0,water:4,workSeconds:80,outputs:{cloth:14},food:0}),
 millWool:defineRecipe({name:'Spin and weave wool by steam',workplace:'cottonMill',inputs:{cleanWool:12,coal:4},wood:0,water:4,workSeconds:110,outputs:{woolCloth:9},food:0}),
 blowSteel:defineRecipe({name:'Blow pig iron into steel',workplace:'steelworks',inputs:{pigIron:8,coke:1},wood:0,water:0,workSeconds:60,outputs:{steel:7},food:0}),
 // old iron of every kind goes back into the furnace: how most steel has been made ever since, and how a people without ore of its own gets any
 meltOldIron:defineRecipe({name:'Melt old iron into steel',workplace:'steelworks',inputs:{ironMetal:12,coke:2},wood:0,water:0,workSeconds:80,outputs:{steel:9},food:0}),
 recastIron:defineRecipe({name:'Melt old iron for casting',workplace:'ironworks',inputs:{ironMetal:12,coke:2},wood:0,water:0,workSeconds:70,outputs:{pigIron:11},food:0}),
 shortHours:defineRecipe({name:'Agree on shorter hours',workplace:'workersHall',inputs:{},wood:1,water:0,workSeconds:40,outputs:{},food:0}),
 payHands:defineRecipe({name:'Raise pay and end the strike',workplace:'workersHall',inputs:{coins:12},wood:0,water:0,workSeconds:30,outputs:{},food:0}),
 breakStrike:defineRecipe({name:'Break the strike with armed men',workplace:'workersHall',inputs:{},wood:0,water:0,workSeconds:30,outputs:{},food:0}),
 layDrains:defineRecipe({name:'Lay brick drains',workplace:'drainWorks',inputs:{brick:8},wood:4,water:0,workSeconds:120,outputs:{},food:0}),
 digGuano:defineRecipe({name:'Dig bird dung',workplace:'guanoDiggings',inputs:{},wood:0,water:0,workSeconds:90,outputs:{guano:8},food:0}),
};
export const INDUSTRIAL_SERVICES={
 shortHours:{type:'workersHall',seconds:600,gives:'hands tire less and strikes are rare, but steam work goes slower'},
} as const;
