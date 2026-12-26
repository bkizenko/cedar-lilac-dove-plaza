/**
 * Quests package entry (Q1): the player-facing ambition ledger and quest offers. Everything is inert when state.quests is absent
 * (old saves and games without questsVersion 1).
 */
import type {GameState} from '../types';
import {emptyQuestsState} from './schema';
export * from './schema';
export * from './runtime';
export * from './view';
export * from './ageGoals';
export * from './siteSchema';
export * from './siteDefs';
export * from './sites';
export * from './siteView';

/** True when this game keeps quest records (new-game world option questsVersion 1). */
export const questsEnabled=(s:Pick<GameState,'quests'>)=>s.quests!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureQuestsState(s:GameState){s.quests??=emptyQuestsState();return s.quests;}
