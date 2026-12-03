/**
 * Languages package entry (claude/DESIGN-languages-civs-settlements.md). L1: schema, fields, genome, distance, phonology, lexicon, drift.
 * L2: understanding, learning, interpreters, gates, speech. Hooks registered here through ../extensions.ts: one society-event hook
 * ('languages:learning'), one gate resolver, one knowledge-topics hook, one methods transfer modifier. No tick hook: nothing here runs per step.
 */
import type {GameState} from '../types';
import {registerStateSanitizer,registerSocietyEventHook,registerGateResolver,registerKnowledgeTopics} from '../extensions';
import {registerMethodTransferModifier} from '../methods/transferRegistry';
import type {Game} from '../sim';
import type {KnowledgeTopic} from '../knowledge';
import {sanitizeLanguagesState,emptyLanguagesState} from './schema';
import {buildWorldLanguages} from './genome';
import {onLanguageSocietyEvent,languageTransferFactor} from './learning';
import {resolveLanguageGate} from './gates';
import {understanding,tierLabel} from './understanding';
import {whyLines} from './speech';
export * from './schema';
export * from './fields';
export * from './genome';
export * from './distance';
export * from './phonology';
export * from './lexicon';
export * from './drift';
export * from './understanding';
export * from './interpreters';
export * from './learning';
export * from './gates';
export * from './speech';

/** True when this game keeps languages records (new-game world option languagesVersion 1). */
export const languagesEnabled=(s:Pick<GameState,'languages'>)=>s.languages!==undefined;
export type LanguagesWorld={seed:number;camps:{team:number;x:number;z:number}[];names?:readonly string[]};
/** Switch the feature on for a game (idempotent). With a world, a new game also gets one language per society, neighbour rule applied. Existing societies keep their cultureNaming names. */
export function ensureLanguagesState(s:GameState,world?:LanguagesWorld){
 const fresh=s.languages===undefined;s.languages??=emptyLanguagesState();
 if(fresh&&world&&world.camps.length){const w=buildWorldLanguages(world.seed,world.camps,world.names);s.languages.langs=w.langs;s.languages.byTeam=w.byTeam;s.languages.nextId=w.langs.length;}
 return s.languages;
}

registerStateSanitizer('languages:schema',sanitizeLanguagesState);

/** Knowledge panel: one topic per foreign tongue the player has met (any familiarity or logged contact). */
export function languageKnowledgeTopics(g:Game):KnowledgeTopic[]{
 const s=g.state.languages;if(!s)return [];const out:KnowledgeTopic[]=[];
 for(const [team,lang] of Object.entries(s.byTeam)){
  if(team==='0'||lang===s.byTeam['0'])continue;if(!((s.known[String(lang)]??0)>0)&&!s.log.some(l=>l.lang===lang))continue;
  const u=understanding(g,Number(team));if(!u)continue;
  out.push({id:`tongue:${lang}`,title:u.name,need:'Words for trade, peace and pacts with this people.',stage:u.value>=.8?'adoption':u.value>=.5?'proven':u.value>=.2?'experiment':'observation',
   observation:whyLines(g,u).join(' · '),experiment:'Meet them, trade, host their traders, take in their people',result:`${tierLabel(u.tier)}: you follow about ${Math.round(u.value*100)}%`,adoption:u.value>=.8?'Fluent: every choice is open':'Locked choices state the tier they need',
   progress:{completed:Math.round(u.value*100),required:100,unit:'% understood'},metrics:{understood:u.value,familiarity:u.known,base:u.base},actions:[],
   limitation:'Understanding grows only from meetings, trades, guests and people who live among you; there is no study timer.'});
 }
 return out;
}
registerSocietyEventHook('languages:learning',onLanguageSocietyEvent);
registerGateResolver('languages:gates',resolveLanguageGate);
registerKnowledgeTopics('languages:tongues',languageKnowledgeTopics);
registerMethodTransferModifier('languages:transfer',languageTransferFactor);
export * from './view';
