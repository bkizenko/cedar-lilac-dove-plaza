/** What the player can tell about another ruler's mind: its aim from its conduct, its present business only from friends. Read only. */
import type {Game} from '../sim';
import {strategyOf} from './state';
import {aimWords,phrase} from './brain';
export function rulerMind(g:Game,team:number,trusted:boolean):{aim:string;now?:string}|undefined{
 const t=strategyOf(g.state,team);if(!t?.star)return undefined;const s=t.steps[t.at];
 return{aim:aimWords(t.star),...(trusted&&s&&s.v!=='rest'?{now:phrase(g,s,(g.tribe(team)?.age??0)>=2?'iron':'copper')}:{})};
}
