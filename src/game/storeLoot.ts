/** Robbing a standing store: those who came for goods walk in at the door, load what they can carry and go home, as long as nobody with a weapon stands in the way. Nothing need be pulled down for it. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {noteRaidCarried,type LootKind} from './raidReports';
import {loadAt} from './lootPlace';
import {beginLootReturn} from './stolenCargo';
import {reserveSeconds} from './settlement';
import {commitFoodWithdrawal,planFoodWithdrawal,setCarriedFood} from './tradeFood';
import {penWorthRobbing,rustle} from './rustling';
import {queueStandDown} from './demobilization';
import {isRouted} from './battleState';
import {edge} from './eras/society/living';
import {livesByRaiding} from './raiderLife';
export const STORE_LOOT={/** how far a store draws a robber */reach:80,/** a fighter this near must be beaten first: every second one of the party comes for the goods and slips past, the rest hold the town busy */guard:[3,8],/** they come with sacks */carry:20,least:3,/** a beast to lead away, and how little the last steps count */beast:60,near:18,/** metres longer a way they take for each fighter who stands by a store */shy:14} as const;
/** Somebody armed and still in the fight: one who runs, badly hurt, bars no door. */
const fights=(u:Unit)=>u.hp>u.maxHp*.3&&!isRouted(u)&&!u.prisoner&&!u.shelterId&&(!!u.militia||!['worker','leader'].includes(u.type)||u.order==='attack');
/** Goods in hand and more of them than of us still fighting: the rest break off and cover the way home, instead of dying for what is already won. */
function breakOff(g:Game,u:Unit,foe:number){
 if(u.team===0)return; // the player's people fight on until the player says otherwise
 const near=(v:Unit)=>Math.hypot(v.x-u.x,v.z-u.z)<70,ours=g.state.units.filter(v=>v.team===u.team&&v!==u&&v.hp>0&&v.pillage===foe&&near(v)),loaded=g.state.units.filter(v=>v.team===u.team&&(v as Unit&{plunder?:1}).plunder&&near(v)).length;
 if(!ours.length||loaded<3||loaded*2<ours.length)return;const held=g.state.units.filter(v=>v.team===foe&&fights(v)&&near(v)).length;if(held<=ours.length)return;
 for(const v of ours){v.townGoal=undefined;queueStandDown(g,v);v.workReason='We have what we came for';}
}
export function storeLootAI(g:Game,u:Unit,dt:number){
 if(u.pillage<=0&&u.team===0||u.pillage<0||u.pillage===3||u.team===3||u.pillage===u.team||u.carry>0||u.boat||Object.values(u.itemCargo??{}).some(n=>(n??0)>0)||!['attack','attackmove','idle'].includes(u.order)||!(u.townGoal==='raid'||u.townGoal===undefined&&u.team===0&&livesByRaiding(g)))return false;
 const foe=u.pillage,held=g.state.units.filter(e=>e.team!==u.team&&fights(e)&&g.isFoe(u.team,e.team)&&Math.hypot(e.x-u.x,e.z-u.z)<STORE_LOOT.reach+14);if(held.some(e=>Math.hypot(e.x-u.x,e.z-u.z)<STORE_LOOT.guard[u.id%2]))return false;
 const hungry=reserveSeconds(g,u.team)<240,arms=Math.floor(STORE_LOOT.carry*(1+edge(g,u.team,'raids'))),cost=(b:{x:number;z:number})=>Math.hypot(b.x-u.x,b.z-u.z)+STORE_LOOT.shy*held.filter(e=>Math.hypot(e.x-b.x,e.z-b.z)<12).length;
 // the best for the way: a full granary near by before a golden temple at the far end
 let b:Building|undefined,top=0;for(const o of g.state.buildings){if(o.team!==foe||o.hp<=0||!g.finished(o)||Math.hypot(o.x-u.x,o.z-u.z)>=STORE_LOOT.reach||u.team===0&&!g.visibleAt(o.x,o.z))continue;
  const worth=penWorthRobbing(g,o)?STORE_LOOT.beast*(hungry?2:1):loadAt(g,o,arms,hungry,STORE_LOOT.least)?.worth??0;if(!(worth>0))continue;const v=worth/(cost(o)+STORE_LOOT.near);if(v>top){top=v;b=o;}}
 if(!b)return false;
 if(g.attackDistance(u,b)>u.r+1.8){if(u.stuckT>5)return false;const s=g.nearestWalk(u,b.x,b.z);if(!s)return false;u.tx=s.x;u.tz=s.z;g.steer(u,dt);u.workReason='Making for the stores';return true;}
 if(b.type==='pen')return rustle(g,u,b);const l=loadAt(g,b,arms,hungry,STORE_LOOT.least);if(!l)return false;const t=g.tribe(foe);
 if(l.fine){const items=t.items as Record<string,number>;items[l.kind]-=l.amount;u.itemCargo={[l.kind]:l.amount} as Unit['itemCargo'];noteRaidCarried(g,u,foe,'goods',l.amount);}
 else if(l.kind==='food'){const lots=planFoodWithdrawal(g,foe,Math.min(l.amount,200));if(!lots||!commitFoodWithdrawal(g,foe,lots))return false;setCarriedFood(u,lots);noteRaidCarried(g,u,foe,'food',l.amount);}
 else{t[l.kind]-=l.amount;u.carry=l.amount;u.carryType=l.kind;u.carryFood=undefined;noteRaidCarried(g,u,foe,l.kind as LootKind,l.amount);}
 breakOff(g,u,foe);
 if(u.team===0)g.makeHostile(foe);u.order='return';u.pillage=-1;u.townGoal=undefined;u.target=null;u.attackDestination=null;u.node=null;if(l.fine)beginLootReturn(g,u,u.team);u.workReason='Carrying their goods home';return true;
}
