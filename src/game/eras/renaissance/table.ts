/** Renaissance buildings, goods and batches (docs/eras/renaissance.md). Data only: read by ages/table.ts and ages/recipes.ts. Amounts are game units. */
import {defineRecipe} from '../../recipeDefine';
import {define} from '../../ages/define';
export const RENAISSANCE_BUILDINGS={
 saltpetreWorks:define('Saltpetre works',{wood:50,stone:40},320,5,26,'smokehouse','Industry',2,'workshop','Draws saltpetre for powder out of dung, house floors or bird dung. The fields want the same dung.'),
 powderMill:define('Powder mill',{wood:60,stone:60},260,5,26,'workshop','Defense',1,'workshop','Mills powder by the barrel. Keep it away from homes: a fire here blows up.'),
 coalPit:define('Coal pit',{wood:70,stone:20},320,5,28,'forge','Industry',2,'workshop','Hews coal beside a seam. The deeper it goes, the more water must be bailed or pumped.'),
 mercuryWorks:define('Quicksilver works',{wood:50,stone:60},320,5,28,'kiln','Industry',1,'workshop','Roasts red ore from sulphur vents into quicksilver. The fumes ruin whoever works here.'),
 silverYard:define('Silver yard',{wood:60,stone:80},340,5,28,'forge','Industry',2,'workshop','Mixes silver ore with quicksilver and salt. Far more silver from the same ore, with no fire.'),
 printShop:define('Printing shop',{wood:80,stone:40,iron:4},340,5,28,'workshop','Village',2,'civic','Prints books by the stack. New ideas travel with them, and not everybody will agree.'),
 countingHouse:define('Counting house',{wood:80,stone:90},420,5,30,'barracks','Village',1,'civic','Borrows coin from a richer people, or lends yours. Debts fall due twice a year.'),
 lazaret:define('Lazaret',{wood:70,stone:50},380,5,28,'barracks','Village',1,'civic','Crews from far shores wait here before they come into town, so their sickness does not.'),
 cottonGround:define('Cotton ground',{wood:40,stone:10},260,5,22,'fibreWorkshop','Industry',2,'workshop','Grows and picks cotton. Only warm or dry country will do.'),
};
export const RENAISSANCE_ITEMS=['mercury','cotton'] as const;
export const RENAISSANCE_ITEM_NAMES={mercury:'quicksilver',cotton:'raw cotton'} as const;
export const RENAISSANCE_RECIPE_SPECS={
 workNitreBeds:defineRecipe({name:'Leach saltpetre from the dung heap',workplace:'saltpetreWorks',inputs:{straw:8,charcoal:1},wood:6,water:20,workSeconds:150,outputs:{saltpetre:8},food:0}),
 digFloors:defineRecipe({name:'Dig saltpetre from under people\'s floors',workplace:'saltpetreWorks',inputs:{charcoal:1},wood:6,water:20,workSeconds:110,outputs:{saltpetre:6},food:0}),
 leachGuano:defineRecipe({name:'Make saltpetre from bird dung',workplace:'saltpetreWorks',inputs:{guano:6,charcoal:1},wood:4,water:10,workSeconds:70,outputs:{saltpetre:8},food:0}),
 spreadGuano:defineRecipe({name:'Mix bird dung into the heap for the fields',workplace:'saltpetreWorks',inputs:{guano:6},wood:0,water:4,workSeconds:40,outputs:{},food:0}),
 millPowder:defineRecipe({name:'Mill a load of powder',workplace:'powderMill',inputs:{saltpetre:12,sulphur:2,charcoal:2},wood:0,water:4,workSeconds:110,outputs:{gunpowder:20},food:0}),
 hewIronstone:defineRecipe({name:'Hew the ironstone between the coal',workplace:'coalPit',inputs:{},wood:2,water:0,workSeconds:120,outputs:{ironOre:8},food:0}),
 hewCoal:defineRecipe({name:'Hew coal',workplace:'coalPit',inputs:{},wood:2,water:0,workSeconds:110,outputs:{coal:10},food:0}),
 bailPit:defineRecipe({name:'Bail the pit by hand',workplace:'coalPit',inputs:{},wood:0,water:0,workSeconds:90,outputs:{},food:0}),
 pumpPit:defineRecipe({name:'Pump the pit dry with steam',workplace:'coalPit',inputs:{coal:2},wood:0,water:0,workSeconds:30,outputs:{},food:0}),
 roastPaid:defineRecipe({name:'Roast red ore, for high pay',workplace:'mercuryWorks',inputs:{sulphur:4,charcoal:2,coins:8},wood:0,water:0,workSeconds:140,outputs:{mercury:3},food:0}),
 roastForced:defineRecipe({name:'Roast red ore, by forced turns',workplace:'mercuryWorks',inputs:{sulphur:4,charcoal:2},wood:0,water:0,workSeconds:140,outputs:{mercury:3},food:0}),
 mixSilver:defineRecipe({name:'Draw silver with quicksilver',workplace:'silverYard',inputs:{silverLeadOre:12,mercury:1,saltLoaf:1},wood:0,water:10,workSeconds:160,outputs:{silver:4},food:0}),
 pulpPaper:defineRecipe({name:'Pulp worn cloth into paper',workplace:'printShop',inputs:{cloth:4},wood:0,water:8,workSeconds:90,outputs:{paper:7},food:0}),
 printBooks:defineRecipe({name:'Print a stack of books',workplace:'printShop',inputs:{paper:6,ink:1},wood:0,water:0,workSeconds:120,outputs:{book:5},food:0}),
 holdDebate:defineRecipe({name:'Let both sides speak in the open',workplace:'printShop',inputs:{},wood:1,water:0,workSeconds:50,outputs:{},food:0}),
 burnBooks:defineRecipe({name:'Forbid the new teaching and burn its books',workplace:'printShop',inputs:{book:2},wood:1,water:0,workSeconds:40,outputs:{},food:0}),
 printTeaching:defineRecipe({name:'Take up the new teaching',workplace:'printShop',inputs:{paper:2,ink:1},wood:0,water:0,workSeconds:60,outputs:{},food:0}),
 borrowCoins:defineRecipe({name:'Borrow 40 coins',workplace:'countingHouse',inputs:{},wood:0,water:0,workSeconds:40,outputs:{},food:0}),
 lendCoins:defineRecipe({name:'Lend 40 coins to a people in need',workplace:'countingHouse',inputs:{coins:40},wood:0,water:0,workSeconds:40,outputs:{},food:0}),
 holdShips:defineRecipe({name:'Keep far crews apart until they are well',workplace:'lazaret',inputs:{},foodInputs:{bread:4},wood:2,water:8,workSeconds:40,outputs:{},food:0}),
 growCotton:defineRecipe({name:'Grow and pick cotton',workplace:'cottonGround',inputs:{},wood:0,water:30,workSeconds:170,outputs:{cotton:12},food:0}),
};
export const RENAISSANCE_SERVICES={
 holdDebate:{type:'printShop',seconds:300,gives:'both teachings are heard, so there is far less strife'},
 holdShips:{type:'lazaret',seconds:300,gives:'sickness from far shores is stopped at the harbour'},
} as const;
