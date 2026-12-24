/** Ladder D (ERA5): the Medieval and Renaissance thin era. Alum shale (Medieval) fixes wool cloth into broadcloth, glass sand (Medieval) is fired
 * into window panes, oak galls (Renaissance) are steeped with iron into ink. All three are located nodes in state.lodes worked from a quarry like
 * the other lodes. Every output is a paid batch from delivered stock; nothing is minted. Game units, not chemistry. Present only in worlds with
 * state.ladderD (opt-in world option ladderDVersion). */
import {defineRecipe} from '../recipeDefine';
export const MEDIEVAL_RULES={version:1,medievalAge:4,renaissanceAge:5,
 broadAlum:4,broadWool:3,broadOut:3,broadSeconds:90,
 glassSand:8,glassCharcoal:3,glassOut:2,glassSeconds:110,
 inkGall:6,inkIron:1,inkOut:4,inkSeconds:80,inkhouseSeconds:34} as const;
export const MEDIEVAL_ITEMS=['alum','glassSand','oakGall','broadcloth','glassPane','ink'] as const;
export const MEDIEVAL_ITEM_NAMES={alum:'alum shale',glassSand:'glass sand',oakGall:'oak galls',broadcloth:'alum-fast broadcloth',glassPane:'window glass panes',ink:'iron-gall ink'} as const;
export const MEDIEVAL_RECIPE_SPECS={
 fixBroadcloth:defineRecipe({name:'Fix wool cloth with alum (broadcloth)',workplace:'fibreWorkshop',inputs:{alum:MEDIEVAL_RULES.broadAlum,woolCloth:MEDIEVAL_RULES.broadWool},wood:0,water:0,workSeconds:MEDIEVAL_RULES.broadSeconds,outputs:{broadcloth:MEDIEVAL_RULES.broadOut},food:0}),
 blowGlass:defineRecipe({name:'Fire glass sand into window panes',workplace:'kiln',inputs:{glassSand:MEDIEVAL_RULES.glassSand,charcoal:MEDIEVAL_RULES.glassCharcoal},wood:0,water:0,workSeconds:MEDIEVAL_RULES.glassSeconds,outputs:{glassPane:MEDIEVAL_RULES.glassOut},food:0}),
 brewInk:defineRecipe({name:'Steep oak galls with iron into ink',workplace:'fibreWorkshop',inputs:{oakGall:MEDIEVAL_RULES.inkGall,ironMetal:MEDIEVAL_RULES.inkIron},wood:0,water:0,workSeconds:MEDIEVAL_RULES.inkSeconds,outputs:{ink:MEDIEVAL_RULES.inkOut},food:0}),
 brewInkAtInkhouse:defineRecipe({name:'Brew ink at the inkhouse',workplace:'inkhouse',inputs:{oakGall:MEDIEVAL_RULES.inkGall,ironMetal:MEDIEVAL_RULES.inkIron},wood:0,water:0,workSeconds:MEDIEVAL_RULES.inkhouseSeconds,outputs:{ink:MEDIEVAL_RULES.inkOut},food:0}),
};
export const MEDIEVAL_RECIPES=Object.keys(MEDIEVAL_RECIPE_SPECS) as (keyof typeof MEDIEVAL_RECIPE_SPECS)[];
