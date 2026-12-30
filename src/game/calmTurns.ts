/** CALM TURNS. A world of hundreds spends most of its time on asking each person what comes next. Whoever nobody sees, and whoever stands at the same work he stood at a moment ago, is
 *  asked every other turn and then acts for both. Nobody loses time by it, and one rule holds for every people. Never in a fight, a danger, a boat, a train, under an order just given, or in the player's own hands. */
import type {Game} from './sim';
import type {Unit} from './types';
import {handOf} from './fighterHands';
export const CALM_TURNS={/** from this many people on */people:220,/** no turn of two is longer than this */seconds:.5} as const;
const owed=new WeakMap<Unit,number>();
export const calmTurns=(g:Game,tick:number)=>g.state.units.length>=CALM_TURNS.people&&tick>0&&tick*2<=CALM_TURNS.seconds;
const busy=(u:Unit)=>u.team===3||!!u.target||!!u.emergency||!!u.boat||!!u.ride||!!u.selected||!!u.playerTactical||!!u.wallStand||!!u.storm||!!u.prisoner||!!u.rout||!!u.withdraw||!!u.frontierArrival||!!u.seaRaid||u.gunId!==undefined||u.host!==undefined||u.stuckT>1||u.pillage>=0||u.order==='attack'||u.order==='attackmove'||!!u.conflictIntent;
/** True when this one sits this turn out; what he misses is added to his next. */
export function restsThisTurn(g:Game,u:Unit,turn:number,tick:number):boolean{
 if(u.hp<=0||((u.id+turn)&1)===0||owed.has(u)||busy(u))return false;
 const still=u.order==='hold'&&!u.vx&&!u.vz&&u.type==='worker'&&!handOf(u);if(!still&&(u.team===0||g.visibleAt(u.x,u.z)))return false;
 owed.set(u,tick);return true;
}
export function turnLength(u:Unit,tick:number):number{const o=owed.get(u);if(o===undefined)return tick;owed.delete(u);return tick+o;}
