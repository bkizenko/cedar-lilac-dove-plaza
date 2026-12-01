/** Classical Age silver-lead (ladder A). Ore is smelted to lead bullion; cupelling the lead burns off lead and leaves silver.
 * Silver is struck into coins at a market (coinage.ts, large payments) and is a high-value trade good; lead stretches tin
 * in leaded bronze (tinLode.ts TIN_RULES). Nothing is minted. */
import {defineRecipe} from '../recipeDefine';
export const SILVER_RULES={version:1,minimumAge:3,
 smeltOre:8,smeltCharcoal:2,leadOut:5,smeltSeconds:85,
 cupelLead:6,cupelCharcoal:3,silverOut:1,leadBack:2,cupelSeconds:110,
 /** Coins struck from one silver: the silver's trade worth divided by a coin's worth (TRADE_GOODS.coins). */
 coinsPerSilver:28,maximumBatchSilver:8} as const;
export const SILVER_ITEMS=['silverLeadOre','lead','silver'] as const;
export const SILVER_ITEM_NAMES={silverLeadOre:'silver-bearing lead ore',lead:'lead pigs',silver:'silver ingots'} as const;
export const SILVER_RECIPE_SPECS={
 smeltLead:defineRecipe({name:'Smelt silver-lead ore into lead',workplace:'forge',inputs:{silverLeadOre:SILVER_RULES.smeltOre,charcoal:SILVER_RULES.smeltCharcoal},wood:0,water:0,workSeconds:SILVER_RULES.smeltSeconds,outputs:{lead:SILVER_RULES.leadOut},food:0}),
 cupelSilver:defineRecipe({name:'Cupel lead into silver',workplace:'forge',inputs:{lead:SILVER_RULES.cupelLead,charcoal:SILVER_RULES.cupelCharcoal},wood:0,water:0,workSeconds:SILVER_RULES.cupelSeconds,outputs:{silver:SILVER_RULES.silverOut,lead:SILVER_RULES.leadBack},food:0}),
};
export const SILVER_RECIPES=Object.keys(SILVER_RECIPE_SPECS) as (keyof typeof SILVER_RECIPE_SPECS)[];
