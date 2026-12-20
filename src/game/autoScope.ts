/** Boris 12-09: in Full Hearthwild (shared-routes) worlds Auto work keeps the village in steady state (tend fields, gather food, repair and maintain what stands, rebuild a ruin) but never starts NEW construction for the player's village.
 *  Every auto planner that lays a new building for team 0 asks here first; rivals, civs and default/hash worlds are unchanged. Tests of the old growth planner set startsNewBuildings=true. */
export const autoScope={startsNewBuildings:false};
export const autoMayStartBuilding=(g:{state:{worldOptions?:{flowFieldVersion?:number}}},team:number)=>team!==0||autoScope.startsNewBuildings||g.state.worldOptions?.flowFieldVersion!==1;

/** Steady state never means starving: below this many seconds of ready food, Auto work may still lay the food chain (cooking hearth, field) it needs. */
export const STEADY_STATE_FOOD_FLOOR=300;
