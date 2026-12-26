/** Ladder E (LATE1): the Industrial Age, the first age after the Renaissance. Coal seams are located nodes in state.lodes worked from a quarry
 * like the other lodes (workable from the Renaissance, so the move into the new age is made by practice: coking coal and smelting pig iron at an
 * ironworks before the advance). Coke smelts ore into pig iron; pig iron, steel, bronze and coke are cast into steam engines and rifled muskets.
 * Every output is a paid batch from delivered stock; nothing is minted. Game units, not metallurgy. Present only in worlds with state.ladderE
 * (opt-in world option ladderEVersion). Pure data and recipes: no runtime import of Game or production, so contentExtensions can import it. */
import {defineRecipe} from '../recipeDefine';

export const INDUSTRY_RULES={version:1,
 /** Age index of the Industrial Age (AGES stops at 5, Renaissance; this age exists only in ladder E worlds). */
 industrialAge:6,
 /** Coal seams, coking and the blast furnace open with the Renaissance so the advance can be earned by practice. */
 cokeAge:5,
 cokeCoal:8,cokeOut:5,cokeSeconds:120,
 pigOre:6,pigCoke:4,pigOut:5,pigSeconds:150,
 /** soft iron out of pig iron without charcoal (Cort, 1784) */puddlePig:8,puddleCoal:4,puddleOut:7,puddleSeconds:130,
 engineIron:6,engineSteel:2,engineBronze:2,engineCoke:2,engineOut:1,engineSeconds:220,
 rifleSteel:2,rifleCoke:1,rifleOut:2,rifleSeconds:130,
 /** Advance reserves: Industrial readiness is a working coke and iron trade, held in store and kept (like food reserves). */
 advanceCoke:12,advancePigIron:8,
 /** Population and stock readiness for the step into the Industrial Age (same shape as AGE_COST rows). */
 cost:{food:960,wood:400,stone:300,copper:80,iron:64,pop:175},
 /** Decision D3 (b): the flat age multiplier stays at the Renaissance value; materials carry the difference. */
 stat:1.68,
 /** Steam packet trade hull: coal burned per voyage, and one steam engine must be held (fitted) to send one. */
 steamerCoal:6,steamerEngines:1,
 /** Rifleman kit (on top of food, timber and iron). */
 riflemanRifles:1,riflemanPowder:2,
 /** The econ age pick (steam pumps): worked coal seams slowly refill (units per second). */
 pumpRefillPerSecond:1/240,
 /** LATE2 field gun: cast at the ironworks from pig iron, steel and bronze, then crewed from the barracks with the gun and powder. */
 fieldGunIron:10,fieldGunSteel:3,fieldGunBronze:2,fieldGunCoke:3,fieldGunOut:1,fieldGunSeconds:260,fieldGunPieces:1,fieldGunPowder:4,
 /** LATE2 brickworks: clay fired with coal in clamp kilns. Bricks are the building material of rail beds and Industrial wonders. */
 brickClay:6,brickCoal:2,brickOut:6,brickSeconds:100,
 /** LATE2 colliery: a pump engine burns coal to keep a deep shaft dry and draws more up than it burns (net gain per batch is out minus burn).
  * It must stand within collierySeamMetres of a coal seam site. */
 deepCoalBurn:3,deepCoalOut:12,deepCoalSeconds:90,collierySeamMetres:34,
 /** Prestige rows: a finished ironworks and each steam engine held (capped). */
 prestigeIronworks:20,prestigePerEngine:6,prestigeEngineCap:5} as const;
