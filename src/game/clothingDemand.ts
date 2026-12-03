// CLOTH2: a leaf module (imports types only) for the clothing counts that Auto work's planner (autoClothing) and the work board (settlement) both read, so neither imports the other.
import type {Game} from './sim';
import type {Unit} from './types';
import type {GarmentKind} from './textiles';
/** Warmest first; light clothes are for heat and are never put on by the Auto planner. */
export const WARM_KINDS:readonly GarmentKind[]=['woolCoat','hideCoat','leatherClothes','skinClothes'];
/** A garment under this condition counts as worn out: it is replaced from stock at the stores. */
export const WEAR_BELOW=.15;
export const garmentCondition=(u:Unit)=>u.garment?Math.max(0,u.garment.condition):0;
export const clothingBare=(u:Unit)=>garmentCondition(u)<=WEAR_BELOW;
/** The residents Auto clothing looks after: workers and armed hands, not the leader. */
export const clothedPeople=(g:Game)=>g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&(u.type==='worker'||u.militia)&&u.type!=='leader');
export const readyGarments=(g:Game)=>WARM_KINDS.reduce((n,k)=>n+(g.tribe(0).items?.[k]||0),0);
export const rawHideStock=(g:Game)=>g.tribe(0).items?.rawHide||0;
/** Auto work, shared-routes world, survival on: the only worlds the clothing planner (and the hide hunt below) touches. */
export const clothingAutoOn=(g:Game)=>g.state.autoWorkEnabled===true&&g.state.worldOptions?.flowFieldVersion===1&&g.state.survivalVersion===1&&!!g.tribe(0)?.alive;
/** Garments' worth of hides the village is short of: bare or worn-out people, less finished garments and the pairs of hides already in the stores. Pure read. */
export const hideShortfall=(g:Game)=>Math.max(0,clothedPeople(g).filter(clothingBare).length-readyGarments(g)-Math.floor(rawHideStock(g)/2));
/** Extra priority for live game on the work board while many people are bare and the stores hold few hides (hides only come from hunting). 0 otherwise. */
export const HIDE_HUNT_RULES={minShortfall:3,priority:45} as const;
export const hideHuntBoost=(g:Game)=>clothingAutoOn(g)&&hideShortfall(g)>=HIDE_HUNT_RULES.minShortfall?HIDE_HUNT_RULES.priority:0;
