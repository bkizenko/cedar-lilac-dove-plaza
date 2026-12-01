/** Ladder C (ERA3): dye and marble for the Iron and Classical ages. Woad (blue dye, Iron), murex shell beds (purple dye, Classical) and
 * marble outcrops (Classical) are located nodes in state.lodes, worked from a quarry like the other lodes. Dyeing is a paid batch at a fibre
 * workshop that spends delivered cloth and dye plant or shell; marble is cut into slabs at a quarry. Nothing is minted. Game units, not
 * chemistry or geology. Present only in worlds with state.ladderC (opt-in world option ladderCVersion). */
import {defineRecipe} from '../recipeDefine';
export const DYE_RULES={version:1,woadAge:2,classicalAge:3,
 blueWoad:6,blueCloth:3,blueSeconds:70,
 purpleMurex:12,purpleCloth:2,purpleSeconds:100,
 marbleBlocks:6,slabOut:4,slabSeconds:110} as const;
export const DYE_ITEMS=['woad','murex','marble','blueCloth','purpleCloth','marbleSlab'] as const;
export const DYE_ITEM_NAMES={woad:'woad leaves',murex:'murex shells',marble:'marble blocks',blueCloth:'woad-blue cloth',purpleCloth:'Tyrian purple cloth',marbleSlab:'dressed marble slabs'} as const;
export const DYE_RECIPE_SPECS={
 dyeBlueCloth:defineRecipe({name:'Steep cloth in a woad vat (blue)',workplace:'fibreWorkshop',inputs:{woad:DYE_RULES.blueWoad,cloth:DYE_RULES.blueCloth},wood:0,water:0,workSeconds:DYE_RULES.blueSeconds,outputs:{blueCloth:DYE_RULES.blueCloth},food:0}),
 dyePurpleCloth:defineRecipe({name:'Dye cloth with murex purple',workplace:'fibreWorkshop',inputs:{murex:DYE_RULES.purpleMurex,cloth:DYE_RULES.purpleCloth},wood:0,water:0,workSeconds:DYE_RULES.purpleSeconds,outputs:{purpleCloth:DYE_RULES.purpleCloth},food:0}),
 dressMarble:defineRecipe({name:'Saw and dress marble slabs',workplace:'quarry',inputs:{marble:DYE_RULES.marbleBlocks},wood:0,water:0,workSeconds:DYE_RULES.slabSeconds,outputs:{marbleSlab:DYE_RULES.slabOut},food:0}),
};
export const DYE_RECIPES=Object.keys(DYE_RECIPE_SPECS) as (keyof typeof DYE_RECIPE_SPECS)[];
