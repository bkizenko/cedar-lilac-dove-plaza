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

type RecipeOptional='copper'|'stone'|'grain'|'foodKind'|'foodInputs'|'foodOutputs'|'preservation'|'exposureSeconds';
/** Fills the optional recipe fields with their defaults (the helper production.ts uses for every built-in recipe). */
export const defineRecipe=(r:Omit<ProductionRecipeSpec,RecipeOptional>&Partial<Pick<ProductionRecipeSpec,RecipeOptional>>):ProductionRecipeSpec=>{const foodOutputs=r.foodOutputs??(r.food?{[r.foodKind??'meat']:r.food}:{});return{copper:0,stone:0,grain:0,foodKind:'meat',foodInputs:{},preservation:null,exposureSeconds:0,...r,foodOutputs,food:Object.values(foodOutputs).reduce((n,v)=>n+(v||0),0)};};

/** Extra item kinds appended to ITEM_KINDS. */
export const EXTENSION_ITEM_KINDS=[] as const;
/** Display names for EXTENSION_ITEM_KINDS. */
export const EXTENSION_ITEM_NAMES:Record<typeof EXTENSION_ITEM_KINDS[number],string>={};
/** Extra recipes merged into PRODUCTION_RECIPES. Build each row with defineRecipe. */
export const EXTENSION_RECIPES={} as const satisfies Record<string,ProductionRecipeSpec>;
