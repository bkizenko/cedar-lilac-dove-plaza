import type {ProductionRecipeSpec} from './production';
/** Split out of contentExtensions.ts so content files (ladder/*) can build recipes without importing the registry that imports them. Type-only import of production: no load-order cycle. */
type RecipeOptional='copper'|'stone'|'grain'|'foodKind'|'foodInputs'|'foodOutputs'|'preservation'|'exposureSeconds';
/** Fills the optional recipe fields with their defaults (the helper production.ts uses for every built-in recipe). */
export const defineRecipe=(r:Omit<ProductionRecipeSpec,RecipeOptional>&Partial<Pick<ProductionRecipeSpec,RecipeOptional>>):ProductionRecipeSpec=>{const foodOutputs=r.foodOutputs??(r.food?{[r.foodKind??'meat']:r.food}:{});return{copper:0,stone:0,grain:0,foodKind:'meat',foodInputs:{},preservation:null,exposureSeconds:0,...r,foodOutputs,food:Object.values(foodOutputs).reduce((n,v)=>n+(v||0),0)};};
