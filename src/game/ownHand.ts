import type {Game} from './sim';
import type {Unit} from './types';
/** Two questions the rules of war and of riding ask, answered by fighterHands.ts. They stand alone here, so that no file has to wait for another one to be read. */
/** What the player does with his own hands is not held back by anybody's rules of war: whoever he strikes is struck. What follows from it (hatred, war) follows as ever. */
export const OWN_HAND:{is:(g:Game,u:Unit)=>boolean}={is:()=>false};
/** Riders who go with the player stay with the player: they do not ride off to come again. */
export const ESCORT:{has:(g:Game,u:Unit)=>boolean}={has:()=>false};
