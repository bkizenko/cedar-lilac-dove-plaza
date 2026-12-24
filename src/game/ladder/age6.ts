/** AGE6 (AGE-06 slice 1): flint for the Stone Age, the first age, where players spend the most time and no new material ever arrived.
 * Flint (chert) nodules lie in chalk and limestone beds; Stone Age people knapped them into blades and axe heads with an edge far keener than
 * an unflaked cobble (Encyclopaedia Britannica: flint, Stone Age, tool). A paid knapping batch at a crafting shelter turns quarried stone
 * into flint; flint edges a woodcutter's axe and a miner's pick that cut and break faster than the plain hafted stone ones. Rival societies
 * knap flint as society stock and sell the surplus. Flint is an item kind, not a ResKind: ResKind keys 30 save/trade tables and every default world hash.
 * Pure data (no runtime import of Game or production, so contentExtensions can import it). Every output is a paid batch; nothing is minted.
 * Shared-routes (flowFieldVersion 1) worlds only; default and hash worlds never see a flint recipe, stock or trade offer. */
import type {Game} from '../sim';
import {defineRecipe} from '../recipeDefine';

/** Switches (tests flip them; every effect is gated on a shared-routes world). */
export const AGE6_RULES={
 /** The flint chain exists (recipe, trade good, rival stock). */
 flint:true,
 /** Auto villages build a crafting shelter, knap flint and make flint axes and picks, each only for the hands that lack a flint-or-better tool and only from a healthy larder (ready reserve 600 s to lay the shelter, 450 s to knap). DEFAULT ON: fam6-measure RSEED 1 and 2 t7200-9000 against AGE6_OFF: food-0 0 s and 0 s, population 75 and 75 (no worse on either seed); the first, over-strict trigger had lost 35 s to food-0 on RSEED 2. */
 auto:true,
 /** Rival societies knap flint as stock. */
 rivals:false,
 /** Quarried stone paid per knapping batch and flint it yields (flint nodules are a minority of the bed). */
 knapStone:3,knapOut:2,knapSeconds:50,
 /** Flint a tool takes. */
 axeFlint:2,pickFlint:3,
 /** Auto keeps this many of each flint tool in store (the resident draws them) and works only from a healthy larder. */
 axeStock:3,pickStock:2,flintCap:8,minReserve:450,buildReserve:600,minPop:12,minStone:3,openSites:3,
 /** Rival stock: food paid per batch (the same labour cut() as the ladder goods), cap held. */
 rivalFood:5,rivalOut:2,rivalCap:10,rivalMinPop:6} as const;
export const AGE6_ITEMS=['flint','flintAxe','flintPick'] as const;
export const AGE6_ITEM_NAMES={flint:'flint nodules',flintAxe:'flint axes',flintPick:'flint pickaxes'} as const;
export const AGE6_RECIPE_SPECS={
 knapFlint:defineRecipe({name:'Knap flint from quarried stone',workplace:'workshop',inputs:{},stone:AGE6_RULES.knapStone,wood:0,water:0,workSeconds:AGE6_RULES.knapSeconds,outputs:{flint:AGE6_RULES.knapOut},food:0}),
};
export const AGE6_RECIPES=Object.keys(AGE6_RECIPE_SPECS) as (keyof typeof AGE6_RECIPE_SPECS)[];
/** Recipes the flint switch controls: knapping and the two flint tools. */
export const AGE6_ALL_RECIPES:readonly string[]=['knapFlint','makeFlintAxe','makeFlintPick'];
export const isAge6Recipe=(r:string)=>AGE6_ALL_RECIPES.includes(r);
/** Flint exists only in shared-routes worlds with the switch on. */
export const age6On=(g:Game)=>AGE6_RULES.flint&&g.state.worldOptions?.flowFieldVersion===1;
/** Flint enters the trade tables only once something in the world makes or sells it (Auto knapping or rival stock). With both off, rivals would otherwise 'need' flint and the player's tables would list it, which re-rolls the seeded trade review of every shared-routes world. */
export const age6TradeOn=(g:Game)=>age6On(g)&&(AGE6_RULES.auto||AGE6_RULES.rivals);
export const age6Issue=(g:Game,recipe:string):string|null=>isAge6Recipe(recipe)&&!age6On(g)?'This world has no flint knapping':recipe==='knapFlint'&&g.state.flint===1?'Flint must be found: river gravel, chalk slopes or a seam, or trade for it':null;
export const AGE6_GOODS=['flint'] as const;
