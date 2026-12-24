// WOOL3: the sheep a rival society keeps (rivalHerding.ts: a saved head count, no pen entities) now give wool like the player's pen does, as society-level stock with the real recipe ratios:
// fleece grows on every head at the real rate (SHEEP_RULES.maximumFleece per regrowthSeconds, capped at the maximum), the flock is shorn when its fleece averages shearAt units (labour: shearSeconds per head), 4 raw wool wash to 3 clean (washSeconds)
// and 4 clean work into 2 felt (feltSeconds). The washing and felting need a finished hearth and the labour is one adult at a time, paid in world seconds; nothing is created without the sheep, and felt stops accruing at feltCap.
// No garment system exists for rivals, so the stock is what it is for them: tradeable cloth. Every guard of the player chain applies (ready-food reserve >= minReserve, at least minAdults adults).
// Shared-routes worlds only (flowFieldVersion 1), switch WOOL3_RULES.societies. No saved state: the clocks are a WeakMap (the fleece in the flock restarts empty after a load, which only delays the first clip).
import type {Game} from './sim';
import {isRivalTeam} from './factions';
import {isDependent,reserveSeconds} from './settlement';
import {SHEEP_RULES} from './sheep';
import {rivalHerdOf} from './rivalHerding';
import {WOOL_RULES,WOOL3_RULES} from './autoWool';
import {woolRuntime} from './woolProtect';

export const RIVAL_WOOL_RULES={minAdults:3,shearAt:WOOL_RULES.shearAt,feltCap:WOOL_RULES.feltCap} as const;
type Clock={last:number;fleece:number;busyUntil:number};
const clocks=new WeakMap<Game['state'],Map<number,Clock>>();
const adults=(g:Game,team:number)=>{let n=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner&&!u.expedition)n++;return n;};
/** Fleece (units) the rival's flock carries now, for reports and tests. */
export function rivalFleece(g:Game,team:number):number{return clocks.get(g.state)?.get(team)?.fleece??0;}
/** Once per rival review (after tickRivalHerding). True when stock changed. */
export function tickRivalWool(g:Game,team:number):boolean{
 if(!WOOL3_RULES.societies||!woolRuntime.on||!isRivalTeam(team)||g.state.worldOptions?.flowFieldVersion!==1||g.state.ended)return false;
 const t=g.tribe(team),h=rivalHerdOf(g,team);if(!t?.alive||!h||h.sheep<1)return false;
 let m=clocks.get(g.state);if(!m){m=new Map();clocks.set(g.state,m);}
 const now=g.state.time;let c=m.get(team);if(!c){c={last:now,fleece:0,busyUntil:now};m.set(team,c);}
 const dt=Math.min(60,Math.max(0,now-c.last));c.last=now;
 const maxF=h.sheep*SHEEP_RULES.maximumFleece;
 c.fleece=Math.min(maxF,c.fleece+h.sheep*dt*SHEEP_RULES.maximumFleece/SHEEP_RULES.regrowthSeconds);
 if(now<c.busyUntil||adults(g,team)<RIVAL_WOOL_RULES.minAdults||reserveSeconds(g,team)<WOOL_RULES.minReserve)return false;
 if(!g.state.buildings.some(b=>b.team===team&&b.type==='hearth'&&b.hp>0&&g.finished(b)))return false;
 const items=(t.items||(t.items={})) as Record<string,number>;
 if((items.rawWool||0)>=4){items.rawWool-=4;items.cleanWool=(items.cleanWool||0)+3;c.busyUntil=now+SHEEP_RULES.washSeconds;return true;}
 if((items.cleanWool||0)>=4&&(items.felt||0)<RIVAL_WOOL_RULES.feltCap){items.cleanWool-=4;items.felt=(items.felt||0)+2;c.busyUntil=now+SHEEP_RULES.feltSeconds;return true;}
 if((items.felt||0)>=RIVAL_WOOL_RULES.feltCap)return false;
 if(c.fleece>=h.sheep*RIVAL_WOOL_RULES.shearAt){
  const n=Math.floor(c.fleece);if(n<1)return false;
  items.rawWool=(items.rawWool||0)+n;c.fleece-=n;c.busyUntil=now+SHEEP_RULES.shearSeconds*h.sheep;return true;
 }
 return false;
}
