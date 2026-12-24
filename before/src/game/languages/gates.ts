/**
 * Choice gating by tier (design 3.4 tier table, 8.1 "Reply choices that need a higher tier are visible and disabled with the
 * cause and the remedy"). Nothing hidden: a locked choice states what it needs, what the player has, and what would help.
 * Every function returns undefined when state.languages is absent, so legacy behaviour is untouched.
 *  Gestures:   greeting, gifts, point-barter of goods shown; no relations report; no treaties
 *  Trade-talk: needs and trade topics; ceasefire and white peace; questions
 *  Conversant: every topic; pacts and tribute terms; ransom
 *  Fluent:     marriage ties
 */
import type {Game} from '../sim';
import {understanding,tierRank,tierLabel,type Tier,type MeetingPoint,type Understanding} from './understanding';

type GateDef={tier:Tier;noun:string};
export const LANGUAGE_GATES:Record<string,GateDef>={
 'topic:needs':{tier:'trade-talk',noun:'asking what they need'},
 'topic:relations':{tier:'conversant',noun:'asking how things stand'},
 'topic:treaties':{tier:'trade-talk',noun:'talk of peace'},
 'term:whitePeace':{tier:'trade-talk',noun:'a white peace'},
 'term:tribute':{tier:'conversant',noun:'tribute terms'},
 'term:forcedLabor':{tier:'conversant',noun:'those terms'},
 'term:puppet':{tier:'conversant',noun:'those terms'},
 'term:annexation':{tier:'conversant',noun:'those terms'},
 'leader:peace':{tier:'trade-talk',noun:'a ceasefire'},
 'leader:tribute':{tier:'conversant',noun:'a demand for tribute'},
 'leader:ally':{tier:'conversant',noun:'a pact'},
 'leader:marry':{tier:'fluent',noun:'a marriage'},
 'contact:question':{tier:'trade-talk',noun:'questions'},
 'contact:interrogate':{tier:'trade-talk',noun:'questioning'},
 'contact:ransom':{tier:'conversant',noun:'ransom terms'},
 'contact:invite-trade':{tier:'trade-talk',noun:'an invitation to your village'},
 /* NB1 neighbour requests (neighbours/requests.ts): answers that need words */
 'request:food':{tier:'trade-talk',noun:'their need for food'},
 'request:raiders':{tier:'trade-talk',noun:'their plea against raiders'},
 'request:passage':{tier:'trade-talk',noun:'their request to pass'},
 'request:trade':{tier:'trade-talk',noun:'their trading favour'},
 'request:tribute':{tier:'conversant',noun:'their demand'},
 'request:marriage':{tier:'fluent',noun:'a marriage'},
};
export const REMEDY='Bring someone who speaks their tongue, or trade with them and host their people.';
const pct=(u:number)=>`${Math.round(u*100)}%`;
/** The stated cause for a gate that fails at this understanding, or null when it passes. */
export function gateReason(id:string,u:Understanding):string|null{
 const d=LANGUAGE_GATES[id];if(!d)return null;
 if(tierRank(u.tier)>=tierRank(d.tier))return null;
 return `You lack the words for ${d.noun}: need ${tierLabel(d.tier)} (you have ${tierLabel(u.tier)}, about ${pct(u.value)}). ${REMEDY}`;
}
/** undefined = no opinion (feature off, unknown gate, or no language for that society); null = open; string = locked with that cause. */
export function languageGate(g:Game,team:number,id:string,at?:MeetingPoint):string|null|undefined{
 if(!g.state.languages||!LANGUAGE_GATES[id]||team===0)return undefined;
 const u=understanding(g,team,at);return u?gateReason(id,u):undefined;
}
/** Gate resolver for extensions.resolveGate ('languages:gates'). Gate ids 'contact:<action>@<unitId>' take the meeting point from that unit. */
export function resolveLanguageGate(g:Game,team:number,gate:string):string|null|undefined{
 if(!g.state.languages)return undefined;
 const m=/^((?:contact|leader|topic|term|request):[A-Za-z-]+)(?:@(\d+))?$/.exec(gate);if(!m||!LANGUAGE_GATES[m[1]])return undefined;
 const u=m[2]!==undefined?g.state.units.find(x=>x.id===Number(m[2])):undefined;
 return languageGate(g,team,m[1],u?{x:u.x,z:u.z}:undefined);
}
/** Leader-screen actions (E3 LeaderScreen models): lock those that need a higher tier with the stated cause. accept-peace uses its term's gate.
 * Returns the same array object untouched when the feature is off. */
export function gateLeaderActions<A extends {id:string;available:boolean;reason?:string|null}>(g:Game,team:number,actions:A[],at?:MeetingPoint,peaceTerm?:string):A[]{
 if(!g.state.languages)return actions;const u=understanding(g,team,at);if(!u)return actions;
 for(const a of actions){
  const id=a.id==='accept-peace'?(peaceTerm?`term:${peaceTerm}`:''):`leader:${a.id}`;
  const r=id?gateReason(id,u):null;if(r){a.available=false;a.reason=r;}
 }
 return actions;
}
