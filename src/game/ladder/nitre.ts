/** Renaissance Age saltpetre and sulphur (ladder B, P4). Sulphur is dug at vents (a located lode). Saltpetre is leached from a nitre bed
 * laid in a pen that holds penned animals (their dung), straw and bone-earth with a little charcoal ash; it cures slowly. Real gunpowder is
 * saltpetre, sulphur and charcoal mixed at a kiln and replaces the stand-in recipe (charcoal, straw, bone) in new games.
 * Nothing is minted: every output is paid for by delivered goods and a paid batch. Game units, not assays. */
import {defineRecipe} from '../recipeDefine';
export const NITRE_RULES={version:1,minimumAge:5,
 bedStraw:6,bedBone:2,bedCharcoal:1,saltpetreOut:3,bedSeconds:200,minAnimals:2,
 powderSaltpetre:6,powderSulphur:1,powderCharcoal:1,powderOut:8,powderSeconds:120} as const;
export const NITRE_ITEMS=['sulphur','saltpetre'] as const;
export const NITRE_ITEM_NAMES={sulphur:'sulphur (brimstone)',saltpetre:'saltpetre (nitre)'} as const;
export const NITRE_RECIPE_SPECS={
 leachNitreBed:defineRecipe({name:'Leach saltpetre from a pen nitre bed',workplace:'pen',inputs:{straw:NITRE_RULES.bedStraw,bone:NITRE_RULES.bedBone,charcoal:NITRE_RULES.bedCharcoal},wood:0,water:0,workSeconds:NITRE_RULES.bedSeconds,outputs:{saltpetre:NITRE_RULES.saltpetreOut},food:0}),
 mixGunpowder:defineRecipe({name:'Mix and corn real gunpowder',workplace:'kiln',inputs:{saltpetre:NITRE_RULES.powderSaltpetre,sulphur:NITRE_RULES.powderSulphur,charcoal:NITRE_RULES.powderCharcoal},wood:0,water:0,workSeconds:NITRE_RULES.powderSeconds,outputs:{gunpowder:NITRE_RULES.powderOut},food:0}),
};
export const NITRE_RECIPES=Object.keys(NITRE_RECIPE_SPECS) as (keyof typeof NITRE_RECIPE_SPECS)[];
