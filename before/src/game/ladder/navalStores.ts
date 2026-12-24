/** Medieval Age naval stores (ladder B, P4). Pitch pine stands are burned in a kiln into pitch (tar) with a little charcoal left over;
 * hemp stands are retted and worked at a clothing shelter into heavy rope (cable) and sailcloth. Big hulls then pay for them: a sea cog or
 * a great galley cannot be laid down without pitch for the seams, cable for the rig and canvas for the sail (new games only).
 * Nothing is minted: every output is paid for by delivered raw goods and a paid batch. Game units, not assays. */
import {defineRecipe} from '../recipeDefine';
export const NAVAL_RULES={version:1,minimumAge:4,
 knotsPerBatch:10,pitchOut:4,tarCharcoalOut:1,tarSeconds:120,
 ropeHemp:6,ropeOut:2,ropeSeconds:80,
 clothHemp:6,clothOut:2,clothSeconds:95} as const;
/** Pitch, cable and canvas a hull design must hold in stores before it is laid down (added to the plain timber, stone, cordage and copper). */
export const SHIP_ITEM_COSTS:Readonly<Record<string,Readonly<Partial<Record<'pitch'|'heavyRope'|'sailcloth',number>>>>>={
 sunCog:{pitch:6,heavyRope:4,sailcloth:4},
 greatGalley:{pitch:8,heavyRope:6,sailcloth:2},
};
export const NAVAL_ITEMS=['pineKnots','pitch','hemp','heavyRope','sailcloth'] as const;
export const NAVAL_ITEM_NAMES={pineKnots:'resinous pine knots',pitch:'pitch (tar barrels)',hemp:'hemp stalks',heavyRope:'heavy rope (cable)',sailcloth:'sailcloth'} as const;
export const NAVAL_RECIPE_SPECS={
 burnPitch:defineRecipe({name:'Burn pine knots into pitch in a tar kiln',workplace:'kiln',inputs:{pineKnots:NAVAL_RULES.knotsPerBatch},wood:0,water:0,workSeconds:NAVAL_RULES.tarSeconds,outputs:{pitch:NAVAL_RULES.pitchOut,charcoal:NAVAL_RULES.tarCharcoalOut},food:0}),
 twistHeavyRope:defineRecipe({name:'Ret and lay hemp into heavy rope',workplace:'fibreWorkshop',inputs:{hemp:NAVAL_RULES.ropeHemp},wood:0,water:0,workSeconds:NAVAL_RULES.ropeSeconds,outputs:{heavyRope:NAVAL_RULES.ropeOut},food:0}),
 weaveSailcloth:defineRecipe({name:'Weave hemp into sailcloth',workplace:'fibreWorkshop',inputs:{hemp:NAVAL_RULES.clothHemp},wood:0,water:0,workSeconds:NAVAL_RULES.clothSeconds,outputs:{sailcloth:NAVAL_RULES.clothOut},food:0}),
};
export const NAVAL_RECIPES=Object.keys(NAVAL_RECIPE_SPECS) as (keyof typeof NAVAL_RECIPE_SPECS)[];
/** True when stores hold the item costs of this design (null when it has none). */
export function shipItemShortfall(items:Partial<Record<string,number>>|undefined,design:string):string|null{
 const c=SHIP_ITEM_COSTS[design];if(!c)return null;
 const miss=Object.entries(c).filter(([k,n])=>(items?.[k]||0)<(n||0)).map(([k,n])=>`${n} ${NAVAL_ITEM_NAMES[k as keyof typeof NAVAL_ITEM_NAMES]}`);
 return miss.length?`Needs ${Object.entries(c).map(([k,n])=>`${n} ${NAVAL_ITEM_NAMES[k as keyof typeof NAVAL_ITEM_NAMES]}`).join(', ')} in store`:null;
}