export const INDUSTRY_ITEMS=['coal','coke','pigIron','steamEngine','rifle','brick','fieldGun'] as const;
/** Buildings that exist only in ladder E worlds (the ironworks came with LATE1, the brickworks and colliery with LATE2). */
export const LADDER_E_BUILDINGS:readonly string[]=['ironworks','brickworks','colliery'];
export const isLadderEBuilding=(type:string)=>LADDER_E_BUILDINGS.includes(type);
export const INDUSTRY_ITEM_NAMES={coal:'coal',coke:'coke',pigIron:'pig iron',steamEngine:'steam engines',rifle:'rifled muskets',brick:'fired bricks',fieldGun:'field guns'} as const;
const R=INDUSTRY_RULES;
export const INDUSTRY_RECIPE_SPECS={
 cokeCoal:defineRecipe({name:'Bake coal into coke in a covered kiln',workplace:'kiln',inputs:{coal:R.cokeCoal},wood:0,water:0,workSeconds:R.cokeSeconds,outputs:{coke:R.cokeOut},food:0}),
 smeltPigIron:defineRecipe({name:'Smelt iron ore with coke in a blast furnace',workplace:'ironworks',inputs:{ironOre:R.pigOre,coke:R.pigCoke},wood:0,water:0,workSeconds:R.pigSeconds,outputs:{pigIron:R.pigOut},food:0}),
 puddleIron:defineRecipe({name:'Stir pig iron over a coal fire until it is soft iron',workplace:'ironworks',inputs:{pigIron:R.puddlePig,coal:R.puddleCoal},wood:0,water:0,workSeconds:R.puddleSeconds,outputs:{ironMetal:R.puddleOut},food:0}),
 castSteamEngine:defineRecipe({name:'Cast and fit a steam engine',workplace:'ironworks',inputs:{pigIron:R.engineIron,steel:R.engineSteel,bronze:R.engineBronze,coke:R.engineCoke},wood:0,water:0,workSeconds:R.engineSeconds,outputs:{steamEngine:R.engineOut},food:0}),
 castFieldGun:defineRecipe({name:'Cast and bore a field gun',workplace:'ironworks',inputs:{pigIron:R.fieldGunIron,steel:R.fieldGunSteel,bronze:R.fieldGunBronze,coke:R.fieldGunCoke},wood:0,water:0,workSeconds:R.fieldGunSeconds,outputs:{fieldGun:R.fieldGunOut},food:0}),
 fireBricks:defineRecipe({name:'Fire clay and coal into bricks in a clamp kiln',workplace:'brickworks',inputs:{clay:R.brickClay,coal:R.brickCoal},wood:0,water:0,workSeconds:R.brickSeconds,outputs:{brick:R.brickOut},food:0}),
 windDeepCoal:defineRecipe({name:'Pump a deep shaft and wind coal (the engine burns some)',workplace:'colliery',inputs:{coal:R.deepCoalBurn},wood:0,water:0,workSeconds:R.deepCoalSeconds,outputs:{coal:R.deepCoalOut},food:0}),
 boreRifles:defineRecipe({name:'Bore and rifle musket barrels',workplace:'ironworks',inputs:{steel:R.rifleSteel,coke:R.rifleCoke},wood:0,water:0,workSeconds:R.rifleSeconds,outputs:{rifle:R.rifleOut},food:0}),
};
export const INDUSTRY_RECIPES=Object.keys(INDUSTRY_RECIPE_SPECS) as (keyof typeof INDUSTRY_RECIPE_SPECS)[];
/** Age each ladder E recipe needs (legacy gate; a methods game asks the recipe's method instead). */
export const INDUSTRY_RECIPE_AGE:Record<keyof typeof INDUSTRY_RECIPE_SPECS,number>={cokeCoal:R.cokeAge,smeltPigIron:R.cokeAge,puddleIron:R.industrialAge,castSteamEngine:R.industrialAge,boreRifles:R.industrialAge,castFieldGun:R.industrialAge,fireBricks:R.cokeAge,windDeepCoal:R.industrialAge};
/** Display names for every age index a world can reach: AGES plus the Industrial Age. */
export const AGE_NAMES=['Stone','Bronze','Iron','Classical','Medieval','Renaissance','Industrial','Electric','Atomic','Information','Solar'] as const;
export const lastWorldAge=(s:{ladderE?:number;ladderF?:number;ladderG?:number})=>s.ladderG===1?10:s.ladderF===1?7:s.ladderE===1?6:5;
export const ageName=(age:number)=>AGE_NAMES[Math.max(0,Math.min(AGE_NAMES.length-1,Math.floor(age)||0))];
/** Age-advance choice for the step into the Industrial Age (AGE_CHOICES holds five seeded slots and must not grow: its length seeds every game). */
export const INDUSTRIAL_AGE_CHOICE={
 econ:{name:'Steam pumps',hint:'Pumped workings: coal seams slowly refill instead of running dry'},
 army:{name:'Drilled lines',hint:'Soldiers stand in drilled firing lines, with more health and damage'},
} as const;
