import type {Game} from './sim';
import {yearSecondsOf} from './calendarPacing';
/** Read-only derivation of the ten starter achievements from player state (team 0 only). Pure: it never writes the
 * sim, never touches the RNG and allocates nothing the sim keeps. Every condition reads state the sim already records
 * (production metrics, trade-offer rows, tribe stock, the clock), so no sim or save change is needed.
 * apiName values mirror desktop/steam/achievements.mjs (src never imports desktop/; scripts/achievements.test.mjs checks they agree). */
export type AchievementKey='FIRST_WINTER'|'FIRST_COAT'|'FIRST_TRADE'|'FIRST_BREAD'|'FIRST_WOOL_CLOTH'|'FIRST_BEER'|'FIRST_COPPER'|'FIRST_BRONZE'|'FIRST_IRON'|'FIRST_COINS';
export type AchievementFact={key:AchievementKey;apiName:string;title:string;hidden:boolean;derive:(g:Game)=>boolean};
const produced=(g:Game,k:string)=>((g.state.production?.metrics.produced as Record<string,number|undefined>|undefined)?.[k]||0)>0;
const foodMade=(g:Game,k:string)=>((g.state.production?.metrics.foodOutputsProduced as Record<string,number|undefined>|undefined)?.[k]||0)>0;
export const ACHIEVEMENT_FACTS:readonly AchievementFact[]=Object.freeze([
 {key:'FIRST_WINTER',apiName:'ACH_FIRST_WINTER',title:'Through the Cold',hidden:false,
  // The clock has reached the first winter (three seasons in) and someone of ours is still alive.
  derive:g=>g.state.time>=yearSecondsOf(g.state)*.75&&g.state.units.some(u=>u.team===0&&u.hp>0)},
 {key:'FIRST_COAT',apiName:'ACH_FIRST_COAT',title:'Warm Backs',hidden:false,
  derive:g=>produced(g,'hideCoat')||produced(g,'woolCoat')},
 {key:'FIRST_TRADE',apiName:'ACH_FIRST_TRADE',title:'A Fair Exchange',hidden:false,
  // A needs-trade offer we proposed or accepted reached 'complete', or our own row counts one.
  derive:g=>!!g.state.tradeNeeds&&(g.state.tradeNeeds.offers.some(o=>(o.from===0||o.to===0)&&o.phase==='complete')||(g.state.tradeNeeds.teams.find(t=>t.team===0)?.completed||0)>0)},
 {key:'FIRST_BREAD',apiName:'ACH_FIRST_BREAD',title:'Daily Bread',hidden:false,derive:g=>foodMade(g,'bread')},
 {key:'FIRST_WOOL_CLOTH',apiName:'ACH_FIRST_WOOL_CLOTH',title:'On the Loom',hidden:false,derive:g=>produced(g,'woolCloth')},
 {key:'FIRST_BEER',apiName:'ACH_FIRST_BEER',title:'Something to Raise',hidden:false,derive:g=>foodMade(g,'smallBeer')||foodMade(g,'beer')},
 {key:'FIRST_COPPER',apiName:'ACH_FIRST_COPPER',title:'Red Metal',hidden:false,derive:g=>produced(g,'copperMetal')},
 {key:'FIRST_BRONZE',apiName:'ACH_FIRST_BRONZE',title:'The Alloy Age',hidden:false,derive:g=>produced(g,'bronze')},
 {key:'FIRST_IRON',apiName:'ACH_FIRST_IRON',title:'Dark Metal',hidden:false,derive:g=>produced(g,'ironBloom')},
 {key:'FIRST_COINS',apiName:'ACH_FIRST_COINS',title:'Struck in Copper',hidden:true,
  // Coins are a stored item struck from copper; a poll cannot see coins minted and spent inside one interval.
  derive:g=>(g.state.tribes[0]?.items?.coins||0)>0},
]);
/** Keys whose condition currently holds for team 0. Never throws. */
export function unlockedAchievements(g:Game):AchievementKey[]{
 const out:AchievementKey[]=[];
 for(const a of ACHIEVEMENT_FACTS){try{if(a.derive(g))out.push(a.key);}catch{/* a malformed old save must not break the observer */}}
 return out;
}
