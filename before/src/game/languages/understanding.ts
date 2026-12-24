/**
 * Understanding and tiers (claude/DESIGN-languages-civs-settlements.md section 3.4, package L2).
 *  base       = clamp01(1 - 1.25 * distance(own, theirs))
 *  related    = max over languages L the player knows of known[L] * (1 - distance(L, theirs))
 *  understood = 1 - (1 - base) * (1 - known[theirs]) * (1 - 0.5*related)
 *  with an interpreter in the meeting: understood = max(understood, interpreterSkill)
 * Pure reads of state.languages. Nothing here writes state or runs per step.
 */
import type {Game} from '../sim';
import type {LangGenome,LangId,LanguagesState} from './schema';
import {distance,explainDistance} from './distance';
import {teamGenome,genomeOf,driftedGenome} from './drift';
import {interpreterAt,activeChain,type Interpreter} from './interpreters';

export type Tier='gestures'|'trade-talk'|'conversant'|'fluent';
export const TIERS:readonly {id:Tier;min:number;label:string}[]=[
 {id:'gestures',min:0,label:'Gestures'},
 {id:'trade-talk',min:.2,label:'Trade-talk'},
 {id:'conversant',min:.5,label:'Conversant'},
 {id:'fluent',min:.8,label:'Fluent'},
];
export const tierOf=(u:number):Tier=>{let t:Tier='gestures';for(const x of TIERS)if(u>=x.min-1e-12)t=x.id;return t;};
export const tierRank=(t:Tier)=>TIERS.findIndex(x=>x.id===t);
export const tierLabel=(t:Tier)=>TIERS[tierRank(t)]?.label??t;
export const tierMin=(t:Tier)=>TIERS[tierRank(t)]?.min??0;
const clamp01=(x:number)=>Math.min(1,Math.max(0,x));

export type MeetingPoint={x:number;z:number};
export type Understanding={team:number;lang:LangId;name:string;value:number;tier:Tier;base:number;known:number;related:number;
 /** the understanding without any interpreter */
 unaided:number;interpreter?:Interpreter;distance:number;distanceWhy:string};

export const playerLang=(s:LanguagesState)=>s.byTeam['0'];
/** A language genome as it reads now (drift applied). */
export function genomeNow(g:Game,id:LangId):LangGenome|undefined{const s=g.state.languages;const x=s&&genomeOf(s,id);return x&&driftedGenome(x,g.state.seed,g.state.time);}
export function teamLangNow(g:Game,team:number):LangGenome|undefined{const s=g.state.languages;return s&&teamGenome(s,team,g.state.seed,g.state.time);}
export const baseUnderstanding=(own:LangGenome,theirs:LangGenome)=>own.id===theirs.id?1:clamp01(1-1.25*distance(own,theirs));
/** The best help from another language the player knows (a cousin tongue). */
export function relatedTerm(g:Game,theirs:LangGenome){
 const s=g.state.languages;if(!s)return 0;let best=0;
 for(const [k,v] of Object.entries(s.known)){const id=Number(k);if(id===theirs.id||!(v>0))continue;const L=genomeNow(g,id);if(L)best=Math.max(best,v*(1-distance(L,theirs)));}
 return best;
}
/** Mutual intelligibility of two societies from distance alone (rivals track no familiarity). undefined when off or unknown. */
export function mutualBase(g:Game,a:number,b:number):number|undefined{
 const A=teamLangNow(g,a),B=teamLangNow(g,b);return A&&B?baseUnderstanding(A,B):undefined;
}
/**
 * How well the player (team 0) understands a society. undefined when the feature is off or either side has no language.
 * at = where the meeting happens; interpreters count only within talking range of it. A paid chain interpreter for this
 * society (interpreters.ts hireChainInterpreter) counts while its partner is still present.
 */
export function understanding(g:Game,team:number,at?:MeetingPoint):Understanding|undefined{
 const s=g.state.languages;if(!s)return undefined;
 const own=teamLangNow(g,0),theirs=teamLangNow(g,team);if(!own||!theirs)return undefined;
 const base=baseUnderstanding(own,theirs),known=team===0?1:clamp01(s.known[String(theirs.id)]??0),related=relatedTerm(g,theirs);
 const unaided=team===0?1:clamp01(1-(1-base)*(1-known)*(1-.5*related));
 let value=unaided,interpreter:Interpreter|undefined;
 if(at&&team!==0){const i=interpreterAt(g,theirs,at);if(i&&i.skill>value){value=i.skill;interpreter=i;}}
 if(team!==0){const c=activeChain(g,team,at);if(c&&c.skill>value){value=c.skill;interpreter=c;}}
 return {team,lang:theirs.id,name:theirs.name,value,tier:tierOf(value),base,known,related,unaided,...(interpreter?{interpreter}:{}),distance:distance(own,theirs),distanceWhy:explainDistance(own,theirs)};
}
/** Understanding without interpreters or chains: the player's own grasp. Used by the chain's first link. */
export function unaidedUnderstanding(g:Game,team:number):number|undefined{
 const s=g.state.languages;if(!s)return undefined;const own=teamLangNow(g,0),theirs=teamLangNow(g,team);if(!own||!theirs)return undefined;
 if(team===0)return 1;
 return clamp01(1-(1-baseUnderstanding(own,theirs))*(1-clamp01(s.known[String(theirs.id)]??0))*(1-.5*relatedTerm(g,theirs)));
}
