/**
 * Languages package entry (claude/DESIGN-languages-civs-settlements.md). L1: schema, fields, genome, distance, phonology, lexicon, drift.
 * Later packages register their hooks here through ../extensions.ts. No tick hook: nothing here runs per step.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeLanguagesState,emptyLanguagesState} from './schema';
import {buildWorldLanguages} from './genome';
export * from './schema';
export * from './fields';
export * from './genome';
export * from './distance';
export * from './phonology';
export * from './lexicon';
export * from './drift';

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
