/** Households, what they hold and show. Hooks only; the rules are in rules.ts and runtime.ts. */
import {registerCardNote} from '../eras/hooks';
import {standingLine,townLine} from './view';
import {registerFarmWorkHook,registerStateSanitizer,registerTickHook} from '../extensions';
import {registerInvasionModifier} from '../invasionModifiers';
import {societyRelation} from '../societyRelations';
import {tickWealth,noteFieldWork} from './runtime';
import {sanitizeWealth,wealthTeam} from './state';
registerTickHook('wealth:tick',(g,dt)=>{if(g.state.wealth)tickWealth(g,dt);});
registerFarmWorkHook('wealth:fields',noteFieldWorkHook);
registerStateSanitizer('wealth:schema',sanitizeWealth);
/** The hall's card: how the town stands, how clean it is, what it is known for. */
registerCardNote('wealth:town',(g,b)=>b.type==='townhall'?[standingLine(g,b.id),townLine(g,b.id)].filter(Boolean).join('. ')||null:null);
function noteFieldWorkHook(...[g,u,b,,dt]:Parameters<Parameters<typeof registerFarmWorkHook>[1]>){noteFieldWork(g,u,b,dt);}
/** Finery that people have really seen (they have met) draws a stronger neighbour, by as much as it outshines his own. */
export const ENVY={most:.3,full:20} as const;
registerInvasionModifier((g,from,to)=>{
 if(!g.state.wealth||!societyRelation(g,from,to).known)return 0;
 const theirs=wealthTeam(g.state,to)?.show??0,ours=wealthTeam(g.state,from)?.show??0;return ENVY.most*Math.min(1,Math.max(0,theirs-ours)/ENVY.full);
});
export {tickWealth,reviewWealth,settleHouses,setCustom,cancelDebts,opensStores,purse,headOf,landOf} from './runtime';
export {WEALTH,keeping,rentOf,shareOut,deal,gini,portionOf} from './rules';
export {ensureWealth,wealthOf,wealthTeam,sanitizeWealth} from './state';
export {familyLine,homeLine,homeHoard,standingLine,townLine,customModel} from './view';
export {homeStanding,townStanding,allTowns,standingWord,dirtWord,STANDING} from './standing';
export {TREASURES,TREASURE_KINDS,hoardWorth,hoardPieces,hoardLine,passHoard} from './treasures';
