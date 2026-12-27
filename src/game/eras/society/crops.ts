/** CROPS THE WORLD WANTS. Each grows in a few lands only; everybody who has once tasted it wants it again. Tables only: this file imports nothing at runtime, so goods, recipes and trade may read it.
 *  Sources and the history behind them: docs/research/crops-and-trade.md. */
import {define} from '../../ages/define';
import {defineRecipe} from '../../recipeDefine';
export const CROP_ITEMS=['spices','sugar','tea','coffee','tobacco','opium'] as const;
export type CropItem=typeof CROP_ITEMS[number];
export const CROP_ITEM_NAMES={spices:'spices',sugar:'sugar',tea:'tea',coffee:'coffee',tobacco:'tobacco',opium:'opium'} as const;
export const isCropItem=(k:string):k is CropItem=>(CROP_ITEMS as readonly string[]).includes(k);
export type CropRow={/** the age from which people grow it */age:number;/** lands it grows in (ecologicalProvinces) */lands:readonly string[];worth:number;/** what a person who is used to it takes in a year */year:number;/** calm it gives a town that is used to it, and what is lost when it runs out */calm:number;miss:number;/** how fast a taste for it grows */hooks:number;harm?:number;why:string;lack:string};
export const CROPS:Readonly<Record<CropItem,CropRow>>={
 spices:{age:2,lands:['warm-coast','wetland'],worth:12,year:.05,calm:3,miss:1,hooks:.5,why:'Spices on every table',lack:'Food tastes of nothing without spices'},
 sugar:{age:3,lands:['warm-coast','wetland'],worth:6,year:.12,calm:2,miss:2,hooks:.8,why:'Sugar is cheap and sweet',lack:'There is no sugar'},
 tea:{age:2,lands:['mixed-woodland','alpine','wetland'],worth:7,year:.08,calm:3,miss:3,hooks:.8,why:'Tea in every house',lack:'There is no tea'},
 coffee:{age:4,lands:['dry-scrub','alpine'],worth:8,year:.08,calm:3,miss:3,hooks:.9,why:'People talk over coffee',lack:'There is no coffee'},
 tobacco:{age:5,lands:['meadow','mixed-woodland','dry-scrub'],worth:6,year:.08,calm:2,miss:4,hooks:1.2,harm:.35,why:'Everybody smokes',lack:'Smokers have no tobacco'},
 opium:{age:3,lands:['arid','dry-scrub'],worth:18,year:.03,calm:4,miss:9,hooks:1.8,harm:1,why:'Opium dulls every worry',lack:'Those who smoke opium get none'},
};
export const CROP_BUILDINGS={plantation:define('Plantation',{wood:36,stone:8},260,1,22,'fibreWorkshop','Industry',2,'workshop','Grows the one rich crop this land is right for: spices, sugar, tea, coffee, tobacco or opium. Others will pay well for it.')} as const;
export const GROW_OF={spices:'growSpices',sugar:'growSugar',tea:'growTea',coffee:'growCoffee',tobacco:'growTobacco',opium:'growOpium'} as const;
const grow=(name:string,k:CropItem,n:number,water:number,seconds:number)=>defineRecipe({name,workplace:'plantation',inputs:{},wood:0,water,workSeconds:seconds,outputs:{[k]:n} as Partial<Record<CropItem,number>>,food:0});
export const CROP_RECIPE_SPECS={
 growSpices:grow('Tend and dry spices','spices',5,16,170),growSugar:grow('Cut and boil sugar cane','sugar',9,24,190),growTea:grow('Pick and dry tea','tea',7,14,170),
 growCoffee:grow('Pick and roast coffee','coffee',7,16,170),growTobacco:grow('Grow and cure tobacco','tobacco',8,14,170),growOpium:grow('Score poppies and dry the sap','opium',3,10,180),
} as const;
export const CROP_LITERS={spices:1,sugar:2,tea:2,coffee:2,tobacco:2,opium:.5} as const;
