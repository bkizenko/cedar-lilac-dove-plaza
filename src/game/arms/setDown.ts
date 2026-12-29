/** Nobody fights with a full basket on the back: before the first blow it is put on the ground, where it can be fetched again. The same for every people; a raider keeps what he came for. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {registerTickHook} from '../extensions';
import {setDownLoad} from '../stolenCargo';
/** Goods under way to somebody (a trade, a tribute, a gift, a voyage) are not theirs to leave in the grass: the bargain counts on them, and a save with a trader who has lost his load used to lose every trade in the world. */
const promised=(u:Unit)=>u.tradeNeedsId!==undefined||u.coastalVoyageId!==undefined||u.coastalCommissionId!==undefined||u.societyMissionId!==undefined||!!u.tributeJourney||!!u.visit||!!u.trade||!!u.procurement;
const next=new WeakMap<Game,number>();
registerTickHook('set-down',g=>{const now=g.state.time,at=next.get(g)??0;if(now<at&&at-now<5)return;next.set(g,now+.6);
 for(const u of g.state.units)if(u.carry>0&&!promised(u)&&u.hp>0&&u.pillage<0&&!u.prisoner&&u.team!==3&&u.order==='attack'&&u.target?.kind==='unit'&&u.target.hp>0&&g.isFoe(u.team,u.target.team)&&Math.hypot(u.target.x-u.x,u.target.z-u.z)<22)setDownLoad(g,u);});
