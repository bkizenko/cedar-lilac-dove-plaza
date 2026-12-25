/** What the sea has cost and brought a people lately. */
import type {Game} from '../sim';
export {seaLosses,seaTradeWorth} from './pirates';
/** Work undone by raiders who came by ship: only while they are about, or while a fleet has been seen this year. */
export function raidDamageAtSea(g:Game,team:number){if(team!==0)return 0;return Math.min(6,g.state.raidWave)*45;}
