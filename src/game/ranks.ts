import type {Game} from './sim';
import type {Building,Unit} from './types';
import {eachNear} from './strike';
import {isLeaving} from './battleState';
import {fighter} from './battle';
import {formationOf,unitCombatRole} from './combatDoctrine';

/** What it means to fight in ranks, for every people: come on together, let the front rank fight, and step up when it opens. */
export const RANK_RULES={/** this many fighters this close together are a band */band:4,bandMeters:9,/** men in ranks leave them for an enemy only this near */closeMeters:6.5,rideMeters:13,/** ranks this broken no longer hold anyone */hold:.35,
 /** a comrade this near, in the way, keeps the man behind him back */behindMeters:2.1,lane:.82,/** spears in close ranks strike past the man in front by this much */overMeters:2.1,/** a man kept waiting this long goes round the end of the fight instead; a wall keeps its place longer */patience:3,wallPatience:7,/** how far beyond reach a man waits out his recovery rather than shuffling */settle:.35,/** and how far the press may move him before he steps up again */stand:1.1,/** a new mark must be this much nearer to be worth turning for */betterBy:2.2} as const;
const R=RANK_RULES;
const inRanks=(g:Game,u:Unit)=>{const gr=formationOf(g,u);return !!gr&&gr.kind!=='loose'&&gr.cohesion>=R.hold;};
/** Does this enemy stand with others who fight? */
export function inBand(g:Game,t:Unit|Building):boolean{
 if(t.kind!=='unit'||t.prisoner||isLeaving(t)||!fighter(t))return false;
 let n=0;eachNear(g,t.x,t.z,R.bandMeters,o=>{if(o.team===t.team&&o.hp>0&&!o.prisoner&&!isLeaving(o)&&fighter(o))n++;});
 return n>=R.band;
}
/** How far a man on the advance looks for someone to fight. */
export function noticeMeters(g:Game,u:Unit,usual:number){
 if(u.range>=8||!inRanks(g,u))return usual;
 return Math.min(usual,Math.max(u.range+1,unitCombatRole(u)==='mounted'?R.rideMeters:R.closeMeters));
}
/** Close ranks of spears: the second man's point passes the first man's shoulder. */
export function strikesPast(g:Game,u:Unit,t:Unit,d:number){
 const gr=formationOf(g,u);
 return !!gr&&gr.kind!=='loose'&&gr.kind!=='wedge'&&gr.cohesion>=R.hold&&unitCombatRole(u)==='spear'&&d<=u.range+t.r+.35+R.overMeters;
}
const waiting=new WeakMap<Unit,{since:number;at:number}>();
/** Not in reach, and a comrade who is fighting stands in front: stay behind him, shield up, until there is room. */
export function waitsBehind(g:Game,u:Unit,t:Unit,d:number):boolean{
 if(u.range>=8||unitCombatRole(u)==='mounted'||!inRanks(g,u)||d>12)return false;
 const dx=(t.x-u.x)/(d||1),dz=(t.z-u.z)/(d||1);let blocked=false;
 eachNear(g,u.x,u.z,R.behindMeters,(o,q)=>{if(blocked||o===u||o.team!==u.team||o.prisoner||isLeaving(o)||q<.05)return;
  if(o.order!=='attack'&&o.order!=='hold'&&o.order!=='attackmove')return;
  if(((o.x-u.x)*dx+(o.z-u.z)*dz)/q>R.lane&&Math.hypot(t.x-o.x,t.z-o.z)<d-.4)blocked=true;});
 if(!blocked)return false;
 const now=g.state.time,w=waiting.get(u);
 if(!w||now-w.at>1){waiting.set(u,{since:now,at:now});return true;}
 w.at=now;return now-w.since<(formationOf(g,u)?.kind==='shieldWall'||formationOf(g,u)?.kind==='phalanx'?R.wallPatience:R.patience);
}
