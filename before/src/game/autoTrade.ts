/** A village on Auto sells what it has far too much of for what it lacks, instead of piling it up. One offer at a time, through the same bargaining,
 *  carriers and roads as everyone; the other side is free to refuse. Nothing is sold that the village is short of. */
import type {Game} from './sim';
import {plentyOf} from './storageCaps';
import {reserveSeconds,isDependent} from './settlement';
import {knownSettlementSite} from './barter';
import {TRADE_GOODS,TRADE_SELECTABLE_KINDS,tradeKindsFor,tradeStock,observedPartnerStock,proposePlayerTrade,tradeTrust,type GoodKind} from './tradeNeeds';
import {yearSecondsOf} from './calendarPacing';
import {saltHeld,saltNeed} from './ladder/saltUses';
export const AUTO_TRADE={every:90,hungry:900,bare:.15} as const;
const due=new WeakMap<object,number>();
/** What the village would be glad of, most wanted first. */
export function villageWants(g:Game):GoodKind[]{
 const t=g.tribe(0),out:GoodKind[]=[];if(reserveSeconds(g,0)<Math.max(AUTO_TRADE.hungry,yearSecondsOf(g.state)/2))out.push('food');
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner),bare=people.filter(u=>!u.garment||u.garment.condition<.2).length;if(bare>people.length*AUTO_TRADE.bare)out.push('hideCoat','skinClothes','woolCoat');
 if(t.age>=1&&saltHeld(g,0)<saltNeed(g,0))out.push('saltLoaf');
 if(t.age>=1){if((t.copper||0)<20)out.push('copper');if((t.items?.bronze||0)+(t.items?.tin||0)<4)out.push('bronze','tin','tinOre');const axes=(t.items?.bronzeAxe||0)+people.filter(u=>!isDependent(g,u)&&u.workTools?.axe&&u.workTools.axe.left>0).length;if(axes<people.length/6)out.push('bronzeAxe','copperAxe');}
 if(t.age>=2&&(t.iron||0)<20)out.push('iron');out.push('coins','gold','silver','cloth','pottery');return out.filter(k=>TRADE_SELECTABLE_KINDS.includes(k)&&tradeKindsFor(g,[k]).length>0);
}
export function tickAutoTrade(g:Game):boolean{
 if(g.state.autoWorkEnabled===false||g.state.ended||!g.tribe(0)?.alive)return false;const now=g.state.time;if((due.get(g.state)??0)>now)return false;due.set(g.state,now+AUTO_TRADE.every);
 const give=(['wood','stone'] as const).filter(k=>plentyOf(g,0,k)).sort((a,b)=>tradeStock(g,0,b)-tradeStock(g,0,a))[0];if(!give)return false;
 if((g.state.tradeNeeds?.offers??[]).some(o=>o.from===0&&['proposed','loading','outbound','returning'].includes(o.phase)))return false;
 const partners=g.state.tribes.filter(p=>p.id!==0&&p.id!==3&&p.alive&&!g.isFoe(0,p.id)&&!!knownSettlementSite(g,p.id,0)).sort((a,b)=>tradeTrust(g,0,b.id)-tradeTrust(g,0,a.id));
 for(const p of partners){const seen=observedPartnerStock(g,0,p.id)?.stock;for(const get of villageWants(g)){if(seen&&(seen[get]??0)<TRADE_GOODS[get].lot)continue;if(proposePlayerTrade(g,p.id,give,get,TRADE_GOODS[give].maxLot).ok)return true;}}
 return false;
}
