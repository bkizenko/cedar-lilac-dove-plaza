/** THE WILD YEARS. While the land is young and nobody keeps the peace, the hungry and the bold among the peoples take what they lack from each other, and no long plan is needed for it. It ends by itself as peoples grow old in years or one power's peace lies over them (pax.ts).
 *  The player's own opening keeps its protection: such parties do not come to him before his world's first war years. */
import type {Game} from './sim';
import {paxOf} from './pax';
import {villagePersonality} from './villagePersonality';
import {isRivalTeam} from './factions';
import {invasionTuning} from './rivalInvasion';
export const WILD_YEARS={/** how wild it must be */from:.05,/** seconds of food under which a people is hungry enough */hungry:330,/** and how bold one must be who is not */bold:1.05,/** the first robbing, in seconds of the world */after:200,/** they do not rob those they trust */trust:.4,/** the starving go too */least:0,/** seconds a people stays home after half a party was lost */sober:900} as const;
const W=WILD_YEARS;
/** Would this people go robbing now of its own accord? */
export function wildNow(g:Game,team:number,reserve:number):boolean{return isRivalTeam(team)&&g.state.raidWar===1&&g.state.time>=W.after&&paxOf(g).wild>=W.from&&(reserve<W.hungry||villagePersonality(g,team).boldness>=W.bold);}
/** And from this one? */
export const wildPrey=(g:Game,other:number,trust:number)=>trust<W.trust&&(other!==0||g.state.time>=invasionTuning(g).first);
