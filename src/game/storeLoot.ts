/** Robbing a standing store: those who came for goods walk in at the door, load what they can carry and go home, as long as nobody with a weapon stands in the way. Nothing need be pulled down for it. */
import type {Game} from './sim';
import type {ResKind,Unit} from './types';
import {noteRaidCarried} from './raidReports';
import {isRouted} from './battleState';
import {livesByRaiding} from './raiderLife';
export const STORE_LOOT={/** how far a store draws a robber */reach:45,/** a fighter this near must be beaten first */guard:7,carry:12,share:.25,least:8} as const;
const STORES=['warehouse','townhall'],KINDS=['food','copper','iron','stone','wood'] as ResKind[];
/** Somebody armed and still in the fight: one who runs, badly hurt, bars no door. */
const fights=(u:Unit)=>u.hp>u.maxHp*.3&&!isRouted(u)&&!u.prisoner&&!u.shelterId&&(!!u.militia||!['worker','leader'].includes(u.type)||u.order==='attack');
export function storeLootAI(g:Game,u:Unit,dt:number){
 if(u.pillage<=0&&u.team===0||u.pillage<0||u.pillage===3||u.team===3||u.pillage===u.team||u.carry>0||u.boat||!['attack','attackmove','idle'].includes(u.order)||!(u.townGoal==='raid'||u.townGoal===undefined&&u.team===0&&livesByRaiding(g)))return false;
 const foe=u.pillage,b=g.state.buildings.filter(b=>b.team===foe&&b.hp>0&&g.finished(b)&&STORES.includes(b.type)&&Math.hypot(b.x-u.x,b.z-u.z)<STORE_LOOT.reach&&(u.team!==0||g.visibleAt(b.x,b.z))).sort((a,c)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(c.x-u.x,c.z-u.z)||a.id-c.id)[0];
 if(!b||g.state.units.some(e=>e.team!==u.team&&fights(e)&&g.isFoe(u.team,e.team)&&Math.hypot(e.x-u.x,e.z-u.z)<STORE_LOOT.guard))return false;
 const t=g.tribe(foe) as unknown as Record<ResKind,number>,kind=KINDS.find(k=>(t[k]||0)>=STORE_LOOT.least);if(!kind)return false;
 if(g.attackDistance(u,b)>u.r+1.8){if(u.stuckT>5)return false;const s=g.nearestWalk(u,b.x,b.z);if(!s)return false;u.tx=s.x;u.tz=s.z;g.steer(u,dt);u.workReason='Making for the stores';return true;}
 const n=Math.max(1,Math.min(STORE_LOOT.carry,Math.floor(t[kind]*STORE_LOOT.share)));t[kind]-=n;u.carry=n;u.carryType=kind;u.carryFood=kind==='food'?'provisions':undefined;noteRaidCarried(g,u,foe,kind,n);
 if(u.team===0)g.makeHostile(foe);u.order='return';u.pillage=-1;u.townGoal=undefined;u.target=null;u.attackDestination=null;u.node=null;u.workReason='Carrying their goods home';return true;
}
