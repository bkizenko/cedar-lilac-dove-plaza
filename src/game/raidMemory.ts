/** What a village remembers of being struck at home: who did it, how often and how lately. People fight those harder and lose heart to them later,
 *  and a home struck again and again is one people would rather leave. One rule for every people. Saved as optional `raidMemory`. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {yearSecondsOf} from './calendarPacing';
import {registerStateSanitizer} from './extensions';

export type Scar={by:number;/** the last blow */at:number;/** separate attacks, fading */n:number};
export type RaidMemory=Record<string,Scar[]>;
export const RAID_MEMORY={/** metres from one of their halls that count as home */home:60,/** this long without a blow, and the next is another attack */apart:180,/** share of a year in which half is forgotten */fades:1,/** share more hurt in a blow */blow:.12,/** share less fear */heart:.35,/** attacks remembered at which a home feels unsafe, and at which it is unbearable */unsafe:[2,7],most:12} as const;
const R=RAID_MEMORY,st=(g:Game)=>g.state as Game['state']&{raidMemory?:RaidMemory};
const left=(g:Game,s:Scar)=>s.n*Math.pow(.5,Math.max(0,g.state.time-s.at)/(yearSecondsOf(g.state)*R.fades));
/** A blow has fallen on this people. Only at home does it count. */
export function struckAtHome(g:Game,target:Unit|Building,by:number){
 const old=st(g).raidMemory?.[target.team],s=old?.find(s=>s.by===by),now=g.state.time;if(s&&now-s.at<2)return;
 if(g.fieldOnly||!g.state.buildings.some(b=>b.team===target.team&&b.hp>0&&(b.type==='townhall'||b.type==='hearth')&&Math.hypot(b.x-target.x,b.z-target.z)<R.home))return;
 if(!s){const m=st(g).raidMemory??={},list=m[target.team]??=[];list.push({by,at:now,n:1});if(list.length>R.most)list.shift();return;}
 if(now-s.at>R.apart)s.n=Math.min(12,left(g,s)+1);s.at=now;
}
/** 0..1: how angry this people is with that one. */
export function wrath(g:Game,team:number,at:number):number{const s=st(g).raidMemory?.[team]?.find(s=>s.by===at);return s?Math.min(1,left(g,s)/3+.2*Math.min(1,left(g,s))):0;}
/** 0..1: how much a people would rather live elsewhere for all the attacks. */
export function raidPush(g:Game,team:number):number{const n=(st(g).raidMemory?.[team]??[]).reduce((t,s)=>t+left(g,s),0);return Math.max(0,Math.min(1,(n-R.unsafe[0])/(R.unsafe[1]-R.unsafe[0])));}
registerStateSanitizer('raidMemory',(s:object)=>{const h=s as {raidMemory?:unknown};if(h.raidMemory===undefined)return;const m=h.raidMemory;if(!m||typeof m!=='object'||Array.isArray(m)){delete h.raidMemory;return;}
 for(const [k,v] of Object.entries(m as Record<string,unknown>)){if(!Array.isArray(v)){delete (m as Record<string,unknown>)[k];continue;}(m as Record<string,unknown>)[k]=v.filter(s=>s&&Number.isSafeInteger(s.by)&&Number.isFinite(s.at)&&Number.isFinite(s.n)&&s.n>=0&&s.n<=12).slice(-R.most);}});
