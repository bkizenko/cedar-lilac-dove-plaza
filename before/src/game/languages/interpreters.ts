/**
 * Interpreters (design 3.4 "Interpreters"). An interpreter is a living person of the player's society listed in
 * state.languages.speakers who stands within talking range of the meeting. Native speakers start at .9, returned guests at .7.
 * Chain: a partner society that understands both sides interprets for a price in real goods; its understanding is the product
 * of the two links. A hired chain lasts for one meeting (CHAIN_RULES.seconds) and only while one of the partner's people
 * stands at the meeting. The hire is transient (not saved): reloading ends it, as leaving the meeting would.
 */
import type {Game} from '../sim';
import type {LangGenome,LangId,LanguagesState} from './schema';
import {SPEAKER_CAP} from './schema';
import {distance} from './distance';
import {personName} from '../people';
import {unaidedUnderstanding,mutualBase,genomeNow,type MeetingPoint} from './understanding';

/** Same as CONTACT_RULES.talkMeters in encounters.ts (kept local so this module never imports the encounter runtime). */
export const TALK_METERS=12;
export const NATIVE_SKILL=.9,GUEST_SKILL=.7;
export const CHAIN_RULES={version:1,price:{wood:6},seconds:120} as const;
export type Interpreter={unitId:number;skill:number;name:string;via:'speaker'|'chain';native?:boolean;partner?:number};

const alive=(g:Game,id:number)=>g.state.units.find(u=>u.id===id&&u.hp>0);
/** Record (or raise) a person as a speaker of a language. Dead or departed entries are pruned first; the cap drops the weakest. */
export function addSpeaker(s:LanguagesState,g:Game,unitId:number,lang:LangId,skill:number){
 s.speakers=s.speakers.filter(x=>{const u=alive(g,x.unitId);return !!u&&u.team===0;});
 const cur=s.speakers.find(x=>x.unitId===unitId&&x.lang===lang);
 if(cur){cur.skill=Math.max(cur.skill,Math.min(1,skill));return cur;}
 const rec={unitId,lang,skill:Math.min(1,Math.max(0,skill))};s.speakers.push(rec);
 if(s.speakers.length>SPEAKER_CAP){s.speakers.sort((a,b)=>b.skill-a.skill);s.speakers.length=SPEAKER_CAP;}
 return rec;
}
/** Every usable speaker for a language: alive, of the player's society, free (not captive). A speaker of a cousin tongue counts at skill*(1-distance). */
export function speakersFor(g:Game,theirs:LangGenome):{unitId:number;skill:number;native:boolean}[]{
 const s=g.state.languages;if(!s)return [];const out:{unitId:number;skill:number;native:boolean}[]=[];
 for(const x of s.speakers){
  const u=alive(g,x.unitId);if(!u||u.team!==0||u.prisoner)continue;
  const L=x.lang===theirs.id?theirs:genomeNow(g,x.lang);if(!L)continue;
  const skill=x.lang===theirs.id?x.skill:x.skill*(1-distance(L,theirs));if(skill>0)out.push({unitId:x.unitId,skill,native:x.skill>=NATIVE_SKILL-1e-9});
 }
 return out.sort((a,b)=>b.skill-a.skill);
}
/** The best interpreter standing within talking range of the meeting point. */
export function interpreterAt(g:Game,theirs:LangGenome,at:MeetingPoint):Interpreter|undefined{
 for(const x of speakersFor(g,theirs)){const u=alive(g,x.unitId)!;if(Math.hypot(u.x-at.x,u.z-at.z)<=TALK_METERS)return {unitId:x.unitId,skill:x.skill,name:personName(u),via:'speaker',native:x.native};}
 return undefined;
}

// ---- chain interpreting ----
type Hire={team:number;partner:number;until:number};
const hires=new WeakMap<object,Hire[]>();
const partnerPresent=(g:Game,partner:number,at?:MeetingPoint)=>g.state.units.find(u=>u.team===partner&&u.hp>0&&!u.prisoner&&(!at||Math.hypot(u.x-at.x,u.z-at.z)<=TALK_METERS));
/** Chain value through a partner: (player's own grasp of the partner) x (the partner's grasp of the target, from distance). */
export function chainValue(g:Game,team:number,partner:number):number|undefined{
 if(partner===team||partner===0||team===0)return undefined;
 const a=unaidedUnderstanding(g,partner),b=mutualBase(g,partner,team);return a===undefined||b===undefined?undefined:a*b;
}
export type ChainOption={partner:number;value:number;price:{wood:number};issue:string|null};
/** Partner societies that could interpret for a meeting with `team`: one of their people stands at the meeting, they are at peace with the player. */
export function chainPartners(g:Game,team:number,at:MeetingPoint):ChainOption[]{
 if(!g.state.languages)return [];const out:ChainOption[]=[];
 for(const t of g.state.tribes){
  const p=t.id;if(p===0||p===team||p===3||!t.alive)continue;
  const v=chainValue(g,team,p);if(v===undefined||!partnerPresent(g,p,at))continue;
  const issue=g.isFoe(0,p)?'They will not speak for an enemy':g.isFoe(p,team)?'They are at war with the people you are meeting':!g.canAfford(0,CHAIN_RULES.price)?`Needs ${CHAIN_RULES.price.wood} wood`:null;
  out.push({partner:p,value:v,price:{wood:CHAIN_RULES.price.wood},issue});
 }
 return out.sort((a,b)=>b.value-a.value);
}
/** Pay a partner society to interpret for this meeting. The price moves from the player's stores to the partner's (conserved). */
export function hireChainInterpreter(g:Game,team:number,partner:number,at:MeetingPoint):{accepted:boolean;reason:string}{
 const o=chainPartners(g,team,at).find(x=>x.partner===partner);
 if(!o)return {accepted:false,reason:'None of their people stands at this meeting'};
 if(o.issue)return {accepted:false,reason:o.issue};
 g.spend(0,CHAIN_RULES.price);const pt=g.tribe(partner);pt.wood+=CHAIN_RULES.price.wood;
 const list=(hires.get(g.state)??[]).filter(h=>h.until>g.state.time&&!(h.team===team));list.push({team,partner,until:g.state.time+CHAIN_RULES.seconds});hires.set(g.state,list);
 return {accepted:true,reason:`${pt.name} will speak for you at this meeting`};
}
/** The hired chain for a meeting with `team`, if still valid (in time, partner present, value still computable). */
export function activeChain(g:Game,team:number,at?:MeetingPoint):Interpreter|undefined{
 const h=hires.get(g.state)?.find(x=>x.team===team&&x.until>g.state.time);if(!h)return undefined;
 const u=partnerPresent(g,h.partner,at);if(!u)return undefined;
 const v=chainValue(g,team,h.partner);if(v===undefined)return undefined;
 return {unitId:u.id,skill:v,name:personName(u),via:'chain',partner:h.partner};
}
/** Ends any hired chain (tests, or the meeting closing). */
export function clearChains(g:Game){hires.delete(g.state);}
