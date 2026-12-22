/** Auto work maintains a shared-routes village. Full autonomy separately authorizes construction.
 *  Every auto planner that lays a new building for team 0 asks here first; rivals, civs and default/hash worlds are unchanged. Tests of the old growth planner set startsNewBuildings=true. */
export const autoScope={startsNewBuildings:false};
export function autoMayStartBuilding(g:{state:import('./types').GameState},team:number){
 if(team!==0)return true;
 const s=g.state;
 if(!s.fullAutonomy)return autoScope.startsNewBuildings||s.worldOptions?.flowFieldVersion!==1;
 // Never spend another site's materials while the player is choosing a site or while a job is outstanding.
 return !!s.autoWorkEnabled&&!s.placing&&!s.founding&&!s.buildings.some(b=>b.team===0&&b.hp>0&&!b.planPaused&&
  (b.build<1||b.plannedCost||b.expansion||b.renovation));
}

/** Steady state never means starving: below this many seconds of ready food, Auto work may still lay the food chain (cooking hearth, field) it needs. */
export const STEADY_STATE_FOOD_FLOOR=300;
