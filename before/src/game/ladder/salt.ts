/** Iron Age salt (ladder A). Brine is hauled from a spring and boiled with charcoal into salt loaves; salt cures meat
 * without weather (a rack-free cure) and is a staple trade good. Existing hand-gathered wild salt (wildCraft.ts) is unchanged. */
import {defineRecipe} from '../recipeDefine';
export const SALT_RULES={version:1,minimumAge:2,brineLitres:8,boilCharcoal:1,loafOut:4,boilSeconds:70,
 cureMeat:4,cureSalt:1,cureSeconds:30,cureExposure:20,
 /** fish in one crock; milk to a cheese, and the cheese it gives (each worth two of plain food) */fish:8,cheeseMilk:8,cheeseOut:3,cheeseSeconds:45} as const;
export const SALT_ITEMS=['brine','saltLoaf'] as const;
export const SALT_ITEM_NAMES={brine:'brine (salt spring water)',saltLoaf:'salt loaves'} as const;
export const SALT_RECIPE_SPECS={
 boilBrine:defineRecipe({name:'Boil brine into salt loaves',workplace:'kiln',inputs:{brine:SALT_RULES.brineLitres,charcoal:SALT_RULES.boilCharcoal},wood:0,water:0,workSeconds:SALT_RULES.boilSeconds,outputs:{saltLoaf:SALT_RULES.loafOut},food:0}),
 saltCureMeat:defineRecipe({name:'Salt-cure meat in a crock',workplace:'hearth',inputs:{rawMeat:SALT_RULES.cureMeat,saltLoaf:SALT_RULES.cureSalt},wood:0,water:0,workSeconds:SALT_RULES.cureSeconds,outputs:{},food:SALT_RULES.cureMeat,foodKind:'driedMeat',preservation:'air',exposureSeconds:SALT_RULES.cureExposure}),
 // packed in salt, not hung out: rain and frost do not matter
 saltCureFish:defineRecipe({name:'Salt fish in a crock',workplace:'hearth',inputs:{saltLoaf:SALT_RULES.cureSalt},foodInputs:{fish:SALT_RULES.fish},wood:0,water:0,workSeconds:SALT_RULES.cureSeconds,outputs:{},food:SALT_RULES.fish,foodKind:'driedFish'}),
 saltCheese:defineRecipe({name:'Press and salt a cheese',workplace:'hearth',inputs:{saltLoaf:SALT_RULES.cureSalt},foodInputs:{milk:SALT_RULES.cheeseMilk},wood:1,water:0,workSeconds:SALT_RULES.cheeseSeconds,outputs:{},food:SALT_RULES.cheeseOut,foodKind:'cheese'}),
};
export const SALT_RECIPES=Object.keys(SALT_RECIPE_SPECS) as (keyof typeof SALT_RECIPE_SPECS)[];
