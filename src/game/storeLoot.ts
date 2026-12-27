/** Robbing a standing store: those who came for goods walk in at the door, load what they can carry and go home, as long as nobody with a weapon stands in the way. Nothing need be pulled down for it. */
import type {Game} from './sim';
import type {ResKind,Unit} from './types';
import {noteRaidCarried} from './raidReports';
import {penWorthRobbing,rustle} from './rustling';
import {queueStandDown} from './demobilization';
import {isRouted} from './battleState';
import {edge} from './eras/society/living';
import {livesByRaiding} from './raiderLife';
export const STORE_LOOT={/** how far a store draws a robber */reach:80,/** a fighter this near must be beaten first: every second one of the party comes for the goods and slips past, the rest hold the town busy */guard:[3,8],/** they come with sacks */carry:20,share:.25,least:8,/** metres longer a way they take for each fighter who stands by a store */shy:14} as const;
const STORES=new Set(['warehouse','townhall','smokehouse','raisedGranary','titheBarn','coldStore']),KINDS=['food','copper','iron','stone','wood'] as ResKind[];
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
 if(u.pillage<=0&&u.team===0||u.pillage<0||u.pillage===3||u.team===3||u.pillage===u.team||u.carry>0||u.boat||!['attack','attackmove','idle'].includes(u.order)||!(u.townGoal==='raid'||u.townGoal===undefined&&u.team===0&&livesByRaiding(g)))return false;
 const foe=u.pillage,held=g.state.units.filter(e=>e.team!==u.team&&fights(e)&&g.isFoe(u.team,e.team)&&Math.hypot(e.x-u.x,e.z-u.z)<STORE_LOOT.reach+14);if(held.some(e=>Math.hypot(e.x-u.x,e.z-u.z)<STORE_LOOT.guard[u.id%2]))return false;
 const t=g.tribe(foe) as unknown as Record<ResKind,number>,stock=KINDS.find(k=>(t[k]||0)>=STORE_LOOT.least);
 const cost=(b:{x:number;z:number})=>Math.hypot(b.x-u.x,b.z-u.z)+STORE_LOOT.shy*held.filter(e=>Math.hypot(e.x-b.x,e.z-b.z)<12).length,b=g.state.buildings.filter(b=>b.team===foe&&b.hp>0&&g.finished(b)&&(STORES.has(b.type)&&stock||penWorthRobbing(g,b))&&Math.hypot(b.x-u.x,b.z-u.z)<STORE_LOOT.reach&&(u.team!==0||g.visibleAt(b.x,b.z))).sort((a,c)=>cost(a)-cost(c)||a.id-c.id)[0];
 if(!b)return false;
 if(g.attackDistance(u,b)>u.r+1.8){if(u.stuckT>5)return false;const s=g.nearestWalk(u,b.x,b.z);if(!s)return false;u.tx=s.x;u.tz=s.z;g.steer(u,dt);u.workReason='Making for the stores';return true;}
 if(b.type==='pen')return rustle(g,u,b);const kind=stock!;
 const n=Math.max(1,Math.floor(Math.min(STORE_LOOT.carry*(1+edge(g,u.team,'raids')),t[kind]*STORE_LOOT.share)));t[kind]-=n;u.carry=n;u.carryType=kind;u.carryFood=kind==='food'?'provisions':undefined;noteRaidCarried(g,u,foe,kind,n);
 breakOff(g,u,foe);
 if(u.team===0)g.makeHostile(foe);u.order='return';u.pillage=-1;u.townGoal=undefined;u.target=null;u.attackDestination=null;u.node=null;u.workReason='Carrying their goods home';return true;
}
