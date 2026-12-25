import type {Game} from './sim';
/** Shared read-only hull admission contract. The mission owns the records;
 * boat primitives consume this leaf without importing mission orchestration. */
export const SEA_EXPLORATION_ACTIVE_HULL_PHASES=['mustering','outbound','returning','landing','unloading'] as const;
export function seaExplorationOwnsBoat(g:Game,boatId:number){
 // A hull out trading (tradeByWater.ts) is spoken for in the same way.
 if(g.state.tradeNeeds?.offers.some(o=>o.water?.boatId===boatId&&['loading','outbound','returning','aborting'].includes(o.phase)))return true;
 if(g.state.units.some(u=>u.foundingJourney?.ship?.id===boatId))return true; // settlers are to cross in her (settlements/overseas.ts)
 return !!g.state.seaExploration?.voyages.some(v=>v.boatId===boatId&&(SEA_EXPLORATION_ACTIVE_HULL_PHASES as readonly string[]).includes(v.phase));
}
