/** Leaf registry for rival-invasion appetite modifiers. Kept free of game imports so registrants (siege, settlements) never form an import cycle with rivalInvasion. */
import type {Game} from './sim';
/** Later relationship systems register here: return an additive score change (positive = more willing to attack), or -Infinity to veto. */
export type InvasionModifier=(g:Game,from:number,to:number)=>number;
export const invasionModifiers:InvasionModifier[]=[];
export function registerInvasionModifier(fn:InvasionModifier){if(!invasionModifiers.includes(fn))invasionModifiers.push(fn);return()=>{const i=invasionModifiers.indexOf(fn);if(i>=0)invasionModifiers.splice(i,1);};}
/** Whoever is bound for war with somebody neither offers him a truce nor takes one from him. (Goods or a town may still buy him off: campaign/terms.ts.) */
export const bentOnWar=(g:Game,team:number,target:number)=>!!g.state.rivalInvasion?.campaigns.some(c=>c.team===team&&c.target===target&&['scouting','demand','declared','marching','siege'].includes(c.phase));
