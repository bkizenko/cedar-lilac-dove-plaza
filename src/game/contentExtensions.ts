/**
 * Content seam (P0, DESIGN-discovery-and-empire-abstraction.md section 5): new item kinds and
 * production recipes for later packages (ladder tin/salt/silver-lead, pitch and hemp, nitre) are
 * declared here or in files these lists import, and production.ts spreads them into ITEM_KINDS,
 * ITEM_NAMES and PRODUCTION_RECIPES. Empty lists = no change.
 *
 * Rules: only append; keep ids unique against production.ts; this module must import nothing from
 * production.ts at runtime (type imports only) so there is no load-order cycle.
 * Note: Record<ItemKind,...> or Record<ProductionRecipe,...> tables elsewhere will need entries when
 * a package appends rows; that is the appending package's work.
 */
import type {ProductionRecipeSpec} from './production';

export {defineRecipe} from './recipeDefine';

import {SALT_ITEMS,SALT_ITEM_NAMES,SALT_RECIPE_SPECS} from './ladder/salt';
import {SILVER_ITEMS,SILVER_ITEM_NAMES,SILVER_RECIPE_SPECS} from './ladder/silverLead';
import {TIN_RECIPE_SPECS} from './ladder/tinLode';
import {NAVAL_ITEMS,NAVAL_ITEM_NAMES,NAVAL_RECIPE_SPECS} from './ladder/navalStores';
import {DYE_ITEMS,DYE_ITEM_NAMES,DYE_RECIPE_SPECS} from './ladder/dyeMarble';
import {MEDIEVAL_ITEMS,MEDIEVAL_ITEM_NAMES,MEDIEVAL_RECIPE_SPECS} from './ladder/medieval';
import {NITRE_ITEMS,NITRE_ITEM_NAMES,NITRE_RECIPE_SPECS} from './ladder/nitre';
import {INDUSTRY_ITEMS,INDUSTRY_ITEM_NAMES,INDUSTRY_RECIPE_SPECS} from './ladder/industry';
import {ELECTRIC_ITEMS,ELECTRIC_ITEM_NAMES,ELECTRIC_RECIPE_SPECS} from './ladder/electric';
import {AGE6_ITEMS,AGE6_ITEM_NAMES,AGE6_RECIPE_SPECS} from './ladder/age6';
import {AGE_ITEMS,AGE_ITEM_NAMES,AGE_RECIPE_SPECS} from './ages/recipes';
import {ARMS_ITEMS,ARMS_ITEM_NAMES} from './arms/goods';
import {FAUNA_ITEMS,FAUNA_ITEM_NAMES} from './fauna';

/** Extra item kinds appended to ITEM_KINDS. Ladder A: brine, salt loaves, silver-lead ore, lead, silver. Ladder B: pine knots, pitch, hemp, heavy rope, sailcloth, sulphur, saltpetre. */
export const EXTENSION_ITEM_KINDS=[...SALT_ITEMS,...SILVER_ITEMS,...NAVAL_ITEMS,...NITRE_ITEMS,...DYE_ITEMS,...MEDIEVAL_ITEMS,...INDUSTRY_ITEMS,...ELECTRIC_ITEMS,...AGE6_ITEMS,...FAUNA_ITEMS,...AGE_ITEMS,'gold',...ARMS_ITEMS] as const;
/** Display names for EXTENSION_ITEM_KINDS. */
export const EXTENSION_ITEM_NAMES:Record<typeof EXTENSION_ITEM_KINDS[number],string>={...SALT_ITEM_NAMES,...SILVER_ITEM_NAMES,...NAVAL_ITEM_NAMES,...NITRE_ITEM_NAMES,...DYE_ITEM_NAMES,...MEDIEVAL_ITEM_NAMES,...INDUSTRY_ITEM_NAMES,...ELECTRIC_ITEM_NAMES,...AGE6_ITEM_NAMES,...FAUNA_ITEM_NAMES,...AGE_ITEM_NAMES,...ARMS_ITEM_NAMES,gold:'gold nuggets'};
/** Extra recipes merged into PRODUCTION_RECIPES. Build each row with defineRecipe. */
export const EXTENSION_RECIPES={...SALT_RECIPE_SPECS,...SILVER_RECIPE_SPECS,...TIN_RECIPE_SPECS,...NAVAL_RECIPE_SPECS,...NITRE_RECIPE_SPECS,...DYE_RECIPE_SPECS,...MEDIEVAL_RECIPE_SPECS,...INDUSTRY_RECIPE_SPECS,...ELECTRIC_RECIPE_SPECS,...AGE6_RECIPE_SPECS,...AGE_RECIPE_SPECS} as const satisfies Record<string,ProductionRecipeSpec>;
