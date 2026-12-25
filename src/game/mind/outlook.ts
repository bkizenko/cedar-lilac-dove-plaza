/** What each people last saw when it looked ahead (ahead.ts writes it, every planner may read it). A leaf: the oldest modules of the game ask it whether more mouths can be fed. */
import type {GameState} from '../types';
import {sharedAuto} from '../autoScope';
import type {Foresight,Village,Work} from './foresight';
export type Thought=Foresight&{at:number;seen:{v:Village;works:Work[]};/** the work in hand and why now */line:string};
type G={state:GameState};
const thoughts=new WeakMap<object,Map<number,Thought>>();
export const lastThought=(g:G,team:number)=>thoughts.get(g.state)?.get(team);
export function keepThought(g:G,team:number,t:Thought){let all=thoughts.get(g.state);if(!all)thoughts.set(g.state,all=new Map());all.set(team,t);return t;}
/** The last look ahead of this people, while it is fresh. Null where the mind does not run, and before the first look. */
export function foresightOf(g:G,team:number):Thought|null{
 if(g.state.mind?.version!==1||!sharedAuto(g,team))return null;const t=lastThought(g,team);
 return t&&t.at<=g.state.time&&g.state.time-t.at<=130?t:null;
}
/** Could more mouths be fed here? No child is planned and no stranger welcomed into a hunger the people can see coming. Where nobody looks ahead, the older rules of store and beds decide alone. */
export function roomForMore(g:G,team:number):boolean{
 const f=foresightOf(g,team);return !f||f.idle.seasons.slice(0,5).every(s=>s.pain.hunger<.1);
}
/** Share of the hands that have nothing better to do than timber, rock and building, as the look ahead sees this season. */
export const handsToSpare=(g:G,team:number)=>{const s=foresightOf(g,team)?.ahead.seasons[0];return s?Math.max(0,Math.min(1,s.work+s.idle)):0;};
/** Of the grown hands, the share this season's bread asks for (gathering, fields, the fire), as the look ahead sees it. */
export const breadHands=(g:G,team:number)=>foresightOf(g,team)?.ahead.seasons[0].food;
